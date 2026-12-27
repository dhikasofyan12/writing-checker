import 'dotenv/config'
import crypto from 'node:crypto'
import { PrismaClient } from '@prisma/client'

if (process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== 'test') {
  throw new Error('The demo seed is only available in development and test environments.')
}

const prisma = new PrismaClient()

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

async function main() {
  const demoEmail = 'penulis@writingchecker.local'
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } })

  const user = existing ?? await prisma.user.create({
    data: {
      email: demoEmail,
      name: 'Penulis Demo',
      passwordHash: hashPassword('DemoWriter123!'),
      isGuest: false,
      settings: {
        create: {
          uiLanguage: 'id',
          checkLanguage: 'id-ID',
          writingTone: 'neutral',
          theme: 'light',
          editorFontSize: 17,
          preferredModel: 'local-rules-v1',
          strictMode: false
        }
      }
    }
  })

  const docCount = await prisma.document.count({ where: { userId: user.id } })
  if (docCount === 0) {
    const sampleIdContent =
      'Laporan ringkas ini disusun untuk mengevaluasi proses penulisan dokumen di kantor kita. ' +
      'Dalam praktik nya , masih terdapat banyak kalimat yang sangat panjang sekali dan tidak efektif , sehingga pembaca sulit memahami inti pesan utama dengan cepat.'

    const sampleEnContent =
      'This draft outlines our quarterly editorial workflow. In order to improve clarity, team members should review spelling, punctuation , and sentence structure before publishing.'

    const doc1 = await prisma.document.create({
      data: {
        userId: user.id,
        title: 'Catatan Evaluasi Editorial',
        content: sampleIdContent,
        language: 'id-ID',
        tone: 'formal',
        wordCount: sampleIdContent.trim().split(/\s+/).length,
        charCount: sampleIdContent.length,
        latestScore: 76
      }
    })

    await prisma.checkResult.create({
      data: {
        documentId: doc1.id,
        userId: user.id,
        score: 76,
        tone: 'formal',
        toneSummary: 'Nada tulisan cenderung formal namun terdapat pengulangan dan spasi tanda baca.',
        language: 'id-ID',
        checkedText: sampleIdContent,
        correctedText:
          'Laporan ringkas ini disusun untuk mengevaluasi proses penulisan dokumen di kantor kita. ' +
          'Dalam praktiknya, masih terdapat banyak kalimat yang sangat panjang dan tidak efektif, sehingga pembaca sulit memahami inti pesan utama dengan cepat.',
        requestedModel: 'local-rules-v1',
        actualModel: 'local-rules-v1',
        wordCount: sampleIdContent.trim().split(/\s+/).length,
        issueCount: 3,
        suggestions: {
          create: [
            {
              type: 'Spelling',
              originalText: 'praktik nya',
              replacementText: 'praktiknya',
              explanation: 'Klitik "-nya" ditulis serangkai dengan kata yang mendahuluinya.',
              startOffset: sampleIdContent.indexOf('praktik nya'),
              endOffset: sampleIdContent.indexOf('praktik nya') + 'praktik nya'.length
            },
            {
              type: 'Punctuation',
              originalText: ' ,',
              replacementText: ',',
              explanation: 'Hapus spasi sebelum tanda koma.',
              startOffset: sampleIdContent.indexOf(' ,'),
              endOffset: sampleIdContent.indexOf(' ,') + 2
            },
            {
              type: 'Clarity',
              originalText: 'sangat panjang sekali',
              replacementText: 'sangat panjang',
              explanation: 'Hindari pleonasme dengan menggabungkan "sangat" dan "sekali".',
              startOffset: sampleIdContent.indexOf('sangat panjang sekali'),
              endOffset: sampleIdContent.indexOf('sangat panjang sekali') + 'sangat panjang sekali'.length
            }
          ]
        }
      }
    })

    await prisma.document.create({
      data: {
        userId: user.id,
        title: 'Editorial Workflow Draft',
        content: sampleEnContent,
        language: 'en-US',
        tone: 'neutral',
        wordCount: sampleEnContent.trim().split(/\s+/).length,
        charCount: sampleEnContent.length
      }
    })
  }

  console.log('Seed completed for', demoEmail)
}

main()
  .catch((error) => {
    console.error('Seed failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
