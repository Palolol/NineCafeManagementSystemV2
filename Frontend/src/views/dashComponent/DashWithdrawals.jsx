import { riel } from './format'

/**
 * Cash withdrawal recording form and daily withdrawal list.
 */
export default function DashWithdrawals({
  amount,
  reason,
  onAmountChange,
  onReasonChange,
  withdrawals,
  label,
  canCreate,
  canUpdate,
  canDelete,
  saving,
  editing,
  error,
  onSave,
  onCancel,
  onEdit,
  onRemove,
}) {
  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      onSave()
    }
  }

  return (
    <div className="mb-5 overflow-hidden rounded-[14px] border border-border bg-white">
      <div className="flex items-center justify-between px-5 pt-[18px] pb-2.5">
        <span className="text-lg font-bold text-heading">Record Withdrawal</span>
        <span className="rounded-full bg-[#fff0f0] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#e06b6b]">
          {label}
        </span>
      </div>

      {canCreate && (
        <div className="flex flex-wrap items-center gap-2.5 px-5 pb-3.5">
          <input
            type="number"
            min={1}
            placeholder="Amount"
            className="min-w-[120px] flex-1 rounded-lg border border-[#dfe5ef] bg-white px-3.5 py-2 text-sm text-heading transition-colors focus:border-[#1a73e8] focus:ring-3 focus:ring-[#dbeafe] focus:outline-none"
            value={amount}
            onChange={(e) => onAmountChange(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <input
            type="text"
            placeholder="Reason"
            className="min-w-[120px] flex-[2] rounded-lg border border-[#dfe5ef] bg-white px-3.5 py-2 text-sm text-heading transition-colors focus:border-[#1a73e8] focus:ring-3 focus:ring-[#dbeafe] focus:outline-none"
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className="cursor-pointer rounded-lg border-none bg-[#f4694e] px-7 py-2 text-sm font-bold whitespace-nowrap text-white transition-all hover:-translate-y-px hover:bg-[#d94e35] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={saving}
            onClick={onSave}
          >
            {saving ? 'Saving…' : editing ? 'Update' : 'Save'}
          </button>
          {editing && (
            <button
              type="button"
              className="cursor-pointer rounded-lg border border-[#dfe5ef] bg-white px-4 py-2 text-sm text-heading hover:bg-bg"
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {error && <div className="px-5 pb-2.5 text-xs text-[#b91c1c]">{error}</div>}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-left text-[11px] font-bold tracking-wider text-secondary uppercase">
                AMOUNT
              </th>
              <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-left text-[11px] font-bold tracking-wider text-secondary uppercase">
                REASON
              </th>
              <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-right text-[11px] font-bold tracking-wider text-secondary uppercase">
                ACTIONS
              </th>
            </tr>
          </thead>
          <tbody>
            {!withdrawals.length ? (
              <tr>
                <td
                  colSpan={3}
                  className="px-5 py-[18px] text-left text-[13px] text-[#9ca3af] italic"
                >
                  No cash withdrawals recorded for this date.
                </td>
              </tr>
            ) : (
              withdrawals.map((w, i) => (
                <tr
                  key={w.id ?? i}
                  className="border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#f8fafc]"
                >
                  <td className="px-5 py-3.5 align-middle text-[15px] font-bold text-[#e53e3e]">
                    {riel(w.amount)}
                  </td>
                  <td className="px-5 py-3.5 align-middle">{w.reason}</td>
                  <td className="px-5 py-3.5 text-right align-middle whitespace-nowrap">
                    {canUpdate && (
                      <button
                        type="button"
                        className="ml-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#fbd38d] bg-white text-sm text-[#c8882a] transition-colors hover:bg-[#fef3c7]"
                        title="Edit withdrawal"
                        onClick={() => onEdit(w)}
                      >
                        ✎
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="ml-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#fca5a5] bg-white text-sm text-[#e53e3e] transition-colors hover:bg-[#fee2e2]"
                        title="Delete withdrawal"
                        onClick={() => onRemove(w)}
                      >
                        🗑
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
