import pkg from "pg"
const { Pool } = pkg

// 数据库连接配置
const dbConfig = {
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: "Tencent2025",
  database: "genie",
  schema: "public", // 默认 schema
  max: 10, // 连接池最大连接数
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
}

// 连接池实例（懒加载）
let pool = null

/**
 * 获取数据库连接池（懒加载）
 * @returns {Pool} 数据库连接池
 */
function getPool() {
  if (!pool) {
    pool = new Pool(dbConfig)
  }
  return pool
}

/**
 * 查询所有表及其详细信息
 * @param {string} schema - schema 名称，默认使用配置中的 schema
 * @returns {Promise<Array>} 表的详细信息列表
 */
export async function getAllTables(schema = dbConfig.schema) {
  try {
    // 获取所有表名（排除系统表）
    const tablesResult = await getPool().query(
      `
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = $1
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `,
      [schema],
    )

    // 如果没有表或者数据库不存在，返回空数组
    if (!tablesResult.rows || tablesResult.rows.length === 0) {
      return []
    }

    const tableNames = tablesResult.rows.map((row) => row.table_name)

    // 获取每个表的详细信息
    const tablesInfo = await Promise.all(
      tableNames.map(async (tableName) => {
        // 获取表注释
        const tableCommentResult = await getPool().query(
          `
          SELECT obj_description(c.oid) as table_comment
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE c.relname = $1 AND n.nspname = $2
        `,
          [tableName, schema],
        )
        const tableComment = tableCommentResult.rows[0]?.table_comment || ""

        // 获取表的所有字段信息
        const columnsResult = await getPool().query(
          `
          SELECT
            a.attname as field,
            pg_catalog.format_type(a.atttypid, a.atttypmod) as type,
            CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END as null,
            pg_get_expr(ad.adbin, ad.adrelid) as default,
            col_description(a.attrelid, a.attnum) as comment
          FROM pg_attribute a
          LEFT JOIN pg_attrdef ad ON a.attrelid = ad.adrelid AND a.attnum = ad.adnum
          JOIN pg_class c ON a.attrelid = c.oid
          JOIN pg_namespace n ON c.relnamespace = n.oid
          WHERE c.relname = $1
          AND n.nspname = $2
          AND a.attnum > 0
          AND NOT a.attisdropped
          ORDER BY a.attnum
        `,
          [tableName, schema],
        )

        return {
          schema,
          tableName,
          tableComment,
          columns: columnsResult.rows.map((col) => ({
            field: col.field,
            type: col.type,
            null: col.null,
            default: col.default,
            comment: col.comment,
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
 * @param {string} schema - schema 名称，默认使用配置中的 schema
 * @returns {Promise<Object>} 包含数据和分页信息的对象
 */
export async function getTableDataByPage(tableName, page = 1, pageSize = 10, schema = dbConfig.schema) {
  try {
    // 验证表名，防止 SQL 注入
    const tablesResult = await getPool().query(
      `
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = $1
      AND table_type = 'BASE TABLE'
    `,
      [schema],
    )

    // 如果数据库不存在或没有表，返回空数据
    if (!tablesResult.rows || tablesResult.rows.length === 0) {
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

    const tableNames = tablesResult.rows.map((row) => row.table_name)
    if (!tableNames.includes(tableName)) {
      throw new Error(`Table ${tableName} does not exist in schema ${schema}`)
    }

    const offset = (page - 1) * pageSize

    // 查询总数 - 使用 schema.table 格式
    const countResult = await getPool().query(`SELECT COUNT(*) as total FROM "${schema}"."${tableName}"`)
    const total = parseInt(countResult.rows[0].total)

    // 分页查询数据 - 使用 schema.table 格式
    const dataResult = await getPool().query(`SELECT * FROM "${schema}"."${tableName}" LIMIT $1 OFFSET $2`, [
      pageSize,
      offset,
    ])

    return {
      pages: dataResult.rows,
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
    if (error.code === 'ECONNREFUSED' || error.code === '3D000') {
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
    console.log("PostgreSQL 连接池已关闭")
  }
}
