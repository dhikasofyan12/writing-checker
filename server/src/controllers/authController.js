import crypto from 'node:crypto'
import { prisma } from '../db/prisma.js'
import { AppError } from '../utils/AppError.js'
import { hashPassword, signToken, verifyPassword } from '../utils/authToken.js'
import { loginSchema, registerSchema } from '../validators/schemas.js'
import { env } from '../config/env.js'

function serializeUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isGuest: user.isGuest,
    createdAt: user.createdAt
  }
}

export async function register(req, res, next) {
  try {
    const input = registerSchema.parse(req.body)
    const email = input.email.toLowerCase()

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      throw new AppError(409, 'Akun tidak dapat dibuat dengan data yang diberikan.', 'REGISTRATION_FAILED')
    }

    const user = await prisma.user.create({
      data: {
        email,
        name: input.name || email.split('@')[0],
        passwordHash: hashPassword(input.password),
        isGuest: false,
        settings: { create: {} }
      },
      include: { settings: true }
    })

    const token = signToken({ sub: user.id, email: user.email, isGuest: false })
    res.status(201).json({
      token,
      user: serializeUser(user),
      settings: user.settings
    })
  } catch (err) {
    next(err)
  }
}

export async function login(req, res, next) {
  try {
    const input = loginSchema.parse(req.body)
    const email = input.email.toLowerCase()

    const user = await prisma.user.findUnique({
      where: { email },
      include: { settings: true }
    })

    if (!user || !user.passwordHash || !verifyPassword(input.password, user.passwordHash)) {
      throw new AppError(401, 'Email atau kata sandi salah.', 'INVALID_CREDENTIALS')
    }

    const settings = user.settings ?? await prisma.userSettings.create({ data: { userId: user.id } })
    const token = signToken({ sub: user.id, email: user.email, isGuest: user.isGuest })

    res.json({
      token,
      user: serializeUser(user),
      settings
    })
  } catch (err) {
    next(err)
  }
}

export async function loginDemo(_req, res, next) {
  try {
    if (env.nodeEnv === 'production') {
      throw new AppError(404, 'Endpoint tidak ditemukan.', 'NOT_FOUND')
    }
    const user = await prisma.user.findUnique({
      where: { email: 'penulis@writingchecker.local' },
      include: { settings: true }
    })
    if (!user || user.isGuest) {
      throw new AppError(404, 'Akun demo belum tersedia.', 'DEMO_UNAVAILABLE')
    }
    const token = signToken({ sub: user.id, email: user.email, isGuest: false })
    res.json({ token, user: serializeUser(user), settings: user.settings })
  } catch (err) {
    next(err)
  }
}

export async function createWorkspaceSession(_req, res, next) {
  try {
    const suffix = crypto.randomBytes(8).toString('hex')
    const email = `workspace-${suffix}@local.writingchecker`

    const user = await prisma.user.create({
      data: {
        email,
        name: '',
        isGuest: true,
        settings: { create: {} }
      },
      include: { settings: true }
    })

    const token = signToken({ sub: user.id, email: user.email, isGuest: true }, 60 * 60 * 24 * 30)
    res.status(201).json({
      token,
      user: serializeUser(user),
      settings: user.settings
    })
  } catch (err) {
    next(err)
  }
}

export async function me(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { settings: true }
    })
    if (!user) {
      throw new AppError(401, 'Akun sesi tidak ditemukan.', 'USER_NOT_FOUND')
    }
    const settings = user.settings ?? await prisma.userSettings.create({ data: { userId: user.id } })
    res.json({
      user: serializeUser(user),
      settings
    })
  } catch (err) {
    next(err)
  }
}
