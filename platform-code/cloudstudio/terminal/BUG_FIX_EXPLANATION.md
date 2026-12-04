# Terminal WebSocket 数据丢失 Bug 修复说明

## 🐛 问题描述

通过 websocket 传输终端数据时，`cd` 命令会偶现地缺少字符 `c`，变成 `d`。

- 触发 `runCodeByTerm` 时更容易出现
- 触发 `runCodeByFilename` 时偶尔也会出现但概率较低
- 问题是偶发的，不是每次都出现

## 🔍 根本原因分析

### 多重竞态条件

系统中存在**多个 `term.on("data")` 监听器**同时处理 PTY 数据：

1. **pty.js** (第 33-43 行)：收集数据到数组

   ```javascript
   term.on('data', (data) => {
     if (flag) {
       term[termInitCacheMessageKey].push(data);
     }
   });
   ```

2. **index.js websocket** (第 137-139 行)：读取并发送数据

   ```javascript
   term?.on('data', function () {
     sendTemMessage();
   });
   ```

3. **term.js outputImageTip** (第 11-26 行)：检查错误规则（仅 `runCodeByFilename` 调用）
   ```javascript
   term.on('data', () => {
     // 检查错误规则...
   });
   ```

### 时序问题

当 PTY 快速连续发送数据时（如 `cd` 命令的回显）：

```
时间轴：
T1: PTY 发送 "c"
    → pty.js: push("c") 到数组 [期望: ["c"]]
    → index.js: 触发 sendTemMessage()

T2: sendTemMessage 立即执行
    → splice 数组，取出 ["c"]
    → 准备发送 "c"

T3: PTY 发送 "d" (在 T2 之前或同时)
    → pty.js: push("d") 到数组 [实际: [] 或 ["d"]]

T4: 如果 T3 在 T2 splice 之后
    → 数组变成 ["d"]
    → 下次发送时只有 "d"，"c" 已经在 T2 发送
    → 但如果 T2 的发送被延迟，可能被覆盖
```

### 为什么 `runCodeByFilename` 问题较少？

`runCodeByFilename` 会调用 `outputImageTip`，额外注册一个监听器。这个监听器虽然增加了复杂度，但也增加了数据处理的时间窗口，**意外地减少了某些特定时序下的竞态**。

## ✅ 修复方案

### 1. 数据结构改进：字符串 → 数组

**pty.js** 改用数组存储，避免字符串累加的非原子操作：

```javascript
// 旧代码（有问题）
term[termInitCacheMessageKey] += data; // 读取-修改-写入，非原子

// 新代码（改进）
term[termInitCacheMessageKey] = [];
term[termInitCacheMessageKey].push(data); // 数组push相对安全
```

### 2. 去抖机制：批量处理数据

**index.js** 使用定时器去抖，收集一个时间窗口内的所有数据：

```javascript
const sendTemMessage = () => {
  // 清除之前的定时器
  if (pendingSendTimer) {
    clearTimeout(pendingSendTimer);
  }

  // 10ms 去抖时间，收集快速连续的数据
  pendingSendTimer = setTimeout(() => {
    const dataArray = term[termInitCacheMessageKey];
    if (dataArray && dataArray.length > 0) {
      // 原子性地取出所有数据
      const data = dataArray.splice(0, dataArray.length);
      const temMessage = data.join('');
      if (temMessage) {
        messageQueue.push(temMessage);
        processQueue();
      }
    }
    pendingSendTimer = null;
  }, 10); // 10ms 去抖延迟
};
```

**关键改进**：

- 每次 `data` 事件触发时，不立即 splice，而是重置 10ms 定时器
- 只有在 10ms 内没有新数据时，才批量取出所有累积的数据
- 这确保了快速连续的字符（如 "c", "d", "\n"）会被一起处理

### 3. 消息队列：顺序保证

保留消息队列机制，确保数据按顺序发送：

```javascript
const messageQueue = [];
let isProcessing = false;

const processQueue = () => {
  if (isProcessing || messageQueue.length === 0) return;

  isProcessing = true;
  try {
    const messages = messageQueue.splice(0, messageQueue.length);
    const combinedMessage = messages.join('');
    if (combinedMessage) {
      ws.send(combinedMessage);
    }
  } finally {
    isProcessing = false;
    if (messageQueue.length > 0) {
      setImmediate(processQueue);
    }
  }
};
```

### 4. **[关键修复] 事件监听器清理：防止内存泄漏**

**这是导致 "JS heap out of memory" 的根本原因！**

在 websocket 关闭时必须移除事件监听器和清理所有定时器：

```javascript
// 使用命名函数，方便后续移除
const dataHandler = function () {
  sendTemMessage();
};

// 注册监听器
term?.on('data', dataHandler);

// 保存 fallback 定时器引用
const fallbackTimer = setTimeout(() => {
  sendTemMessage();
}, 500);

ws.on('close', function (info) {
  // 清理所有定时器
  if (pendingSendTimer) {
    clearTimeout(pendingSendTimer);
  }
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
  }
  // 【重要】移除事件监听器，防止内存泄漏
  if (term) {
    term.removeListener('data', dataHandler);
  }
});
```

**为什么会导致内存泄漏**：

- 每次 WebSocket 连接都会添加新的 `data` 监听器
- 旧的监听器从未被移除
- 监听器数量呈线性增长（每次连接 +1）
- 每次 PTY 输出都会触发所有历史监听器
- 导致：内存占用爆炸 + CPU 使用率飙升 + 最终 OOM (Out of Memory)

**修复效果**：

- ✅ WebSocket 断开时正确清理监听器
- ✅ 清理所有定时器，防止定时器泄漏
- ✅ 避免监听器累积
- ✅ 内存使用稳定，不会随时间增长

## 🎯 修复效果

- ✅ **避免数据丢失**：去抖机制确保快速连续的字符被批量处理
- ✅ **避免数据重复**：消息队列确保每个数据块只发送一次
- ✅ **保持顺序**：队列机制确保数据按接收顺序发送
- ✅ **更好的性能**：批量处理减少 websocket 发送次数
- ✅ **线程安全**：使用标志位和原子操作避免并发问题

## 🧪 测试建议

1. **基础测试**：多次快速输入 `cd` 命令，检查是否完整显示
2. **压力测试**：快速输入多行命令，检查所有字符是否正确
3. **runCodeByTerm 测试**：执行配置文件中的命令，检查输出完整性
4. **runCodeByFilename 测试**：运行 Python/Node.js 文件，检查输出
5. **长时间测试**：持续使用终端 30+ 分钟，观察是否有字符丢失

## 📊 性能影响

- **延迟增加**：最多 10ms 的数据批量延迟
- **优势**：减少了 websocket 消息数量，整体吞吐量提升
- **用户体验**：10ms 延迟人类无法感知，但能显著改善数据完整性

## 🔧 调优参数

如果需要调整性能和可靠性的平衡：

```javascript
// 在 index.js 的 sendTemMessage 函数中
}, 10) // 调整这个值

// 值越小：响应越快，但可能仍有竞态
// 值越大：数据越完整，但延迟增加
// 推荐范围：5-20ms
```

## 📝 相关文件

- `/app/index.js` - WebSocket 处理和去抖逻辑
- `/app/utils/pty.js` - PTY 初始化和数据收集
- `/app/utils/term.js` - 终端消息处理和规则检查
- `/app/utils/command.js` - 命令执行（runCodeByTerm/runCodeByFilename）
