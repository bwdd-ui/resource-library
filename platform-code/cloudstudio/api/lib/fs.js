import path from "path"
import os from 'os'
import fs from "fs/promises"
import {createWriteStream, createReadStream} from "fs"
import {pipeline} from "node:stream"
import mime from 'mime'

function expandHome(filepath) {
  if (filepath.startsWith('~/') || filepath === '~') {
    return path.join(os.homedir(), filepath.slice(1))
  }
  return filepath
}

function validatePath(requestedPath) {
  const expandedPath = expandHome(requestedPath)
  const absolute = path.isAbsolute(expandedPath)
    ? path.resolve(expandedPath)
    : path.resolve('/', expandedPath)
  return path.normalize(absolute)
}

const isIterable = (function () {
  const fn = function () {}
  return obj => {
    if (obj == null) return false
    try {
      return !!obj[Symbol.iterator] &&
        fn !== obj[Symbol.iterator] &&
        !!obj[Symbol.iterator]().next
    } catch (e) {
      return false
    }
  }
})()

async function getFileStats(filePath) {
  const stats = await fs.stat(filePath)
  return {
    path: path.basename(filePath),
    size: stats.size,
    created: stats.birthtime,
    modified: stats.mtime,
    accessed: stats.atime,
    isDirectory: stats.isDirectory(),
    isFile: stats.isFile(),
    permissions: stats.mode.toString(8).slice(-3),
  }
}

function getFileName(req) {
  var filename = ""
  var disposition = req.header('Content-Disposition')
  if (disposition && disposition.indexOf('attachment') !== -1) {
    var filenameRegex = /filename[^=\n]*=((['"]).*?\2|[^\n]*)/
    var matches = filenameRegex.exec(disposition)
    if (matches != null && matches[1]) {
      filename = matches[1].replace(/['"]/g, '')
    }
  }
  return filename
}

export async function filesystem(req, res) {
  const validPath = validatePath(decodeURIComponent(req.path.substring(1)))
  switch (req.method) {
    case 'HEAD':
    case 'GET':
      var info
      try {
        info = await getFileStats(validPath)
      }
      catch (err) {
        if (err.code !== 'ENOENT')
          throw err
        res.status(404).contentType('application/json').send({
          message: 'RESOURCE_NOT_FOUND',
        })
        return
      }
      var stat = req.query.stat
      if (stat  === 'true') {
        return res.status(200).contentType('application/json').send({
          ...info,
        })
      }
      if (info.isDirectory) {
        const entries = await fs.readdir(validPath, {withFileTypes: true})
        return res.status(200).contentType('application/json').send({
          ...info,
          content: await Promise.all(entries.map(async (e) => {
            try {
              return await getFileStats(path.join(validPath, e.name))
            } catch (err) {
              console.error(err)
              return null
            }
          })).then(results => results.filter((e) => e !== null)),
        })
      }
      if (info.isFile) {
        // 检查 Range 请求（断点续传）
        const range = req.headers.range
        res.setHeader('Accept-Ranges', 'bytes')
        if (range) {
          const parts = range.replace(/bytes=/, '').split('-')
          const start = parseInt(parts[0], 10)
          const end = parts[1] ? parseInt(parts[1], 10) : info.size - 1
          const chunkSize = (end - start) + 1
          // 设置 206 Partial Content 响应
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${info.size}`,
            'Content-Length': chunkSize,
            'Content-Type': 'video/mp4',
          })
          if (req.method == 'HEAD') {
            return res.end()
          }
          // 创建文件流并传输指定范围
          const fileStream = createReadStream(validPath, {start, end})
          return fileStream.pipe(res)
        }
        else {
          // 设置响应头
          const filename = encodeURIComponent(path.basename(validPath))
          res.setHeader('Content-Disposition', `attachment filename="${filename}"`)
          res.setHeader('Content-Type', mime.getType(filename))
          if (req.method == 'HEAD') {
            return res.end()
          }
          const fileStream = createReadStream(validPath)
          // 错误处理
          fileStream.on('error', () => res.status(500).send('Error'))
          // 管道传输
          return fileStream.pipe(res)
        }
      }
      res.status(403).contentType('application/json').send({
        message: 'UNSUPPORTED_CONTENT',
        detail: [
          `Access the resource of [${validPath}] not Allowed, it's not a file or directory`,
        ]
      })
      return
    case 'DELETE':
      var info
      try {
        info = await getFileStats(validPath)
      }
      catch (err) {
        if (err.code !== 'ENOENT')
          throw err
        res.status(404).json({
          message: 'RESOURCE_NOT_FOUND',
        })
        return
      }
      try {
        await fs.rm(validPath, {
          force: req.query.force === 'true',
          recursive: req.query.recursive === 'true',
        })
        res.status(200).contentType('application/json').send({
          message: 'Success',
        })
        return
      }
      catch (err) {
        res.status(500).contentType('application/json').send({
          message: `Delete Error: ${err}`,
        })
        return
      }
    case 'POST':
    case 'PUT':
      if (req.path.endsWith('/')) {
        try {
          await fs.mkdir(validPath, {
            recursive: req.query.recursive === 'true',
          })
        }
        catch (err) {
          if (err.code !== "EEXIST") {
            return res.status(500).json({
              message: `Create Directory Error: ${err}`,
            })
          }
        }
        return res.status(200).json({
          message: 'Success',
        })
      }
      if (req.is('multipart/form-data')) {
        if (!req.files || Object.keys(req.files).length === 0) {
          res.status(400).send('No files were uploaded.')
          return
        }
        const files = isIterable(req.files.file) ? req.files.file : [req.files.file]
        for (const f of files) {
          try {
            const uploadPath = path.resolve(validPath, f.name)
            f.mv(uploadPath, function (err) {
              if (err) {
                throw err
              }
            })
          }
          catch (err) {
            console.error(`upload multipart file error: ${err}`)
            return res.status(500).json({
              message: err,
            })
          }
        }
        return res.status(200).json({
          message: 'Success',
        })
      }
      else if (req.is('application/octet-stream')) {
        const location = path.resolve(validPath, getFileName(req))
        await fs.mkdir(path.dirname(location), {
          recursive: true,
        })
        const stream = createWriteStream(location)
        // 使用 Promise 包装 pipeline，确保文件完全写入后再返回响应
        return new Promise((resolve, reject) => {
          pipeline(req, stream, (err) => {
            if (err) {
              res.status(500).json({
                message: `Upload Error: ${err}`,
              })
              reject(err)
            }
            else {
              res.status(200).json({
                message: 'Success',
              })
              resolve()
            }
          })
        })
      }
      else {
        res.statusCode = 415
        res.json({
          message: `Unsupported Content-Type, Allow multipart/form-data, application/octet-stream`,
        })
      }
      return
    default:
      res.statusCode = 405
      res.setHeader('Allow', 'GET, HEAD, PUT, POST')
      res.json({
        message: `Unsupported Method: ${req.method}`,
      })
      return
  }
}
