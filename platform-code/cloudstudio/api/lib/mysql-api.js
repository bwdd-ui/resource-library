import { getAllTables, getTableDataByPage } from "./db/mysql.js"

/**
 * 查询所有表
 */
export async function getTablesApi(req, res) {
  try {
    const tables = await getAllTables()
    res.status(200).json({
      code: 0,
      message: "success",
      data: {
        tables: tables,
      },
    })
  } catch (error) {
    res.status(200).json({
      code: -1,
      message: error.message,
      data: null,
    })
  }
}

/**
 * 根据表名分页查询数据
 * Query params:
 *   - page: 页码，默认 1
 *   - pageSize: 每页数量，默认 10
 */
export async function getTableDataApi(req, res) {
  try {
    const { tableName } = req.params
    const page = parseInt(req.query.page) || 1
    const pageSize = parseInt(req.query.pageSize) || 10

    if (page < 1) {
      return res.status(200).json({
        code: -1,
        message: "Page number must be greater than 0",
        data: null,
      })
    }

    if (pageSize < 1 || pageSize > 100) {
      return res.status(200).json({
        code: -1,
        message: "Page size must be between 1 and 100",
        data: null,
      })
    }

    const result = await getTableDataByPage(tableName, page, pageSize)
    res.status(200).json({
      code: 0,
      message: "success",
      data: result,
    })
  } catch (error) {
    res.status(200).json({
      code: -1,
      message: error.message,
      data: null,
    })
  }
}
