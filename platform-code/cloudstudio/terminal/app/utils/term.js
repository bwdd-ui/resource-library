const { runningCodeHashKey, termCodeStatusKey, termStatusMap } = require("../constants/term")
const { getTerm } = require("./pty")

const hitRules = [/Could not load the Qt platform plugin[\s\S]*➜/i, /FigureCanvasAgg is non-interactive[\s\S]*➜/i]
const hadHitKey = "__term_hit_key__"
const termCacheMessageKey = "__term_cache_message__"
const termInitCacheMessageKey = "__term_init_cache_message__"
const termDoneFlag = "__term_done_flag__"

const outputImageTip = (term) => {
  if (term?.pid) {
    term.on("data", () => {
      const termMessage = getMessage(term)

      const errorPrintFlag = hitRules?.some((rule) => rule.test(termMessage))
      if (errorPrintFlag && !term?.[hadHitKey]) {
        term[hadHitKey] = true
        const runningCodeInfo = term?.[term?.[runningCodeHashKey]]
        if (runningCodeInfo) {
          term[termCodeStatusKey] = termStatusMap.imageError
          runningCodeInfo[termCodeStatusKey] = termStatusMap.imageError
        }
        term.write(
          `echo 查看Qt platform无法正常使用的解决方法：https://cloudstudio.net/docs/others/qt-preview.html` + "\n",
        )
      }
    })
  }
}

const getMessage = (term) => {
  return term?.[termCacheMessageKey]
}

const getTermStatus = (term) => {
  return term?.[termCodeStatusKey]
}

const checkImagesDone = (term) => {
  if (term?.pid && [termStatusMap.imageError, termStatusMap.terminalDone].includes(term?.[termCodeStatusKey])) {
    return term[termCodeStatusKey]
  }
  return false
}

const prod = "\x1B[?2004h"
const checkTerminalStatus = async (req, res) => {
  const { pid } = req.query
  const term = getTerm(pid)
  if (term[termDoneFlag]) {
    res.send({ data: term[termDoneFlag] })
    return
  }
  const termMessage = getMessage(term)
  const done = termMessage?.endsWith(prod)
  term[termDoneFlag] = done
  term[termCodeStatusKey] = termStatusMap.terminalDone
  res.send({ data: term[termDoneFlag] })
}

module.exports = {
  outputImageTip,
  hadHitKey,
  termCacheMessageKey,
  getMessage,
  getTermStatus,
  checkImagesDone,
  checkTerminalStatus,
  termInitCacheMessageKey,
}
