import { useCallback, useEffect, useMemo, useState } from 'react'
import { permissionsApi, rolesApi } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import BaseModal from '../components/BaseModal'

/**
 * Role management page with a module-grouped permission assignment modal.
 */
export default function RolesView() {
  const auth = useAuth()
  const [roles, setRoles] = useState([])
  const [allPerms, setAllPerms] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({ id: null, name: '', description: '' })
  const [roleModal, setRoleModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [permRole, setPermRole] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [permError, setPermError] = useState('')

  const groups = useMemo(() => {
    const map = {}
    for (const p of allPerms) {
      ;(map[p.moduleName || 'Other'] ||= []).push(p)
    }
    return Object.entries(map).map(([module, perms]) => ({ module, perms }))
  }, [allPerms])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [r, p] = await Promise.all([
        rolesApi.list(),
        permissionsApi.list().catch(() => []),
      ])
      setRoles(r || [])
      setAllPerms(p || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function openRole(r) {
    setForm({ id: r?.id ?? null, name: r?.name ?? '', description: r?.description ?? '' })
    setFormError('')
    setRoleModal(true)
  }

  async function saveRole(e) {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    const dto = {
      name: form.name.trim(),
      description: form.description.trim() || null,
    }
    try {
      if (form.id) await rolesApi.update(form.id, dto)
      else await rolesApi.create(dto)
      setRoleModal(false)
      await load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeRole(r) {
    if (!window.confirm(`Delete role "${r.name}"?`)) return
    try {
      await rolesApi.remove(r.id)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  function openPerms(r) {
    setPermRole(r)
    setSelected(new Set((r.permissions || []).map((p) => p.id)))
    setPermError('')
  }

  function togglePerm(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const isModuleAllSelected = (g) => g.perms.every((p) => selected.has(p.id))

  function toggleModule(g) {
    setSelected((prev) => {
      const next = new Set(prev)
      const on = !g.perms.every((p) => prev.has(p.id))
      g.perms.forEach((p) => (on ? next.add(p.id) : next.delete(p.id)))
      return next
    })
  }

  async function savePerms() {
    setSaving(true)
    setPermError('')
    try {
      await rolesApi.assignPermissions(permRole.id, [...selected])
      setPermRole(null)
      await load()
    } catch (e) {
      setPermError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>Roles</h2>
        {auth.can('role.create') && (
          <button type="button" className="btn" onClick={() => openRole(null)}>
            + New role
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : !roles.length ? (
          <div className="empty">No roles.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Description</th>
                  <th>Permissions</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                    </td>
                    <td className="muted">{r.description || '-'}</td>
                    <td>
                      <span className="badge">{r.permissions?.length || 0}</span>
                    </td>
                    <td className="actions">
                      {auth.can('role.assign_permission') && (
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => openPerms(r)}
                        >
                          Permissions
                        </button>
                      )}
                      {auth.can('role.update') && (
                        <button
                          type="button"
                          className="btn light small"
                          onClick={() => openRole(r)}
                        >
                          Edit
                        </button>
                      )}
                      {auth.can('role.delete') && (
                        <button
                          type="button"
                          className="btn danger small"
                          onClick={() => removeRole(r)}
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

      {roleModal && (
        <BaseModal
          title={form.id ? 'Edit role' : 'New role'}
          onClose={() => setRoleModal(false)}
        >
          <form onSubmit={saveRole}>
            {formError && <div className="alert error mt-2.5">{formError}</div>}
            <label htmlFor="rn" className="field-label">
              Name
            </label>
            <input
              id="rn"
              className="field-input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
            <label htmlFor="rd" className="field-label">
              Description
            </label>
            <textarea
              id="rd"
              className="field-input"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="btn light"
                onClick={() => setRoleModal(false)}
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

      {permRole && (
        <BaseModal
          title={`Permissions: ${permRole.name}`}
          subtitle="Tick what this role is allowed to do."
          onClose={() => setPermRole(null)}
        >
          {permError && <div className="alert error mt-2.5">{permError}</div>}
          {groups.map((g) => (
            <div key={g.module} className="mt-3.5">
              <label className="check m-0">
                <input
                  type="checkbox"
                  checked={isModuleAllSelected(g)}
                  onChange={() => toggleModule(g)}
                />{' '}
                <strong>{g.module}</strong>
              </label>
              {g.perms.map((p) => (
                <label
                  key={p.id}
                  className="check mt-1.5 mb-0 ml-6 font-normal"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(p.id)}
                    onChange={() => togglePerm(p.id)}
                  />{' '}
                  {p.name}
                </label>
              ))}
            </div>
          ))}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="btn light"
              onClick={() => setPermRole(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              disabled={saving}
              onClick={savePerms}
            >
              {saving ? 'Saving…' : 'Save permissions'}
            </button>
          </div>
        </BaseModal>
      )}
    </>
  )
}
