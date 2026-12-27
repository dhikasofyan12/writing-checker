import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { buildAnalyticsResponse, toRecentScores } from '../src/controllers/workspaceController.js'

function requestJson(server, method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const address = server.address()
    const payload = body ? JSON.stringify(body) : null
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers
        }
      },
      res => {
        let raw = ''
        res.setEncoding('utf8')
        res.on('data', chunk => { raw += chunk })
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') })
          } catch {
            resolve({ status: res.statusCode, body: raw })
          }
        })
      }
    )
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}

test('API endpoints validate input, protect private routes, and run stateless checks', async () => {
  const app = createApp()
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))

  try {
    const modelsRes = await requestJson(server, 'GET', '/api/models')
    assert.equal(modelsRes.status, 200)
    assert.ok(Array.isArray(modelsRes.body.models))

    const unauthDocs = await requestJson(server, 'GET', '/api/documents')
    assert.equal(unauthDocs.status, 401)
    assert.equal(unauthDocs.body.code, 'AUTH_REQUIRED')

    const emptyCheck = await requestJson(server, 'POST', '/api/check', { text: '   ' })
    assert.equal(emptyCheck.status, 400)
    assert.equal(emptyCheck.body.code, 'VALIDATION_ERROR')

    const validCheck = await requestJson(server, 'POST', '/api/check', {
      text: 'dalam analisa ini , resiko nya besar.',
      language: 'id-ID',
      model: 'local-rules-v1',
      uiLanguage: 'id'
    })
    assert.equal(validCheck.status, 200)
    assert.equal(validCheck.body.persisted, false)
    assert.ok(validCheck.body.checkResult.score >= 0 && validCheck.body.checkResult.score <= 100)
    assert.ok(validCheck.body.checkResult.suggestions.length >= 2)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})

test('analytics recent scores use newest records and return chronological chart order', () => {
  const checks = Array.from({ length: 30 }, (_, index) => ({
    id: String(index + 1),
    score: index + 1,
    issueCount: 0,
    wordCount: 10,
    createdAt: new Date(index),
    document: { title: `Doc ${index + 1}` }
  })).reverse()
  const recent = toRecentScores(checks)

  assert.equal(recent.length, 10)
  assert.equal(recent[0].id, '21')
  assert.equal(recent.at(-1).id, '30')
})

test('analytics summary uses all-time aggregates and the actual latest score', () => {
  const payload = buildAnalyticsResponse({
    checks: [{ id: 'recent', score: 80, issueCount: 2, wordCount: 12, createdAt: new Date() }],
    documentCount: 4,
    suggestionsByType: [{ type: 'Grammar', _count: { _all: 5 } }],
    totalChecks: 34,
    allTime: { _avg: { score: 72.6 }, _sum: { wordCount: 910, issueCount: 46 } },
    latestCheck: { score: 80 }
  })
  assert.equal(payload.summary.averageScore, 73)
  assert.equal(payload.summary.latestScore, 80)
  assert.equal(payload.summary.totalWordsChecked, 910)
  assert.equal(payload.summary.totalIssuesFound, 46)
  assert.equal(payload.categoryBreakdown[0].count, 5)
})
