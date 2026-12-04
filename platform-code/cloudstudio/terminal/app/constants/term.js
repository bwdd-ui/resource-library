// running code info
const runningCodeInfoKey = "__running_code_info_key__"
// running code hash
const runningCodeHashKey = "__running_code_hash_key__"
// running code status
const termCodeStatusKey = "__running_code_status_key__"
// statusMap
const termStatusMap = {
  init: "init",
  imageError: "imageError",
  running: "running",
  terminalDone: "terminalDone",
}

module.exports = {
  runningCodeInfoKey,
  runningCodeHashKey,
  termCodeStatusKey,
  termStatusMap,
}
