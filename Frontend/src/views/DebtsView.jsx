import CrudPage from '../components/CrudPage'
import { useAuth } from '../context/AuthContext'
import { debtsApi } from '../api/endpoints'
import { riel, todayStr } from '../utils/format'

const columns = [
  { key: 'customerName', label: 'Customer' },
  { key: 'amount', label: 'Amount', format: (v) => riel(v) },
  { key: 'date', label: 'Date' },
  {
    key: 'isPaid',
    label: 'Status',
    badge: (v) => (v ? { text: 'Paid', cls: 'ok' } : { text: 'Unpaid', cls: 'off' }),
  },
]

const fields = [
  { key: 'customerName', label: 'Customer name', required: true },
  { key: 'amount', label: 'Amount (Riel)', type: 'number', required: true, min: 1 },
  { key: 'date', label: 'Date', type: 'date', default: todayStr(), required: true },
  { key: 'isPaid', label: 'Already paid', type: 'checkbox' },
]

/**
 * Customer debt/credit ledger page with one-click payment settlement.
 */
export default function DebtsView() {
  const auth = useAuth()

  async function handlePay(row, reload) {
    try {
      await debtsApi.pay(row.id)
      await reload()
    } catch (e) {
      window.alert(e.message)
    }
  }

  return (
    <CrudPage
      title="Debts"
      singular="debt"
      perm="debt"
      api={debtsApi}
      columns={columns}
      fields={fields}
      renderActions={(row, reload) =>
        !row.isPaid && auth.can('debt.update') ? (
          <button
            type="button"
            className="btn small"
            onClick={() => handlePay(row, reload)}
          >
            Mark paid
          </button>
        ) : null
      }
    />
  )
}
