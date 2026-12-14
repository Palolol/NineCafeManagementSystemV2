import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { expertApi } from '../api/expertClient'
import BaseModal from '../components/BaseModal'
import TelegramBotPanel from '../components/TelegramBotPanel'

const FACTS_STORAGE_KEY = 'ncms_expert_facts_v1'

const CONDITION_OPERATORS = [
  { value: 'Equals', label: '== (Equals)' },
  { value: 'NotEquals', label: '!= (Not Equals)' },
  { value: 'GreaterThan', label: '> (Greater Than)' },
  { value: 'GreaterOrEqual', label: '>= (Greater or Equal)' },
  { value: 'LessThan', label: '< (Less Than)' },
  { value: 'LessOrEqual', label: '<= (Less or Equal)' },
  { value: 'Contains', label: 'contains' },
]

const EMPTY_FACT = {
  key: '',
  value: '',
  certaintyFactor: 0.9,
  source: 'user',
}

function createEmptyRule(suggestedId = '') {
  return {
    id: suggestedId,
    name: '',
    category: 'Operations',
    description: '',
    logicalOperator: 'All',
    premises: [{ factKey: '', operator: 'GreaterOrEqual', expectedValue: '' }],
    conclusionKey: '',
    conclusionValue: '',
    ruleCf: 0.85,
    recommendation: '',
    enabled: true,
  }
}

function nextUnusedRuleId(rules) {
  const existing = new Set((rules || []).map((r) => String(r.id).toUpperCase()))
  let idx = (rules?.length || 0) + 1
  while (existing.has(`R${String(idx).padStart(2, '0')}`)) {
    idx++
  }
  return `R${String(idx).padStart(2, '0')}`
}

function cfBadgeClass(cf) {
  if (cf >= 0.6) return 'badge ok'
  if (cf <= -0.2) return 'badge off'
  return 'badge'
}

/**
 * Interactive Rule-Based Expert System Studio (/expert-system):
 * - Insert, edit, upload (CSV/XLSX), or sync live NineCafe facts with Certainty Factors (CF)
 * - Manage IF-THEN production rules, logical operators (All/Any), and RuleCF
 * - Run data-driven Forward Chaining and goal-driven Backward Chaining with MYCIN CF trace
 */
