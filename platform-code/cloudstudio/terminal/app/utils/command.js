const EnvironmentService = require("./environment")
const { outputImageTip } = require("./term")

function runCodeByTerm(params, term) {
  const environmentService = new EnvironmentService()
  const { root, run } = params
  let command = ""
  if (root) command += `cd ${environmentService.workDir}${root} && `
  if (run) command += `${run}`
  writeAndExecute(command, term)
  return command
}
function writeAndExecute(cmd, term) {
  term.write(cmd + "\n")
}

// code run executor map
const codeRunExecutorMap = {
  python: "python",
  javascript: "node",
  c: "gcc",
  cpp: "g++",
}

const compiledType = ["c", "cpp"]

function getExecutor(language) {
  const executor = codeRunExecutorMap[language]
  if (!executor) {
    throw new Error(`not support language: ${language}`)
  }
  return executor
}

function runCodeByFilename(params, term) {
  const environmentService = new EnvironmentService()
  const { filename, language } = params
  const executor = getExecutor(language)
  let command = `cd ${environmentService.workDir} && ${executor} ${filename}`
  if (compiledType.includes(language)) {
    const execFilename = filename?.split(".")?.[0]
    command = `${command} -o ${execFilename} && ./${execFilename}`
  }
  writeAndExecute(command, term)
  outputImageTip?.(term)
  return command
}

module.exports = { runCodeByTerm, writeAndExecute, runCodeByFilename }
