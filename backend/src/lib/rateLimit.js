import { HttpError } from './http.js'

// Small in-memory limiter for credential endpoints. It is best-effort (per server
// instance) but stops casual password guessing against the demo API.
const hits = new Map()

export function rateLimit({ windowMs = 10 * 60 * 1000, max = 20, key = (req) => req.ip } = {}) {
  return (req, _res, next) => {
    const now = Date.now()
    if (hits.size > 5000) {
      for (const [entryKey, entry] of hits) {
        if (entry.resetAt <= now) hits.delete(entryKey)
      }
    }

    const entryKey = key(req)
    const entry = hits.get(entryKey)
    if (!entry || entry.resetAt <= now) {
      hits.set(entryKey, { count: 1, resetAt: now + windowMs })
      next()
      return
    }

    entry.count += 1
    if (entry.count > max) {
      next(new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.'))
      return
    }
    next()
  }
}
