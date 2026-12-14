import { loadSession } from './session'

const BASE = (import.meta.env.VITE_EXPERT_API_BASE || '/expert-api').replace(/\/+$/, '')

async function expertRequest(path, options = {}) {
  const url = `${BASE}/${path.replace(/^\/+/, '')}`
  let res
  try {
    res = await fetch(url, options)
  } catch {
    throw new Error(
      `Cannot reach the Expert System server (${url}). Start it with: ./dev.sh or dotnet run --project ai_expert_system -- serve`
    )
  }

  const isJson = (res.headers.get('content-type') || '').includes('json')
  const data = isJson ? await res.json().catch(() => null) : await res.text().catch(() => '')

  if (!res.ok) {
    const detail = (data && (data.detail || data.title || data.message)) || `Server returned HTTP ${res.status}`
    throw new Error(detail)
  }
  return data
}

export const expertApi = {
  health: () => expertRequest('health'),
  getSampleFacts: () => expertRequest('facts/sample'),
  importLiveFacts: () => {
    const token = loadSession()?.token
    const headers = {}
    if (token) headers.Authorization = `Bearer ${token}`
    return expertRequest('facts/import-live', { method: 'POST', headers })
  },
  uploadFactsFile: (file) => {
    const form = new FormData()
    form.append('file', file)
    return expertRequest('facts/upload', { method: 'POST', body: form })
  },
  templateUrl: (fmt = 'csv') => `${BASE}/facts/template?fmt=${encodeURIComponent(fmt)}`,
  listRules: () => expertRequest('rules'),
  saveRule: (rule) =>
    expertRequest('rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rule),
    }),
  deleteRule: (id) => expertRequest(`rules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  resetRules: () => expertRequest('rules/reset', { method: 'POST' }),
  runForward: (facts, firingThreshold = 0.2) =>
    expertRequest('infer/forward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ facts, firingThreshold }),
    }),
  runBackward: (goalKey, expectedValue, facts, firingThreshold = 0.2) =>
    expertRequest('infer/backward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        goalKey,
        expectedValue: expectedValue || null,
        facts,
        firingThreshold,
      }),
    }),
  telegramStatus: () => expertRequest('telegram/status'),
  saveTelegramConfig: (payload) =>
    expertRequest('telegram/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  testTelegramToken: (botToken) =>
    expertRequest('telegram/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ botToken: botToken || null }),
    }),
  sendTelegramReport: (payload) =>
    expertRequest('telegram/send-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  simulateTelegramCommand: (command) =>
    expertRequest('telegram/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command }),
    }),
}
