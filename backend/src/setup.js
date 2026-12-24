import { pool } from './db.js'
import { runMigrations } from './migrate.js'

runMigrations()
  .then(() => console.log('Database schema is ready'))
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
