import { useCallback, useEffect, useState } from 'react'
import { rolesApi, usersApi } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import BaseModal from '../components/BaseModal'

const blankForm = () => ({
  id: null,
  username: '',
  fullName: '',
  email: '',
  phoneNumber: '',
  roleId: '',
  password: '',
  isActive: true,
})

/**
 * Staff user account management page with role assignment and activation controls.
 */
export default function UsersView() {
  const auth = useAuth()
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState(blankForm)
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const roleName = (id) => roles.find((r) => r.id === id)?.name

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [u, r] = await Promise.all([
        usersApi.list(),
        rolesApi.list().catch(() => []),
      ])
      setUsers(u || [])
      setRoles(r || [])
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
    setForm(blankForm())
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(u) {
    setForm({
      ...blankForm(),
      id: u.id ?? u.userId ?? u.publicId,
      username: u.username,
      fullName: u.fullName || '',
      email: u.email || '',
      phoneNumber: u.phoneNumber || u.phone || '',
      roleId: u.roleId ?? '',
      isActive: u.isActive !== false,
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
    setSaving(true)
    const base = {
      username: form.username.trim(),
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phoneNumber: form.phoneNumber.trim(),
      roleId: Number(form.roleId),
    }
    try {
      if (form.id) {
        await usersApi.update(form.id, { ...base, isActive: form.isActive })
      } else {
        await usersApi.create({ ...base, password: form.password })
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(u) {
    if (!window.confirm(`Delete user "${u.username}"?`)) return
    try {
      await usersApi.remove(u.id ?? u.userId ?? u.publicId)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>Users</h2>
        {auth.can('user.create') && (
          <button type="button" className="btn" onClick={openCreate}>
            + New user
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : !users.length ? (
          <div className="empty">No users.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Full name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id ?? u.userId ?? u.username}>
                    <td>
                      <strong>{u.username}</strong>
                    </td>
                    <td>{u.fullName || '-'}</td>
                    <td className="muted">{u.email || '-'}</td>
                    <td>
                      <span className="badge">
                        {u.roleName || u.role || roleName(u.roleId) || '-'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive !== false ? 'ok' : 'off'}`}>
                        {u.isActive !== false ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="actions">
                      {auth.can('user.update') && (
                        <button
                          type="button"
                          className="btn light small"
                          onClick={() => openEdit(u)}
                        >
                          Edit
                        </button>
                      )}
                      {auth.can('user.delete') && (
                        <button
                          type="button"
                          className="btn danger small"
                          onClick={() => remove(u)}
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
          title={form.id ? 'Edit user' : 'New user'}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={save}>
            {formError && <div className="alert error mt-2.5">{formError}</div>}
            <label htmlFor="uu" className="field-label">
              Username
            </label>
            <input
              id="uu"
              className="field-input"
              value={form.username}
              onChange={(e) => setField('username', e.target.value)}
              required
            />
            <label htmlFor="uf" className="field-label">
              Full name
            </label>
            <input
              id="uf"
              className="field-input"
              value={form.fullName}
              onChange={(e) => setField('fullName', e.target.value)}
              required
            />
            <label htmlFor="ue" className="field-label">
              Email
            </label>
            <input
              id="ue"
              className="field-input"
              type="email"
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
            />
            <label htmlFor="up" className="field-label">
              Phone
            </label>
            <input
              id="up"
              className="field-input"
              value={form.phoneNumber}
              onChange={(e) => setField('phoneNumber', e.target.value)}
            />
            <label htmlFor="ur" className="field-label">
              Role
            </label>
            <select
              id="ur"
              className="field-input"
              value={form.roleId}
              onChange={(e) => setField('roleId', e.target.value)}
              required
            >
              <option value="" disabled>
                Select a role
              </option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            {!form.id ? (
              <>
                <label htmlFor="upw" className="field-label">
                  Password
                </label>
                <input
                  id="upw"
                  className="field-input"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  required
                />
              </>
            ) : (
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setField('isActive', e.target.checked)}
                />{' '}
                Active
              </label>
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
