import { z } from 'zod'

export const registerSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(160),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128),
  name: z.string().trim().max(80).optional().default('')
})

export const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(160),
  password: z.string().min(1, 'Kata sandi wajib diisi.').max(128)
})

export const createDocumentSchema = z.object({
  title: z.string().trim().max(180).optional().default(''),
  content: z.string().max(100000, 'Konten melebihi batas 100.000 karakter.').optional().default(''),
  language: z.string().trim().min(2).max(20).optional().default('id-ID'),
  tone: z.enum(['neutral', 'formal', 'academic', 'concise', 'friendly']).optional().default('neutral')
})

export const updateDocumentSchema = z.object({
  title: z.string().trim().max(180).optional(),
  content: z.string().max(100000, 'Konten melebihi batas 100.000 karakter.').optional(),
  language: z.string().trim().min(2).max(20).optional(),
  tone: z.enum(['neutral', 'formal', 'academic', 'concise', 'friendly']).optional()
})

export const checkWritingSchema = z.object({
  documentId: z.string().uuid().optional().nullable(),
  title: z.string().trim().max(180).optional().default(''),
  text: z.string().trim().min(1, 'Teks masih kosong. Tulis atau tempel tulisan terlebih dahulu.').max(25000, 'Batas pemeriksaan adalah 25.000 karakter.'),
  language: z.string().trim().min(2).max(20).optional().default('id-ID'),
  tone: z.enum(['neutral', 'formal', 'academic', 'concise', 'friendly']).optional().default('neutral'),
  model: z.string().trim().min(1).max(60).optional().default('local-rules-v1'),
  strictMode: z.boolean().optional().default(false),
  uiLanguage: z.enum(['id', 'en']).optional().default('id')
})

export const updateSuggestionSchema = z.object({
  status: z.enum(['open', 'applied', 'dismissed'])
})

export const updateSettingsSchema = z.object({
  name: z.string().trim().max(80).optional(),
  uiLanguage: z.enum(['id', 'en']).optional(),
  checkLanguage: z.string().trim().min(2).max(20).optional(),
  writingTone: z.enum(['neutral', 'formal', 'academic', 'concise', 'friendly']).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  editorFontSize: z.number().int().min(14).max(24).optional(),
  preferredModel: z.string().trim().min(1).max(60).optional(),
  strictMode: z.boolean().optional()
})
