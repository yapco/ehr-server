import express from 'express'
import oracledb from 'oracledb'
import routes from './src/routes/index.js'

const { Application } = express

class App {
  app = Application

  port = 5000

  constructor(appInit) {
    this.app = express()
    this.port = appInit.port
    this.middlewares(appInit.middleWares)
    this.initRoutes()
  }

  middlewares(middleWares) {
    // eslint-disable-next-line array-callback-return
    middleWares.map((middleWare) => {
      this.app.use(middleWare)
    })
  }

  initRoutes() {
    this.app.use(routes)
  }

  async listen() {
    await oracledb.createPool({
      user: process.env.ORACLE_USERNAME,
      password: process.env.ORACLE_PASSWORD,
      connectString: process.env.ORACLE_CONNECTION_STRING,
      poolAlias: 'hrpool',
      poolMax: 10, // maximum size of the pool
      poolMin: 0, // let the pool shrink completely
      poolIncrement: 1, // only grow the pool by one connection at a time
      poolTimeout: 0, // never terminate idle connections
    })
    oracledb.fetchAsString = [oracledb.CLOB]
    this.app.listen(this.port, () => {
      // eslint-disable-next-line
      console.log(`App listening on the port ${this.port}`)
    })
  }
}

export default App
