import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

if (process.env.ALLOW_GUEST_CLEANUP !== 'true') {
  throw new Error('Set ALLOW_GUEST_CLEANUP=true to explicitly enable guest cleanup.')
}

const retentionDays = Number(process.env.GUEST_RETENTION_DAYS || 30)
if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
  throw new Error('GUEST_RETENTION_DAYS must be an integer between 1 and 3650.')
}

const prisma = new PrismaClient()
try {
  const expiresBefore = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)
  const result = await prisma.user.deleteMany({
    where: { isGuest: true, createdAt: { lt: expiresBefore } }
  })
  console.log(`Expired guest cleanup completed: ${result.count} account(s) removed.`)
} finally {
  await prisma.$disconnect()
}
