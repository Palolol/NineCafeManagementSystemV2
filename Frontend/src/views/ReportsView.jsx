import { useCallback, useEffect, useMemo, useState } from 'react'
import { reportsApi } from '../api/endpoints'
import { riel, usd } from '../utils/format'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/**
 * Monthly financial report view displaying income, expenses, profit, and daily breakdowns.
 */
export default function ReportsView() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const sales = useMemo(() => report?.dailySales || [], [report])
  const expenses = useMemo(() => report?.dailyExpenses || [], [report])
  const maxAmount = useMemo(
    () => Math.max(1, ...sales.map((d) => d.amount)),
    [sales]
  )

  const load = useCallback(async (targetYear, targetMonth) => {
    setLoading(true)
    setError('')
    try {
      const data = await reportsApi.monthly(targetYear, targetMonth)
      setReport(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(year, month)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleSubmit(e) {
    e.preventDefault()
    load(year, month)
  }

  return (
    <>
      <div className="page-head">
        <h2>Monthly report</h2>
        <form className="flex gap-2" onSubmit={handleSubmit}>
          <select
            className="field-input w-auto"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <input
            className="field-input w-[100px]"
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
          <button className="btn" disabled={loading}>
            Show
          </button>
        </form>
      </div>

      {error && <div className="alert error">{error}</div>}

      {report && (
        <>
          <div className="grid-stats">
            <div className="card stat">
              <div className="label">Cups sold</div>
              <div className="value">{report.totalCupsSold}</div>
            </div>
            <div className="card stat">
              <div className="label">Income</div>
              <div className="value">{riel(report.totalIncome)}</div>
              <div className="sub muted">{usd(report.totalIncome)}</div>
            </div>
            <div className="card stat">
              <div className="label">Expenses</div>
              <div className="value">{riel(report.totalExpense)}</div>
              <div className="sub muted">{usd(report.totalExpense)}</div>
            </div>
            <div className="card stat">
              <div className="label">Profit</div>
              <div
                className={`value ${
                  report.profit < 0 ? 'text-[#c8553a]' : 'text-[#0b9e82]'
                }`}
              >
                {riel(report.profit)}
              </div>
              <div className="sub muted">{usd(report.profit)}</div>
            </div>
          </div>

          <div className="card mb-[18px]">
            <h3 className="text-base font-bold text-heading">Daily sales</h3>
            {!sales.length ? (
              <div className="empty">No sales this month.</div>
            ) : (
              <div className="mt-3.5 flex h-[190px] items-end gap-1 overflow-x-auto">
                {sales.map((d) => (
                  <div
                    key={d.date}
                    className="flex h-full min-w-[14px] flex-1 flex-col items-center justify-end text-[11px]"
                    title={`${d.date}: ${d.cupsSold} cups, ${riel(d.amount)}`}
                  >
                    <div
                      className="w-full rounded-t bg-primary"
                      style={{ height: `${Math.max(4, (d.amount / maxAmount) * 100)}%` }}
                    />
                    <span>{d.day}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="mb-2.5 text-base font-bold text-heading">Daily expenses</h3>
            {!expenses.length ? (
              <div className="empty">No expenses this month.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((d) => (
                      <tr key={d.date}>
                        <td>{d.date}</td>
                        <td>{riel(d.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}
