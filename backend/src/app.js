import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import authRoutes from './routes/auth.js'
import courseRoutes from './routes/courses.js'
import groupRoutes, { courseGroups, invites } from './routes/groups.js'
import assignmentRoutes from './routes/assignments.js'
import dashboardRoutes from './routes/dashboard.js'
import { HttpError } from './lib/http.js'
import { query } from './db.js'

const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

function isAllowedOrigin(origin) {
  if (!origin) return true
  if (configuredOrigins.includes(origin)) return true
  if (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true
  }
  if (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) {
    return true
  }
  return false
}

function errorHandler(error, _req, res, _next) {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'The request body is not valid JSON' })
    return
  }
  if (['22P02', '22007', '22008'].includes(error?.code)) {
    res.status(400).json({ error: 'Some of the values sent are not valid' })
    return
  }
  console.error('[api] unhandled error', error)
  res.status(500).json({ error: 'Something went wrong' })
}

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use(helmet())
  app.use(
    cors({
      origin(origin, callback) {
        if (isAllowedOrigin(origin)) {
          callback(null, true)
          return
        }
        callback(new HttpError(403, 'This origin is not allowed to call the API'))
      },
    })
  )
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', async (_req, res, next) => {
    try {
      await query('SELECT 1')
      res.json({ ok: true })
    } catch (error) {
      next(error)
    }
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/courses/:id/groups', courseGroups)
  app.use('/api/courses', courseRoutes)
  app.use('/api/groups', groupRoutes)
  app.use('/api/invites', invites)
  app.use('/api/assignments', assignmentRoutes)
  app.use('/api/dashboard', dashboardRoutes)

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })
  app.use(errorHandler)

  return app
}
