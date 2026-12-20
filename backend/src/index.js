import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import authRoutes from './routes/auth.js'
import groupRoutes, { invites } from './routes/groups.js'
import assignmentRoutes from './routes/assignments.js'
import dashboardRoutes from './routes/dashboard.js'
import { HttpError } from './lib/http.js'
import { query } from './db.js'

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  })
)
app.use(express.json())

app.get('/api/health', async (_req, res, next) => {
  try {
    await query('SELECT 1')
    res.json({ ok: true })
  } catch (error) {
    next(error)
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/groups', groupRoutes)
app.use('/api/invites', invites)
app.use('/api/assignments', assignmentRoutes)
app.use('/api', dashboardRoutes)

app.use((error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  console.error(error)
  res.status(500).json({ error: 'Something went wrong' })
})

const port = Number(process.env.PORT || 4000)
app.listen(port, () => {
  console.log(`API listening on ${port}`)
})
