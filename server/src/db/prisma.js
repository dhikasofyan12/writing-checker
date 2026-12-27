import { PrismaClient } from '@prisma/client'

export const prisma = new PrismaClient()

export async function checkDatabaseHealth() {
  try {
    await prisma.$queryRaw`SELECT 1`
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error?.code || 'DATABASE_UNAVAILABLE' }
  }
}