export default function ExpertSystemView() {
  const fileInputRef = useRef(null)

  const [serverOnline, setServerOnline] = useState(false)
  const [engineInfo, setEngineInfo] = useState('')
  const [activeTab, setActiveTab] = useState('facts') // 'facts' | 'rules' | 'inference'

  const [facts, setFacts] = useState(() => {
    try {
      const saved = localStorage.getItem(FACTS_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {
      /* ignore corrupted local cache */
    }
    return []
  })
  const [rules, setRules] = useState([])

  // Fact insert/edit state
  const [factForm, setFactForm] = useState(EMPTY_FACT)
  const [editingFactIndex, setEditingFactIndex] = useState(null)

  // Rule insert/edit modal state
  const [ruleModalOpen, setRuleModalOpen] = useState(false)
  const [ruleForm, setRuleForm] = useState(() => createEmptyRule('R11'))

  // CF & Inference state
  const [firingThreshold, setFiringThreshold] = useState(0.2)
  const [forwardResult, setForwardResult] = useState(null)
  const [backwardGoalKey, setBackwardGoalKey] = useState('Action.RestockBeans')
  const [backwardExpectedVal, setBackwardExpectedVal] = useState('')
  const [backwardResult, setBackwardResult] = useState(null)

  // Telegram status badge indicator
  const [tgStatus, setTgStatus] = useState(null)

  const [busyAction, setBusyAction] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Persist user working-memory facts locally
  useEffect(() => {
    try {
      localStorage.setItem(FACTS_STORAGE_KEY, JSON.stringify(facts))
    } catch {
      /* ignore storage quota */
    }
  }, [facts])

  const loadInitialData = useCallback(async () => {
    setError('')
    try {
      const [healthRes, rulesRes, tgRes] = await Promise.all([
        expertApi.health(),
        expertApi.listRules(),
        expertApi.telegramStatus().catch(() => null),
      ])
      setServerOnline(true)
      setEngineInfo(healthRes.engine || 'Rule-Based Expert System')
      setRules(rulesRes.rules || [])
      if (tgRes) setTgStatus(tgRes)

      if (facts.length === 0) {
        const sampleRes = await expertApi.getSampleFacts()
        setFacts(sampleRes.facts || [])
      }
    } catch (e) {
      setServerOnline(false)
      setError(e.message)
    }
  }, [facts.length])

  useEffect(() => {
    loadInitialData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const knownFactKeys = useMemo(() => {
    const keys = new Set(facts.map((f) => f.key))
    rules.forEach((r) => {
      r.premises?.forEach((p) => p.factKey && keys.add(p.factKey))
      if (r.conclusionKey) keys.add(r.conclusionKey)
    })
    return [...keys].sort()
  }, [facts, rules])

  const knownGoals = useMemo(() => {
    const map = new Map()
    rules.forEach((r) => {
      if (!r.conclusionKey) return
      if (!map.has(r.conclusionKey)) map.set(r.conclusionKey, new Set())
      if (r.conclusionValue) map.get(r.conclusionKey).add(r.conclusionValue)
    })
    return [...map.entries()].map(([key, vals]) => ({
      key,
      values: [...vals],
    }))
  }, [rules])

  // ── Fact Management Handlers ──────────────────────────────────────────────
  function handleSaveFact(e) {
    e.preventDefault()
    const key = factForm.key.trim()
    const value = factForm.value.trim()
    const cf = Math.max(-1, Math.min(1, Number(factForm.certaintyFactor) || 0))
    if (!key || !value) {
      setError('Fact Key and Value are required.')
      return
    }
    setError('')
    const nextFact = { key, value, certaintyFactor: Number(cf.toFixed(2)), source: factForm.source || 'user' }

    setFacts((prev) => {
      if (editingFactIndex !== null && prev[editingFactIndex]) {
        const copy = [...prev]
        copy[editingFactIndex] = nextFact
        return copy
      }
      const sameIdx = prev.findIndex(
        (f) => f.key.toLowerCase() === key.toLowerCase() && f.value.toLowerCase() === value.toLowerCase()
      )
      if (sameIdx >= 0) {
        const copy = [...prev]
        copy[sameIdx] = nextFact
        return copy
      }
      return [...prev, nextFact]
    })

    setNotice(editingFactIndex !== null ? `Updated fact "${key}".` : `Inserted fact "${key} = ${value}" (CF ${cf.toFixed(2)}).`)
    setFactForm(EMPTY_FACT)
    setEditingFactIndex(null)
  }

  function handleInlineFactCfChange(idx, newCf) {
    const clamped = Math.max(-1, Math.min(1, Number(newCf)))
    setFacts((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, certaintyFactor: Number(clamped.toFixed(2)) } : f))
    )
  }

  function handleEditFact(idx) {
    setEditingFactIndex(idx)
    setFactForm({ ...facts[idx] })
    setActiveTab('facts')
  }

  function handleDeleteFact(idx) {
    setFacts((prev) => prev.filter((_, i) => i !== idx))
    if (editingFactIndex === idx) {
      setEditingFactIndex(null)
      setFactForm(EMPTY_FACT)
    }
  }

  function prefillMissingFact(missingKey) {
    setEditingFactIndex(null)
    setFactForm({ key: missingKey, value: '', certaintyFactor: 0.9, source: 'user' })
    setActiveTab('facts')
    setNotice(`Enter a value and CF for missing fact "${missingKey}" below.`)
  }

  async function handleLoadSampleFacts() {
    setBusyAction('sample-facts')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.getSampleFacts()
      setFacts(res.facts || [])
      setEditingFactIndex(null)
      setFactForm(EMPTY_FACT)
      setNotice(`Loaded ${res.facts?.length || 0} sample NineCafe facts into Working Memory.`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyAction('')
    }
  }

  async function handleImportLiveFacts() {
    setBusyAction('import-live')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.importLiveFacts()
      setFacts(res.facts || [])
      setNotice(res.message || 'Imported live facts from NineCafeApi.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyAction('')
    }
  }

  async function handleUploadFactsFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusyAction('upload-facts')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.uploadFactsFile(file)
      const incoming = res.facts || []
      setFacts((prev) => {
        const merged = [...prev]
        incoming.forEach((nf) => {
          const idx = merged.findIndex((f) => f.key.toLowerCase() === nf.key.toLowerCase())
          if (idx >= 0) merged[idx] = nf
          else merged.push(nf)
        })
        return merged
      })
      setNotice(res.message || `Extracted ${incoming.length} facts from ${file.name}.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // ── Rule Base Management Handlers ─────────────────────────────────────────
  function openNewRuleModal() {
    setRuleForm(createEmptyRule(nextUnusedRuleId(rules)))
    setRuleModalOpen(true)
  }

  function openEditRuleModal(rule) {
    setRuleForm({
      ...rule,
      premises: rule.premises?.length
        ? rule.premises.map((p) => ({ ...p }))
        : [{ factKey: '', operator: 'Equals', expectedValue: '' }],
    })
    setRuleModalOpen(true)
  }

  function addPremiseRow() {
    setRuleForm((prev) => ({
      ...prev,
      premises: [...prev.premises, { factKey: '', operator: 'Equals', expectedValue: '' }],
    }))
  }

  function updatePremiseRow(idx, field, value) {
    setRuleForm((prev) => ({
      ...prev,
      premises: prev.premises.map((p, i) => (i === idx ? { ...p, [field]: value } : p)),
    }))
  }

  function removePremiseRow(idx) {
    setRuleForm((prev) => ({
      ...prev,
      premises: prev.premises.filter((_, i) => i !== idx),
    }))
  }

  async function handleSaveRule(e) {
    e.preventDefault()
    const cleanPremises = ruleForm.premises
      .map((p) => ({
        factKey: p.factKey.trim(),
        operator: p.operator,
        expectedValue: p.expectedValue.trim(),
      }))
      .filter((p) => p.factKey && p.expectedValue)

    if (!ruleForm.name.trim() || !ruleForm.conclusionKey.trim() || !ruleForm.conclusionValue.trim() || cleanPremises.length === 0) {
      setError('Rule requires Name, at least 1 complete Premise, Conclusion Key, and Conclusion Value.')
      return
    }

    setBusyAction('save-rule')
    setError('')
    setNotice('')
    try {
      const payload = {
        ...ruleForm,
        id: ruleForm.id.trim() || nextUnusedRuleId(rules),
        name: ruleForm.name.trim(),
        category: ruleForm.category.trim() || 'Operations',
        description: ruleForm.description.trim(),
        premises: cleanPremises,
        conclusionKey: ruleForm.conclusionKey.trim(),
        conclusionValue: ruleForm.conclusionValue.trim(),
        ruleCf: Math.max(-1, Math.min(1, Number(ruleForm.ruleCf) || 0)),
        recommendation: ruleForm.recommendation.trim(),
      }
      const res = await expertApi.saveRule(payload)
      const listRes = await expertApi.listRules()
      setRules(listRes.rules || [])
      setRuleModalOpen(false)
      setNotice(res.message || `Saved rule ${payload.id}.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
    }
  }

  async function handleToggleRuleEnabled(rule) {
    setBusyAction(`toggle:${rule.id}`)
    setError('')
    try {
      await expertApi.saveRule({ ...rule, enabled: !rule.enabled })
      const listRes = await expertApi.listRules()
      setRules(listRes.rules || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
    }
  }

  async function handleDeleteRule(id) {
    setBusyAction(`del-rule:${id}`)
    setError('')
    setNotice('')
    try {
      await expertApi.deleteRule(id)
      setRules((prev) => prev.filter((r) => r.id !== id))
      setNotice(`Deleted rule ${id}.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
    }
  }

  async function handleResetRules() {
    setBusyAction('reset-rules')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.resetRules()
      setRules(res.rules || [])
      setNotice(res.message || 'Rules reset to NineCafe defaults.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
    }
  }

  // ── Inference Handlers (Forward & Backward Chaining) ──────────────────────
  async function handleRunForward() {
    setBusyAction('forward')
    setError('')
    try {
      const res = await expertApi.runForward(facts, Number(firingThreshold))
      setForwardResult(res)
      setActiveTab('inference')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
    }
  }

  async function handleRunBackward(e) {
    e?.preventDefault()
    if (!backwardGoalKey.trim()) {
      setError('Select or enter a Goal Key to prove.')
      return
    }
    setBusyAction('backward')
    setError('')
    try {
      const res = await expertApi.runBackward(
        backwardGoalKey.trim(),
        backwardExpectedVal.trim(),
        facts,
        Number(firingThreshold)
      )
      setBackwardResult(res)
      setActiveTab('inference')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyAction('')
    }
  }

  const enabledRulesCount = useMemo(() => rules.filter((r) => r.enabled).length, [rules])

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Rule-Based Expert System (CF + Forward &amp; Backward Chaining)</h2>
          <p className="mt-0.5 text-xs text-secondary">
            Pure symbolic C# (.NET 10) inference engine — zero ML training, zero external AI APIs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn"
            disabled={!serverOnline || Boolean(busyAction)}
            onClick={handleRunForward}
          >
            {busyAction === 'forward' ? 'Running…' : 'Run Forward Chaining'}
          </button>
          <button
            type="button"
            className="btn light"
            disabled={!serverOnline || Boolean(busyAction)}
            onClick={handleRunBackward}
          >
            {busyAction === 'backward' ? 'Proving…' : 'Run Backward Chaining'}
          </button>
          <button
            type="button"
            className="btn light"
            onClick={loadInitialData}
            disabled={Boolean(busyAction)}
          >
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {notice && (
        <div className="alert border border-[#b7f0df] bg-light-success text-[#0b7a64]">
          {notice}
        </div>
      )}

      {!serverOnline && (
        <div className="card mb-4 border-warning/50 bg-[#fffaf0]">
          <div className="text-sm font-bold text-heading">Expert System Server Offline</div>
          <p className="mt-1 text-xs text-text">
            Start the C# Expert System Minimal API to manage rules and run Forward/Backward Chaining:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-dark px-3 py-2 text-xs text-white">
            dotnet run --project ai_expert_system/NineCafe.ExpertSystem.csproj -- serve --urls http://0.0.0.0:8000
          </pre>
        </div>
      )}

      {/* KPI Status Cards */}
      <div className="grid-stats">
        <div className="card stat">
          <div className="label">Inference Engine</div>
          <div className="value">
            <span className={`badge ${serverOnline ? 'ok' : 'off'}`}>
              {serverOnline ? 'Online (:8000)' : 'Offline'}
            </span>
          </div>
          <div className="sub muted truncate" title={engineInfo}>
            {engineInfo || 'C# .NET 10 Symbolic AI'}
          </div>
        </div>

        <div className="card stat">
          <div className="label">Working Memory Facts</div>
          <div className="value">{facts.length}</div>
          <div className="sub muted">User, Live DB &amp; CSV/XLSX inputs</div>
        </div>

        <div className="card stat">
          <div className="label">Rule Base</div>
          <div className="value">
            {enabledRulesCount} <span className="text-sm font-normal text-secondary">/ {rules.length}</span>
          </div>
          <div className="sub muted">Enabled IF-THEN production rules</div>
        </div>

        <div className="card stat">
          <div className="label">CF Firing Threshold</div>
          <div className="value">{Number(firingThreshold).toFixed(2)}</div>
          <div className="sub muted">MYCIN rule fires when PremiseCF &gt; threshold</div>
        </div>
      </div>

      {/* Navigation Tabs + Global CF Threshold Control */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn ${activeTab === 'facts' ? '' : 'light'}`}
            onClick={() => setActiveTab('facts')}
          >
            1. Facts &amp; CF Manager ({facts.length})
          </button>
          <button
            type="button"
            className={`btn ${activeTab === 'rules' ? '' : 'light'}`}
            onClick={() => setActiveTab('rules')}
          >
            2. Rule Base &amp; RuleCF ({rules.length})
          </button>
          <button
            type="button"
            className={`btn ${activeTab === 'inference' ? '' : 'light'}`}
            onClick={() => setActiveTab('inference')}
          >
            3. Forward &amp; Backward Chaining
          </button>
          <button
            type="button"
            className={`btn ${activeTab === 'telegram' ? '' : 'light'}`}
            onClick={() => setActiveTab('telegram')}
          >
            4. Telegram Bot {tgStatus?.connected ? '●' : ''}
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-1.5">
          <label className="text-xs font-bold text-heading">CF Threshold:</label>
          <input
            type="range"
            min="0"
            max="0.9"
            step="0.05"
            value={firingThreshold}
            onChange={(e) => setFiringThreshold(Number(e.target.value))}
          />
          <span className="w-9 text-right text-xs font-bold text-primary">
            {Number(firingThreshold).toFixed(2)}
          </span>
        </div>
      </div>

      {/* TAB 1: FACTS & CF MANAGER */}
      {activeTab === 'facts' && (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Insert / Edit Fact Form */}
          <div className="card">
            <h3 className="text-base font-bold text-heading">
              {editingFactIndex !== null ? 'Edit Fact & CF' : 'Insert New Fact & CF'}
            </h3>
            <p className="mt-0.5 text-xs text-secondary">
              Add observations to Working Memory with a Certainty Factor between <code>-1.0</code> and <code>+1.0</code>.
            </p>

            <form onSubmit={handleSaveFact} className="mt-3">
              <label className="field-label mt-0">Fact Key</label>
              <input
                className="field-input"
                list="known-fact-keys"
                placeholder="e.g. Daily.CupsSold or Inventory.BeanStockDays"
                value={factForm.key}
                onChange={(e) => setFactForm((p) => ({ ...p, key: e.target.value }))}
                required
              />
              <datalist id="known-fact-keys">
                {knownFactKeys.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>

              <label className="field-label">Fact Value</label>
              <input
                className="field-input"
                placeholder="e.g. 74 or true or High"
                value={factForm.value}
                onChange={(e) => setFactForm((p) => ({ ...p, value: e.target.value }))}
                required
              />

              <label className="field-label">
                Certainty Factor (CF):{' '}
                <span className="text-primary">{Number(factForm.certaintyFactor).toFixed(2)}</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  className="flex-1"
                  min="-1"
                  max="1"
                  step="0.05"
                  value={factForm.certaintyFactor}
                  onChange={(e) =>
                    setFactForm((p) => ({ ...p, certaintyFactor: Number(e.target.value) }))
                  }
                />
                <input
                  type="number"
                  className="field-input w-[84px]"
                  min="-1"
                  max="1"
                  step="0.05"
                  value={factForm.certaintyFactor}
                  onChange={(e) =>
                    setFactForm((p) => ({ ...p, certaintyFactor: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="mt-4 flex gap-2">
                <button type="submit" className="btn flex-1">
                  {editingFactIndex !== null ? 'Update Fact' : 'Insert Fact'}
                </button>
                {editingFactIndex !== null && (
                  <button
                    type="button"
                    className="btn light"
                    onClick={() => {
                      setEditingFactIndex(null)
                      setFactForm(EMPTY_FACT)
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="mt-4 border-t border-border pt-3">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-secondary">
                Bulk Import Facts
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn light small"
                  disabled={!serverOnline || Boolean(busyAction)}
                  onClick={handleImportLiveFacts}
                >
                  {busyAction === 'import-live' ? 'Syncing…' : 'Sync Live DB'}
                </button>
                <button
                  type="button"
                  className="btn light small"
                  disabled={!serverOnline || Boolean(busyAction)}
                  onClick={handleLoadSampleFacts}
                >
                  Load Sample Facts
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={handleUploadFactsFile}
                />
                <button
                  type="button"
                  className="btn light small"
                  disabled={!serverOnline || busyAction === 'upload-facts'}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {busyAction === 'upload-facts' ? 'Uploading…' : 'Upload CSV / XLSX'}
                </button>
                <a className="btn light small" href={expertApi.templateUrl('csv')} download>
                  CSV Template
                </a>
                <a className="btn light small" href={expertApi.templateUrl('xlsx')} download>
                  XLSX Template
                </a>
              </div>
            </div>
          </div>

          {/* Working Memory Table */}
          <div className="card lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-heading">Working Memory (Observed Facts)</h3>
                <p className="mt-0.5 text-xs text-secondary">
                  Adjust CF sliders directly to see how uncertainty affects Forward &amp; Backward Chaining.
                </p>
              </div>
              <button
                type="button"
                className="btn danger small"
                disabled={facts.length === 0}
                onClick={() => {
                  setFacts([])
                  setEditingFactIndex(null)
                  setFactForm(EMPTY_FACT)
                }}
              >
                Clear All
              </button>
            </div>

            <div className="table-wrap mt-3">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fact Key</th>
                    <th>Value</th>
                    <th>Certainty Factor (CF)</th>
                    <th>Source</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {!facts.length ? (
                    <tr>
                      <td colSpan={5} className="empty">
                        Working Memory is empty. Insert a fact, load sample facts, or upload CSV/XLSX.
                      </td>
                    </tr>
                  ) : (
                    facts.map((f, idx) => (
                      <tr key={`${f.key}-${idx}`}>
                        <td className="font-semibold text-heading">{f.key}</td>
                        <td>
                          <code>{f.value}</code>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min="-1"
                              max="1"
                              step="0.05"
                              value={f.certaintyFactor}
                              onChange={(e) => handleInlineFactCfChange(idx, e.target.value)}
                            />
                            <span className={cfBadgeClass(f.certaintyFactor)}>
                              {Number(f.certaintyFactor).toFixed(2)}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="badge">{f.source || 'user'}</span>
                        </td>
                        <td className="actions">
                          <button
                            type="button"
                            className="btn light small"
                            onClick={() => handleEditFact(idx)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn danger small"
                            onClick={() => handleDeleteFact(idx)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RULE BASE & RULE CF MANAGER */}
      {activeTab === 'rules' && (
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-heading">
                Knowledge Base (IF-THEN Rules &amp; RuleCF)
              </h3>
              <p className="mt-0.5 text-xs text-secondary">
                Create, edit, enable/disable, or delete rules persisted in <code>ai_expert_system/data/rules.json</code>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn light small"
                disabled={!serverOnline || Boolean(busyAction)}
                onClick={handleResetRules}
              >
                Reset Default Rules
              </button>
              <button
                type="button"
                className="btn"
                disabled={!serverOnline || Boolean(busyAction)}
                onClick={openNewRuleModal}
              >
                + Add New Rule
              </button>
            </div>
          </div>

          <div className="table-wrap mt-3">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID / Name</th>
                  <th>IF Premises</th>
                  <th>THEN Conclusion</th>
                  <th>Rule CF</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {!rules.length ? (
                  <tr>
                    <td colSpan={6} className="empty">
                      No rules loaded. Ensure the C# Expert System server is running.
                    </td>
                  </tr>
                ) : (
                  rules.map((r) => (
                    <tr key={r.id} className={!r.enabled ? 'opacity-55' : ''}>
                      <td>
                        <div className="font-bold text-heading">
                          {r.id}: {r.name}
                        </div>
                        <div className="text-xs text-secondary">{r.category}</div>
                      </td>
                      <td>
                        <div className="mb-1 text-[11px] font-bold uppercase text-primary">
                          {r.logicalOperator === 'Any' ? 'ANY (OR -> max CF)' : 'ALL (AND -> min CF)'}
                        </div>
                        <ul className="m-0 list-disc pl-4 text-xs">
                          {(r.premises || []).map((p, i) => (
                            <li key={i}>
                              <code>{p.factKey}</code> {p.operator} <code>{p.expectedValue}</code>
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td>
                        <div>
                          <code>{r.conclusionKey}</code> = <strong>{r.conclusionValue}</strong>
                        </div>
                        {r.recommendation && (
                          <div className="mt-0.5 max-w-[260px] text-xs text-secondary">
                            {r.recommendation}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={cfBadgeClass(r.ruleCf)}>
                          {Number(r.ruleCf).toFixed(2)}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`badge cursor-pointer border-0 ${r.enabled ? 'ok' : 'off'}`}
                          disabled={Boolean(busyAction)}
                          onClick={() => handleToggleRuleEnabled(r)}
                        >
                          {r.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                      <td className="actions">
                        <button
                          type="button"
                          className="btn light small"
                          onClick={() => openEditRuleModal(r)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn danger small"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleDeleteRule(r.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: FORWARD & BACKWARD CHAINING INFERENCE */}
      {activeTab === 'inference' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Forward Chaining Panel */}
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-heading">
                  Forward Chaining (Data-Driven)
                </h3>
                <p className="mt-0.5 text-xs text-secondary">
                  Starts from all {facts.length} facts in Working Memory and fires every matching rule until fixed point.
                </p>
              </div>
              <button
                type="button"
                className="btn"
                disabled={!serverOnline || busyAction === 'forward'}
                onClick={handleRunForward}
              >
                {busyAction === 'forward' ? 'Running…' : 'Run Forward'}
              </button>
            </div>

            {forwardResult && (
              <div className="mt-4 space-y-4">
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-heading">
                    Derived Conclusions ({forwardResult.conclusions?.length || 0})
                  </h4>
                  {!forwardResult.conclusions?.length ? (
                    <div className="empty">
                      No rules fired above CF threshold {Number(firingThreshold).toFixed(2)}.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {forwardResult.conclusions.map((c, idx) => (
                        <div key={idx} className="rounded-lg border border-border bg-bg p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-heading">
                              <code>{c.key}</code> = {c.value}
                            </span>
                            <span className={cfBadgeClass(c.certaintyFactor)}>
                              CF {Number(c.certaintyFactor).toFixed(3)} • {c.confidenceLabel}
                            </span>
                          </div>
                          {c.supportingRules?.length > 0 && (
                            <div className="mt-1 text-xs text-secondary">
                              Rules: {c.supportingRules.join(', ')}
                            </div>
                          )}
                          {c.recommendations?.map((rec, rIdx) => (
                            <div key={rIdx} className="mt-1 text-xs font-medium text-heading">
                              → {rec}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {forwardResult.trace?.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-heading">
                      Step-by-Step CF Calculation Trace
                    </h4>
                    <div className="table-wrap max-h-[280px] overflow-y-auto">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Rule</th>
                            <th>Premise × Rule = Derived</th>
                            <th>Combined CF</th>
                          </tr>
                        </thead>
                        <tbody>
                          {forwardResult.trace.map((t) => (
                            <tr key={t.stepNumber}>
                              <td>{t.stepNumber}</td>
                              <td>
                                <div className="font-semibold text-heading">
                                  {t.ruleId}: {t.ruleName}
                                </div>
                                <div className="text-[11px] text-secondary">
                                  {t.matchedPremises?.join(' AND ')}
                                </div>
                              </td>
                              <td className="text-xs">
                                {t.premiseCf.toFixed(2)} × {t.ruleCf.toFixed(2)} ={' '}
                                <strong>{t.derivedCf.toFixed(3)}</strong>
                              </td>
                              <td>
                                <span className={cfBadgeClass(t.combinedCf)}>
                                  {t.combinedCf.toFixed(3)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Backward Chaining Panel */}
          <div className="card">
            <h3 className="text-base font-bold text-heading">
              Backward Chaining (Goal-Driven)
            </h3>
            <p className="mt-0.5 text-xs text-secondary">
              Starts from a hypothesis goal and works backward through rules to verify supporting facts or detect missing evidence.
            </p>

            <form onSubmit={handleRunBackward} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="field-label mt-0">Goal Key</label>
                <input
                  className="field-input"
                  list="known-goal-keys"
                  placeholder="e.g. Action.RestockBeans"
                  value={backwardGoalKey}
                  onChange={(e) => setBackwardGoalKey(e.target.value)}
                  required
                />
                <datalist id="known-goal-keys">
                  {knownGoals.map((g) => (
                    <option key={g.key} value={g.key} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="field-label mt-0">Expected Value (optional)</label>
                <input
                  className="field-input"
                  placeholder="Any"
                  value={backwardExpectedVal}
                  onChange={(e) => setBackwardExpectedVal(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="btn w-full"
                  disabled={!serverOnline || busyAction === 'backward'}
                >
                  {busyAction === 'backward' ? 'Proving Goal…' : 'Prove Goal (Backward Chaining)'}
                </button>
              </div>
            </form>

            {backwardResult && (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-border bg-bg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-heading">
                      Goal: <code>{backwardResult.goalKey}</code>
                      {backwardResult.expectedValue ? ` = ${backwardResult.expectedValue}` : ''}
                    </span>
                    <span className={`badge ${backwardResult.goalReached ? 'ok' : 'off'}`}>
                      {backwardResult.goalReached
                        ? `PROVEN (CF ${Number(backwardResult.goalCf).toFixed(3)})`
                        : 'NOT PROVEN'}
                    </span>
                  </div>
                </div>

                {backwardResult.missingFacts?.length > 0 && (
                  <div className="rounded-lg border border-warning/50 bg-[#fffaf0] p-3">
                    <div className="text-xs font-bold text-heading">
                      Missing Facts Needed to Complete Proof:
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {backwardResult.missingFacts.map((mk) => (
                        <button
                          key={mk}
                          type="button"
                          className="btn light small"
                          onClick={() => prefillMissingFact(mk)}
                        >
                          + Insert {mk}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {backwardResult.conclusions?.length > 0 && (
                  <div className="space-y-2">
                    {backwardResult.conclusions.map((c, idx) => (
                      <div key={idx} className="rounded-lg border border-border bg-white p-2.5 text-xs">
                        <div className="flex items-center justify-between font-bold text-heading">
                          <span>
                            <code>{c.key}</code> = {c.value}
                          </span>
                          <span className={cfBadgeClass(c.certaintyFactor)}>
                            CF {Number(c.certaintyFactor).toFixed(3)}
                          </span>
                        </div>
                        {c.recommendations?.map((rec, rIdx) => (
                          <div key={rIdx} className="mt-1 text-text">
                            → {rec}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {backwardResult.trace?.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-heading">
                      Backward Proof Trace
                    </h4>
                    <div className="table-wrap max-h-[240px] overflow-y-auto">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Rule Sub-Goal</th>
                            <th>Derived CF</th>
                            <th>Combined CF</th>
                          </tr>
                        </thead>
                        <tbody>
                          {backwardResult.trace.map((t) => (
                            <tr key={t.stepNumber}>
                              <td>{t.stepNumber}</td>
                              <td>
                                <div className="font-semibold text-heading">
                                  {t.ruleId}: {t.conclusionKey} = {t.conclusionValue}
                                </div>
                                <div className="text-[11px] text-secondary">
                                  {t.matchedPremises?.join(' AND ')}
                                </div>
                              </td>
                              <td className="text-xs">{t.derivedCf.toFixed(3)}</td>
                              <td>
                                <span className={cfBadgeClass(t.combinedCf)}>
                                  {t.combinedCf.toFixed(3)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Telegram Bot Connection & Commands */}
      {activeTab === 'telegram' && (
        <TelegramBotPanel
          facts={facts}
          firingThreshold={firingThreshold}
          knownGoals={knownGoals}
          onStatusChange={setTgStatus}
        />
      )}

      {/* Rule Builder Modal */}
      {ruleModalOpen && (
        <BaseModal
          title={rules.some((r) => r.id === ruleForm.id) ? `Edit Rule ${ruleForm.id}` : 'Create New Expert Rule'}
          subtitle="Define IF premises, logical combiner (All/Any), THEN conclusion, and Rule CF."
          onClose={() => setRuleModalOpen(false)}
        >
          <form onSubmit={handleSaveRule} className="mt-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="field-label mt-0">Rule ID</label>
                <input
                  className="field-input"
                  value={ruleForm.id}
                  onChange={(e) => setRuleForm((p) => ({ ...p, id: e.target.value }))}
                  placeholder="R11"
                />
              </div>
              <div>
                <label className="field-label mt-0">Category</label>
                <input
                  className="field-input"
                  value={ruleForm.category}
                  onChange={(e) => setRuleForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="Operations / Inventory / Finance"
                />
              </div>
            </div>

            <label className="field-label">Rule Name</label>
            <input
              className="field-input"
              value={ruleForm.name}
              onChange={(e) => setRuleForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Low Milk Stock Alert"
              required
            />

            <label className="field-label">Logical Operator (Premise Aggregation)</label>
            <select
              className="field-input"
              value={ruleForm.logicalOperator}
              onChange={(e) => setRuleForm((p) => ({ ...p, logicalOperator: e.target.value }))}
            >
              <option value="All">ALL (AND — uses min Premise CF)</option>
              <option value="Any">ANY (OR — uses max Premise CF)</option>
            </select>

            <div className="mt-3 flex items-center justify-between">
              <span className="text-[13px] font-semibold text-heading">IF Premises</span>
              <button type="button" className="btn light small" onClick={addPremiseRow}>
                + Add Premise
              </button>
            </div>

            <div className="mt-1.5 space-y-2">
              {ruleForm.premises.map((p, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    className="field-input col-span-5"
                    list="known-fact-keys"
                    placeholder="Fact Key"
                    value={p.factKey}
                    onChange={(e) => updatePremiseRow(idx, 'factKey', e.target.value)}
                    required
                  />
                  <select
                    className="field-input col-span-3 px-1.5"
                    value={p.operator}
                    onChange={(e) => updatePremiseRow(idx, 'operator', e.target.value)}
                  >
                    {CONDITION_OPERATORS.map((op) => (
                      <option key={op.value} value={op.value}>
                        {op.label}
                      </option>
                    ))}
                  </select>
                  <input
                    className="field-input col-span-3"
                    placeholder="Value"
                    value={p.expectedValue}
                    onChange={(e) => updatePremiseRow(idx, 'expectedValue', e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn danger small col-span-1 px-0"
                    disabled={ruleForm.premises.length <= 1}
                    onClick={() => removePremiseRow(idx)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div>
                <label className="field-label mt-0">THEN Conclusion Key</label>
                <input
                  className="field-input"
                  value={ruleForm.conclusionKey}
                  onChange={(e) => setRuleForm((p) => ({ ...p, conclusionKey: e.target.value }))}
                  placeholder="Action.RestockMilk"
                  required
                />
              </div>
              <div>
                <label className="field-label mt-0">Conclusion Value</label>
                <input
                  className="field-input"
                  value={ruleForm.conclusionValue}
                  onChange={(e) => setRuleForm((p) => ({ ...p, conclusionValue: e.target.value }))}
                  placeholder="Urgent"
                  required
                />
              </div>
            </div>

            <label className="field-label">
              Rule Certainty Factor (RuleCF):{' '}
              <span className="text-primary">{Number(ruleForm.ruleCf).toFixed(2)}</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                className="flex-1"
                min="-1"
                max="1"
                step="0.05"
                value={ruleForm.ruleCf}
                onChange={(e) => setRuleForm((p) => ({ ...p, ruleCf: Number(e.target.value) }))}
              />
              <input
                type="number"
                className="field-input w-[84px]"
                min="-1"
                max="1"
                step="0.05"
                value={ruleForm.ruleCf}
                onChange={(e) => setRuleForm((p) => ({ ...p, ruleCf: Number(e.target.value) }))}
              />
            </div>

            <label className="field-label">Recommendation (shown when rule fires)</label>
            <input
              className="field-input"
              value={ruleForm.recommendation}
              onChange={(e) => setRuleForm((p) => ({ ...p, recommendation: e.target.value }))}
              placeholder="e.g. Order 20 cartons from Mekong Dairy Supply"
            />

            <label className="check">
              <input
                type="checkbox"
                checked={ruleForm.enabled}
                onChange={(e) => setRuleForm((p) => ({ ...p, enabled: e.target.checked }))}
              />
              Rule Enabled
            </label>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="btn light"
                onClick={() => setRuleModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn"
                disabled={busyAction === 'save-rule'}
              >
                {busyAction === 'save-rule' ? 'Saving…' : 'Save Rule'}
              </button>
            </div>
          </form>
        </BaseModal>
      )}
    </>
  )
}
