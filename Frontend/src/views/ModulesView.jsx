import { useCallback, useEffect, useState } from 'react'
import { modulesApi } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import BaseModal from '../components/BaseModal'

/**
 * Permission module category administration page.
 */
export default function ModulesView() {
  const auth = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({ id: null, name: '', description: '' })
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await modulesApi.list()
      setItems(data || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function openCreate() {
    setForm({ id: null, name: '', description: '' })
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(m) {
    setForm({ id: m.id, name: m.name, description: m.description || '' })
    setFormError('')
    setModalOpen(true)
  }

  async function save(e) {
    e.preventDefault()
    setFormError('')
    if (!form.name.trim()) {
      setFormError('Module name is required.')
      return
    }
    setSaving(true)
    const dto = { name: form.name.trim(), description: form.description.trim() }
    try {
      if (form.id) await modulesApi.update(form.id, dto)
      else await modulesApi.create(dto)
      setModalOpen(false)
      await load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(m) {
    if (!window.confirm(`Delete module "${m.name}"? Permissions under it may be affected.`)) {
      return
    }
    try {
      await modulesApi.remove(m.id)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>Modules</h2>
        {auth.can('module.create') && (
          <button type="button" className="btn" onClick={openCreate}>
            + New module
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : !items.length ? (
          <div className="empty">No modules yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name}</strong>
                    </td>
                    <td className="muted">{m.description || '-'}</td>
                    <td className="actions">
                      {auth.can('module.update') && (
                        <button
                          type="button"
                          className="btn light small"
                          onClick={() => openEdit(m)}
                        >
                          Edit
                        </button>
                      )}
                      {auth.can('module.delete') && (
                        <button
                          type="button"
                          className="btn danger small"
                          onClick={() => remove(m)}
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
          title={form.id ? 'Edit module' : 'New module'}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={save}>
            {formError && <div className="alert error mt-2.5">{formError}</div>}
            <label htmlFor="mn" className="field-label">
              Name
            </label>
            <input
              id="mn"
              className="field-input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
            <label htmlFor="md" className="field-label">
              Description
            </label>
            <textarea
              id="md"
              className="field-input"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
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
