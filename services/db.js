import oracledb from 'oracledb'

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT
oracledb.autoCommit = true
export const connDb = async (query, params) => {
  let connection

  try {
    connection = await oracledb.getConnection({
      user: process.env.ORACLE_USERNAME,
      password: process.env.ORACLE_PASSWORD,
      connectString: process.env.ORACLE_CONNECTION_STRING,
    })

    const result = await connection.execute(query, params)
    return result
  } catch (error) {
    console.error(error.message)
    return error.message
  } finally {
    if (connection) {
      try {
        connection.close()
      } catch (error) {
        console.error(error.message)
      }
    }
  }
}

export const multiConnDb = async (query, params) => {
  let connection

  try {
    connection = await oracledb.getConnection({
      user: process.env.ORACLE_USERNAME,
      password: process.env.ORACLE_PASSWORD,
      connectString: process.env.ORACLE_CONNECTION_STRING,
    })

    const result = await connection.executeMany(query, params)
    return result
  } catch (error) {
    console.error(error.message)
    return error.message
  } finally {
    if (connection) {
      try {
        connection.close()
      } catch (error) {
        console.error(error.message)
      }
    }
  }
}
