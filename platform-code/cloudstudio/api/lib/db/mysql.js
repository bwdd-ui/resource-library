// eslint-disable-next-line import/default
import mysql from "mysql2/promise"

// 数据库连接配置
const dbConfig = {
  host: "localhost",
  port: 3306,
  user: "root",
  password: "Tencent2025",
  database: "genie",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
}

// 连接池实例（懒加载）
let pool = null

/**
 * 获取数据库连接池（懒加载）
 * @returns {Pool} 数据库连接池
 */
function getPool() {
  if (!pool) {
    // eslint-disable-next-line import/no-named-as-default-member
    pool = mysql.createPool(dbConfig)
  }
  return pool
}

/**
 * 查询所有表及其详细信息
 * @returns {Promise<Array>} 表的详细信息列表
 */
export async function getAllTables() {
  try {
    // 获取所有表名
    const [tables] = await getPool().query("SHOW TABLES")

    // 如果没有表或者数据库不存在，返回空数组
    if (!tables || tables.length === 0) {
      return []
    }

    const tableKey = Object.keys(tables[0])[0]
    const tableNames = tables.map((row) => row[tableKey])

    // 获取每个表的详细信息
    const tablesInfo = await Promise.all(
      tableNames.map(async (tableName) => {
        // 获取表注释
        const [tableStatus] = await getPool().query(
          "SELECT TABLE_COMMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?",
          [dbConfig.database, tableName],
        )
        const tableComment = tableStatus[0]?.TABLE_COMMENT || ""

        // 获取表的所有字段信息
        const [columns] = await getPool().query("SHOW FULL COLUMNS FROM ??", [tableName])

        return {
          tableName,
          tableComment,
          columns: columns.map((col) => ({
            field: col.Field,
            type: col.Type,
            null: col.Null,
            key: col.Key,
            default: col.Default,
            extra: col.Extra,
            comment: col.Comment,
          })),
        }
      }),
    )

    return tablesInfo
  } catch (error) {
    // 数据库不存在或连接失败时返回空数组
    console.error("查询表失败:", error.message)
    return []
  }
}

/**
 * 根据表名分页查询数据
 * @param {string} tableName - 表名
 * @param {number} page - 页码，从 1 开始
 * @param {number} pageSize - 每页数量
 * @returns {Promise<Object>} 包含数据和分页信息的对象
 */
export async function getTableDataByPage(tableName, page = 1, pageSize = 10) {
  try {
    // 验证表名，防止 SQL 注入
    const [tables] = await getPool().query("SHOW TABLES")

    // 如果数据库不存在或没有表，返回空数据
    if (!tables || tables.length === 0) {
      return {
        pages: [],
        pagination: {
          page,
          pageSize,
          total: 0,
          totalPages: 0,
        },
      }
    }

    const tableKey = Object.keys(tables[0])[0]
    const tableNames = tables.map((row) => row[tableKey])
    if (!tableNames.includes(tableName)) {
      throw new Error(`Table ${tableName} does not exist`)
    }

    const offset = (page - 1) * pageSize

    // 查询总数
    const [countResult] = await getPool().query(`SELECT COUNT(*) as total FROM ??`, [tableName])
    const total = countResult[0].total

    // 分页查询数据
    const [rows] = await getPool().query(`SELECT * FROM ?? LIMIT ? OFFSET ?`, [tableName, pageSize, offset])

    return {
      pages: rows,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    }
  } catch (error) {
    console.error("分页查询失败:", error.message)
    // 数据库不存在时返回空数据
    if (error.code === 'ECONNREFUSED' || error.code === 'ER_BAD_DB_ERROR') {
      return {
        pages: [],
        pagination: {
          page,
          pageSize,
          total: 0,
          totalPages: 0,
        },
      }
    }
    throw error
  }
}

/**
 * 关闭连接池
 */
export async function closePool() {
  if (pool) {
    await pool.end()
    pool = null
    console.log("MySQL 连接池已关闭")
  }
}
