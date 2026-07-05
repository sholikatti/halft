import { FastifyInstance } from 'fastify'
import { scrypt, randomBytes, timingSafeEqual } from 'crypto'
import { promisify } from 'util'
import prisma from '../../db/client.js'

const scryptAsync = promisify(scrypt)

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const hash = (await scryptAsync(password, salt, 64)) as Buffer
  return `${salt}:${hash.toString('hex')}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':')
  const hashBuffer = Buffer.from(hash, 'hex')
  const derived = (await scryptAsync(password, salt, 64)) as Buffer
  return timingSafeEqual(hashBuffer, derived)
}

export default async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (request, reply) => {
    const { email, password, firstName } = request.body as { email: string; password: string; firstName?: string }

    if (!email || !password) {
      return reply.status(400).send({ error: { code: 'INVALID_INPUT', message: 'Email and password are required' } })
    }
    if (password.length < 8) {
      return reply.status(400).send({ error: { code: 'INVALID_INPUT', message: 'Password must be at least 8 characters' } })
    }

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return reply.status(409).send({ error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' } })
    }

    const passwordHash = await hashPassword(password)
    const trimmedFirstName = firstName?.trim() || null
    const user = await prisma.user.create({ data: { email, passwordHash, firstName: trimmedFirstName } })

    const token = app.jwt.sign({ userId: user.id, email: user.email })
    app.log.info({ userId: user.id }, 'User registered')

    return reply.status(201).send({ token, user: { id: user.id, email: user.email, firstName: user.firstName } })
  })

  app.post('/auth/login', async (request, reply) => {
    const { email, password } = request.body as { email: string; password: string }

    if (!email || !password) {
      return reply.status(400).send({ error: { code: 'INVALID_INPUT', message: 'Email and password are required' } })
    }

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      return reply.status(401).send({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } })
    }

    const valid = await verifyPassword(password, user.passwordHash)
    if (!valid) {
      return reply.status(401).send({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } })
    }

    const token = app.jwt.sign({ userId: user.id, email: user.email })
    app.log.info({ userId: user.id }, 'User logged in')

    return reply.send({ token, user: { id: user.id, email: user.email, firstName: user.firstName } })
  })
}
