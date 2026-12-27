import { env } from './config/env.js'
import { createApp } from './app.js'
import { prisma } from './db/prisma.js'

const app = createApp()

const server = app.listen(env.port, env.host, () => {
  console.log(`Writing Checker API listening on ${env.host}:${env.port}`)
})

async function shutdown(signal) {
  console.log(`Shutting down server (${signal})...`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
