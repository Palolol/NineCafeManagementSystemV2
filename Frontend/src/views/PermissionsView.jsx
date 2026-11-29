import { useCallback, useEffect, useState } from 'react'
import { modulesApi, permissionsApi } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import BaseModal from '../components/BaseModal'

/**
 * Granular permission dictionary management page linked to permission modules.
 */
export default function PermissionsView() {
  const auth = useAuth()
  const [items, setItems] = useState([])
  const [modules, setModules] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({ id: null, name: '', description: '', moduleId: '' })
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const moduleName = (id) =>
    modules.find((m) => String(m.id) === String(id))?.name

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [permissions, moduleList] = await Promise.all([
        permissionsApi.list().catch(() => []),
        modulesApi.list().catch(() => []),
      ])
      setItems(permissions || [])
      setModules(moduleList || [])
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
    setForm({ id: null, name: '', description: '', moduleId: modules[0]?.id ?? '' })
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(permission) {
    setForm({
      id: permission.id,
      name: permission.name || '',
      description: permission.description || '',
      moduleId: permission.moduleId ?? '',
    })
    setFormError('')
    setModalOpen(true)
  }

  async function save(e) {
    e.preventDefault()
    setFormError('')
    if (!form.name.trim()) {
      setFormError('Permission name is required.')
      return
    }
    if (!form.moduleId) {
      setFormError('Please choose a module.')
      return
    }

    setSaving(true)
    const dto = {
      name: form.name.trim(),
      description: form.description.trim(),
      moduleId: Number(form.moduleId),
    }

    try {
      if (form.id) await permissionsApi.update(form.id, dto)
      else await permissionsApi.create(dto)
      setModalOpen(false)
      await load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(permission) {
    if (!window.confirm(`Delete permission "${permission.name}"?`)) return
    try {
      await permissionsApi.remove(permission.id)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>Permissions</h2>
        {auth.can('permission.create') && (
          <button type="button" className="btn" onClick={openCreate}>
            + New permission
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : !items.length ? (
          <div className="empty">No permissions yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Module</th>
                  <th>Description</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((permission) => (
                  <tr key={permission.id}>
                    <td>
                      <strong>{permission.name}</strong>
                    </td>
                    <td>
                      <span className="badge">
                        {permission.moduleName || moduleName(permission.moduleId) || '-'}
                      </span>
                    </td>
                    <td className="muted">{permission.description || '-'}</td>
                    <td className="actions">
                      {auth.can('permission.update') && (
                        <button
                          type="button"
                          className="btn light small"
                          onClick={() => openEdit(permission)}
                        >
                          Edit
                        </button>
                      )}
                      {auth.can('permission.delete') && (
                        <button
                          type="button"
                          className="btn danger small"
                          onClick={() => remove(permission)}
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
          title={form.id ? 'Edit permission' : 'New permission'}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={save}>
            {formError && <div className="alert error mt-2.5">{formError}</div>}

            <label htmlFor="permission-name" className="field-label">
              Name
            </label>
            <input
              id="permission-name"
              className="field-input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />

            <label htmlFor="permission-module" className="field-label">
              Module
            </label>
            <select
              id="permission-module"
              className="field-input"
              value={form.moduleId}
              onChange={(e) => setForm((f) => ({ ...f, moduleId: e.target.value }))}
              required
            >
              <option value="" disabled>
                Select a module
              </option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <label htmlFor="permission-description" className="field-label">
              Description
            </label>
            <textarea
              id="permission-description"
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
