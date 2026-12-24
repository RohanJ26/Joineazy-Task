import { createApp } from './app.js'
import { pool } from './db.js'

const port = Number(process.env.PORT || 4000)
const app = createApp()
const server = app.listen(port, () => {
  console.log(`Joineazy API listening on ${port}`)
})

function shutdown() {
  server.close(() => {
    pool.end().finally(() => process.exit(0))
  })
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
