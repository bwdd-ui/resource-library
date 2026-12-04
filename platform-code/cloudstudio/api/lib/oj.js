import { exec } from "child_process"
import * as fs from "fs"
import * as yaml from "js-yaml"
import * as path from "path"
import { consoleOpts } from "../config/config.js"

export function getCatalogConfig(req, res) {
  const tutorialPath = path.join(consoleOpts.cwd, ".tutorial", "catalog.yml")
  // 判断文件是否存在
  if (!fs.existsSync(tutorialPath)) {
    return res.status(404).json({
      code: 10001,
      message: "Catalog file not found",
      data: {},
    })
  }
  // 读取文件
  const catalog = fs.readFileSync(tutorialPath, "utf-8")
  const catalogData = yaml.load(catalog) || {
    chapters: [],
  }
  if (!Array.isArray(catalogData.chapters)) {
    return res.status(200).json({
      code: 10002,
      message: "Catalog file format error", // Catalog 配置格式错误
      data: [],
    })
  }
  try {
    const result = catalogData.chapters.map((item) => {
      return {
        id: item.id,
        title: item.title,
        type: item.type,
        subType: item.subType,
        scoreType: item.scoreType || 100,
        article: item.article,
        code: item.code,
        run: item.run,
        video: item.video,
        testCase: item.testCase,
        answer: item.answer,
        rule: item.rule,
      }
    })
    return res.status(200).json({
      code: 0,
      message: "",
      data: result,
    })
  } catch (error) {
    return res.status(200).json({
      code: 10000,
      message: "Internal server error", // 内部服务错误
      data: [],
    })
  }
}

export function submissionApi(req, res) {
  exec("cloudstudio-cli oj", (error, stdout, stderr) => {
    if (error) {
      return res.status(200).json({
        code: 10000,
        message: error.message,
      })
    }

    const result = JSON.parse(stdout || stderr)
    if (result.success) {
      return res.status(200).json({
        code: 0,
        message: "",
        data: result.data,
      })
    } else {
      return res.status(200).json({
        code: 10001,
        message: result.message,
      })
    }
  })
}
