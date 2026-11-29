import { useCallback, useEffect, useMemo, useState } from 'react'
import { dashboardApi } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import DashHeader from './dashComponent/DashHeader'
import DashKpiCards from './dashComponent/DashKpiCards'
import DashQuickSale from './dashComponent/DashQuickSale'
import DashSalesTable from './dashComponent/DashSalesTable'
import DashWithdrawals from './dashComponent/DashWithdrawals'
import { displayDate as formatDate, shiftDate, todayStr } from './dashComponent/format'

/**
 * Daily operations dashboard managing selected date, KPIs, quick sales, and withdrawals.
 */
export default function DashboardView() {
  const auth = useAuth()
  const can = (action) => auth.can(`dashboard.${action}`)

  const [date, setDate] = useState(todayStr)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const [saleError, setSaleError] = useState('')
  const [saleLoading, setSaleLoading] = useState(false)

  const [wAmount, setWAmount] = useState('')
  const [wReason, setWReason] = useState('')
  const [wEditingId, setWEditingId] = useState(null)
  const [wError, setWError] = useState('')
  const [wSaving, setWSaving] = useState(false)

  const isToday = date === todayStr()
  const displayDate = useMemo(() => formatDate(date), [date])

  const prices = data?.priceTiers || []
  const sales = data?.todaySales || data?.sales || []
  const withdrawals = data?.withdrawals || []
  const totalCups = data?.totalCupSold || 0
  const totalIncome = data?.dailyIncome || 0
  const totalWithdrawn = data?.totalWithdrawnToday || 0

  const load = useCallback(async (targetDate) => {
    setError('')
    try {
      const res = await dashboardApi.get(targetDate)
      setData(res)
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    load(date)
  }, [date, load])

  function prevDay() {
    setDate((d) => shiftDate(d, -1))
  }

  function nextDay() {
    setDate((d) => {
      const n = shiftDate(d, 1)
      return n <= todayStr() ? n : d
    })
  }

  function goToday() {
    setDate(todayStr())
  }

  async function quickSale(price) {
    if (!can('create')) return
    setSaleError('')
    setSaleLoading(true)
    try {
      await dashboardApi.addSale({ priceId: price.id, quantity: 1, saleDate: date })
      await load(date)
    } catch (e) {
      setSaleError(e.message)
    } finally {
      setSaleLoading(false)
    }
  }

  async function adjustSale(sale, delta) {
    if (!can('update')) return
    const newQty = (sale.quantity || 1) + delta
    if (newQty < 1) return
    try {
      await dashboardApi.updateSale(sale.id, newQty)
      await load(date)
    } catch (e) {
      setError(e.message)
    }
  }

  async function deleteSale(sale) {
    if (!can('delete') || !window.confirm('Delete this sale record?')) return
    try {
      await dashboardApi.deleteSale(sale.id)
      await load(date)
    } catch (e) {
      setError(e.message)
    }
  }

  function resetWithdrawal() {
    setWEditingId(null)
    setWAmount('')
    setWReason('')
    setWError('')
  }

  function editWithdrawal(w) {
    setWEditingId(w.id)
    setWAmount(w.amount)
    setWReason(w.reason)
    setWError('')
  }

  async function saveWithdrawal() {
    if (!wAmount || !String(wReason).trim()) {
      setWError('Amount and reason are required.')
      return
    }
    setWError('')
    setWSaving(true)
    const dto = {
      amount: Number(wAmount),
      reason: String(wReason).trim(),
      date,
    }
    try {
      if (wEditingId) await dashboardApi.updateWithdrawal(wEditingId, dto)
      else await dashboardApi.addWithdrawal(dto)
      resetWithdrawal()
      await load(date)
    } catch (e) {
      setWError(e.message)
    } finally {
      setWSaving(false)
    }
  }

  async function deleteWithdrawal(w) {
    if (!can('delete') || !window.confirm('Delete this withdrawal?')) return
    try {
      await dashboardApi.deleteWithdrawal(w.id)
      if (wEditingId === w.id) resetWithdrawal()
      await load(date)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      {error && (
        <div className="mb-4 rounded-lg border border-[#fca5a5] bg-[#fee2e2] px-4 py-2.5 text-[13px] text-[#b91c1c]">
          {error}
        </div>
      )}

      <DashHeader
        displayDate={displayDate}
        isToday={isToday}
        onPrev={prevDay}
        onNext={nextDay}
        onToday={goToday}
      />

      <DashKpiCards
        displayDate={displayDate}
        cups={totalCups}
        income={totalIncome}
        withdrawn={totalWithdrawn}
      />

      <div className="mb-5 overflow-hidden rounded-[14px] border border-border bg-white">
        {can('create') && prices.length > 0 && (
          <DashQuickSale
            prices={prices}
            disabled={saleLoading}
            error={saleError}
            onSale={quickSale}
          />
        )}
        <DashSalesTable
          sales={sales}
          canUpdate={can('update')}
          canDelete={can('delete')}
          onAdjust={adjustSale}
          onRemove={deleteSale}
        />
      </div>

      <DashWithdrawals
        amount={wAmount}
        reason={wReason}
        onAmountChange={setWAmount}
        onReasonChange={setWReason}
        withdrawals={withdrawals}
        label={isToday ? 'Today' : displayDate}
        canCreate={can('create')}
        canUpdate={can('update')}
        canDelete={can('delete')}
        saving={wSaving}
        editing={Boolean(wEditingId)}
        error={wError}
        onSave={saveWithdrawal}
        onCancel={resetWithdrawal}
        onEdit={editWithdrawal}
        onRemove={deleteWithdrawal}
      />
    </>
  )
}
