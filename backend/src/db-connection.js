const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0'])

function normalizeHost(host) {
  return host.trim().toLowerCase().replace(/^\[|\]$/g, '')
}

// The URL parser is used instead of matching the raw string, because credentials sit
// between `//` and the host (`postgres://user:pass@localhost:5433/db`).
export function isLocalConnection(connectionString) {
  let host = ''
  let hostParam = ''
  try {
    const url = new URL(connectionString)
    host = normalizeHost(url.hostname)
    hostParam = (url.searchParams.get('host') || '').trim()
  } catch {
    const match = connectionString.match(/host=([^\s]+)/i)
    host = match ? normalizeHost(match[1]) : ''
  }
  if (LOCAL_HOSTS.has(host)) return true
  // A filesystem host (`host=/var/run/postgresql`) is a local Unix socket.
  return host.startsWith('/') || hostParam.startsWith('/')
}
