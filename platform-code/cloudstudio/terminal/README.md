## 启动

1. `npm run dev`
2. 需要注意的是，为了方便本地调试，请全局安装nodemon: `npm i nodemon -g`
3. 查看whistle network > final url 是否符合预期

## 配置代理

```
/https:\/\/.*\/pty\/.*\/(.*)/ http://localhost:65310/$1
/^wss?:\/\/(.+?)\/pty\/(.+?)\/socket\/(.*)$/ ws://localhost:65310/socket/$3
```
