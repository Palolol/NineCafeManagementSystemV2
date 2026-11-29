import { Fragment, useCallback, useEffect, useState } from 'react'
import { auditApi } from '../api/endpoints'
import { dateTime } from '../utils/format'

function prettyJson(s) {
  if (!s) return '-'
  try {
    return JSON.stringify(JSON.parse(s), null, 2)
  } catch {
    return s
  }
}

function badgeClass(action) {
  return { create: 'ok', delete: 'off' }[String(action).toLowerCase()] || ''
}

/**
 * System audit trail viewer with entity/action filtering and expandable JSON snapshots.
 */
export default function AuditLogsView() {
  const [limit, setLimit] = useState(100)
  const [entityType, setEntityType] = useState('')
  const [action, setAction] = useState('')
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState(null)

  const load = useCallback(async (params) => {
    setLoading(true)
    setError('')
    try {
      const data = await auditApi.list(params)
      setLogs(data || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load({ limit: 100, entityType: '', action: '' })
  }, [load])

  function handleApply(e) {
    e.preventDefault()
    load({ limit, entityType: entityType.trim(), action })
  }

  return (
    <>
      <div className="page-head">
        <h2>Audit logs</h2>
        <form className="flex flex-wrap gap-2" onSubmit={handleApply}>
          <input
            className="field-input w-[190px]"
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            placeholder="Entity, e.g. DailySale"
          />
          <select
            className="field-input w-auto"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            <option value="">All actions</option>
            <option value="create">create</option>
            <option value="update">update</option>
            <option value="delete">delete</option>
          </select>
          <select
            className="field-input w-auto"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
          >
            <option value={50}>Last 50</option>
            <option value={100}>Last 100</option>
            <option value={300}>Last 300</option>
          </select>
          <button className="btn">Apply</button>
        </form>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : !logs.length ? (
          <div className="empty">No audit entries.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => {
                  const isOpen = openId === l.id
                  return (
                    <Fragment key={l.id}>
                      <tr>
                        <td>{dateTime(l.createdAt)}</td>
                        <td>
                          <strong>{l.userName || '-'}</strong>{' '}
                          <span className="muted">{l.roleName}</span>
                        </td>
                        <td>
                          <span className={`badge ${badgeClass(l.action)}`}>
                            {l.action}
                          </span>
                        </td>
                        <td>
                          {l.entityType} <span className="muted">#{l.entityId}</span>
                        </td>
                        <td className="actions">
                          <button
                            type="button"
                            className="btn light small"
                            onClick={() => setOpenId(isOpen ? null : l.id)}
                          >
                            {isOpen ? 'Hide' : 'Details'}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={5} className="bg-bg">
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                              <div>
                                <strong>Before</strong>
                                <pre className="mt-1.5 mb-0 text-xs break-words whitespace-pre-wrap">
                                  {prettyJson(l.beforeData)}
                                </pre>
                              </div>
                              <div>
                                <strong>After</strong>
                                <pre className="mt-1.5 mb-0 text-xs break-words whitespace-pre-wrap">
                                  {prettyJson(l.afterData)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
