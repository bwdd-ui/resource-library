const { runCodeByTerm } = require("./command")
const EnvironmentService = require("./environment")
const CloudStudioEnvironmentService = require("./environment_cs")

const ymlNotExist = "不存在 preview.yml 文件"
const tomlNotExist = "不存在 .cloudstudio 文件"

const parsePreviewYml = async () => {
  const environmentService = new EnvironmentService()
  const previewConfig = await environmentService.parsePreviewYml()
  if (previewConfig) {
    return { previewConfig, environmentService }
  }
  throw Error(ymlNotExist)
}

const run = (previewYml, term, port) => {
  if (previewYml) {
    let appParams = previewYml.apps[0]
    if (port) {
      appParams = previewYml?.apps?.find((app) => `${app?.port}` === `${port}`)
    }
    const command = runCodeByTerm(appParams, term)
    return {
      command,
      app: appParams,
    }
  }
}

const parseCloudStudioToml = async () => {
  const environmentService = new CloudStudioEnvironmentService()
  const cloudStudioConfig = await environmentService.parseCloudStudioAutoRunToml()
  if (cloudStudioConfig) {
    return { cloudStudioConfig, environmentService }
  }
  throw Error(tomlNotExist)
}

module.exports = {
  parsePreviewYml,
  run,
  ymlNotExist,
  tomlNotExist,
  parseCloudStudioToml,
}
