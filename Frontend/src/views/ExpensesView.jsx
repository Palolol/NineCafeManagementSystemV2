import { useCallback } from 'react'
import CrudPage from '../components/CrudPage'
import { useAuth } from '../context/AuthContext'
import { expensesApi } from '../api/endpoints'
import { riel, todayStr } from '../utils/format'

const columns = [
  { key: 'date', label: 'Date' },
  { key: 'description', label: 'Description' },
  { key: 'amount', label: 'Amount', format: (v) => riel(v) },
  { key: 'other', label: 'Other' },
  { key: 'createdBy', label: 'Created by' },
]

const fields = [
  { key: 'date', label: 'Date', type: 'date', default: todayStr(), required: true },
  { key: 'description', label: 'Description', required: true },
  { key: 'amount', label: 'Amount (Riel)', type: 'number', required: true, min: 1 },
  { key: 'other', label: 'Other (optional)', type: 'textarea' },
]

/**
 * Operational expense tracking page with staff attribution.
 */
export default function ExpensesView() {
  const auth = useAuth()

  // The API expects the owning user's public ID: current user on create, original owner on edit.
  const extraPayload = useCallback(
    (row) => ({ userPublicId: row?.userPublicId || auth.user?.userId }),
    [auth.user?.userId]
  )

  return (
    <CrudPage
      title="Expenses"
      singular="expense"
      perm="expense"
      api={expensesApi}
      columns={columns}
      fields={fields}
      extraPayload={extraPayload}
    />
  )
}
