function nameFromEmail(email) {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

export function resolveProfessor(env = process.env) {
  const email = (env.ADMIN_EMAIL || '').trim().toLowerCase()
  if (!email) {
    return { name: 'Priya Shah', email: 'teacher@joineazy.dev', password: 'teacher123', fromEnv: false }
  }
  const password = env.ADMIN_PASSWORD || ''
  if (password.length < 8) {
    throw new Error('ADMIN_EMAIL is set but ADMIN_PASSWORD is missing or shorter than 8 characters.')
  }
  return {
    name: (env.ADMIN_NAME || '').trim() || nameFromEmail(email) || 'Professor',
    email,
    password,
    fromEnv: true,
  }
}
