import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import BaseModal from './BaseModal'

/**
 * Generic list + create/edit/delete CRUD page driven by declarative column and field schemas.
 */
export default function CrudPage({
  title,
  singular = 'item',
  api,
  perm,
  columns,
  fields,
  extraPayload = () => ({}),
  renderActions,
}) {
  const auth = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [options, setOptions] = useState({})
  const [form, setForm] = useState({})
  const [editing, setEditing] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const can = (action) => auth.can(`${perm}.${action}`)

  const makeBlank = useCallback(
    () =>
      Object.fromEntries(
        fields.map((f) => [f.key, f.default ?? (f.type === 'checkbox' ? false : '')])
      ),
    [fields]
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.list()
      setRows(data || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let cancelled = false
    async function loadOptions() {
      const next = {}
      for (const f of fields) {
        if (!f.options) continue
        next[f.key] =
          typeof f.options === 'function' ? await f.options().catch(() => []) : f.options
      }
      if (!cancelled) setOptions(next)
    }
    loadOptions()
    return () => {
      cancelled = true
    }
  }, [fields])

  function openCreate() {
    setEditing(null)
    setForm(makeBlank())
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(row) {
    setEditing(row)
    const base = makeBlank()
    setForm({
      ...base,
      ...Object.fromEntries(fields.map((f) => [f.key, row[f.key] ?? base[f.key]])),
    })
    setFormError('')
    setModalOpen(true)
  }

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function save(e) {
    e.preventDefault()
    setFormError('')
    const body = {}
    for (const f of fields) {
      let v = form[f.key]
      if (typeof v === 'string') v = v.trim()
      if (f.type === 'number' || f.numeric) v = v === '' ? null : Number(v)
      else if (v === '' && !f.required) v = null
      body[f.key] = v
    }
    Object.assign(body, extraPayload(editing))

    setSaving(true)
    try {
      if (editing) await api.update(editing.id, body)
      else await api.create(body)
      setModalOpen(false)
      await load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(row) {
    if (!window.confirm(`Delete this ${singular}?`)) return
    try {
      await api.remove(row.id)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const formatCell = (col, row) =>
    col.format ? col.format(row[col.key], row) : (row[col.key] ?? '-')

  return (
    <>
      <div className="page-head">
        <h2>{title}</h2>
        {can('create') && (
          <button type="button" className="btn" onClick={openCreate}>
            + New {singular}
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : !rows.length ? (
          <div className="empty">Nothing here yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((c, idx) => (
                    <th key={`${c.key}-${idx}`}>{c.label}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    {columns.map((c, idx) => (
                      <td key={`${c.key}-${idx}`}>
                        {c.badge ? (
                          <span className={`badge ${c.badge(r[c.key], r).cls}`}>
                            {c.badge(r[c.key], r).text}
                          </span>
                        ) : (
                          formatCell(c, r)
                        )}
                      </td>
                    ))}
                    <td className="actions">
                      {renderActions?.(r, load)}
                      {can('update') && (
                        <button
                          type="button"
                          className="btn light small"
                          onClick={() => openEdit(r)}
                        >
                          Edit
                        </button>
                      )}
                      {can('delete') && (
                        <button
                          type="button"
                          className="btn danger small"
                          onClick={() => remove(r)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <BaseModal
          title={editing ? `Edit ${singular}` : `New ${singular}`}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={save}>
            {formError && <div className="alert error mt-2.5">{formError}</div>}
            {fields.map((f) =>
              f.type === 'checkbox' ? (
                <label key={f.key} className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(form[f.key])}
                    onChange={(e) => setField(f.key, e.target.checked)}
                  />{' '}
                  {f.label}
                </label>
              ) : (
                <div key={f.key}>
                  <label htmlFor={`f-${f.key}`} className="field-label">
                    {f.label}
                  </label>
                  {f.options ? (
                    <select
                      id={`f-${f.key}`}
                      className="field-input"
                      value={form[f.key] ?? ''}
                      required={f.required}
                      onChange={(e) => setField(f.key, e.target.value)}
                    >
                      <option value="" disabled>
                        Select…
                      </option>
                      {(options[f.key] || []).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea
                      id={`f-${f.key}`}
                      className="field-input"
                      rows={3}
                      value={form[f.key] ?? ''}
                      required={f.required}
                      onChange={(e) => setField(f.key, e.target.value)}
                    />
                  ) : (
                    <input
                      id={`f-${f.key}`}
                      className="field-input"
                      type={f.type || 'text'}
                      step={f.step}
                      min={f.min}
                      value={form[f.key] ?? ''}
                      required={f.required}
                      onChange={(e) => setField(f.key, e.target.value)}
                    />
                  )}
                </div>
              )
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="btn light"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button className="btn" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </BaseModal>
      )}
    </>
  )
}
