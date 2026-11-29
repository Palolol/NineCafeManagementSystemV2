import { riel, saleTotal, saleUnit } from './format'

/**
 * Daily sales table with inline quantity steppers and delete actions.
 */
export default function DashSalesTable({
  sales,
  canUpdate,
  canDelete,
  onAdjust,
  onRemove,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-left text-[11px] font-bold tracking-wider text-secondary uppercase">
              PRICE
            </th>
            <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-left text-[11px] font-bold tracking-wider text-secondary uppercase">
              CUPS SOLD
            </th>
            <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-left text-[11px] font-bold tracking-wider text-secondary uppercase">
              TOTAL
            </th>
            <th className="border-b border-border bg-[#f8fafc] px-5 py-3 text-right text-[11px] font-bold tracking-wider text-secondary uppercase">
              ACTIONS
            </th>
          </tr>
        </thead>
        <tbody>
          {!sales.length ? (
            <tr>
              <td
                colSpan={4}
                className="px-5 py-[18px] text-left text-[13px] text-[#9ca3af] italic"
              >
                No sales recorded for this date.
              </td>
            </tr>
          ) : (
            sales.map((s, i) => (
              <tr
                key={s.id ?? i}
                className="border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#f8fafc]"
              >
                <td className="px-5 py-3.5 align-middle text-[15px] font-bold text-heading">
                  {riel(saleUnit(s))}
                </td>
                <td className="px-5 py-3.5 align-middle">
                  <div className="inline-flex items-center">
                    <button
                      type="button"
                      className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-l-md border border-[#dfe5ef] bg-white text-base leading-none font-semibold text-heading transition-colors hover:bg-[#f0f4f9] disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={!canUpdate || s.quantity <= 1}
                      onClick={() => onAdjust(s, -1)}
                    >
                      −
                    </button>
                    <span className="flex h-[30px] min-w-[40px] items-center justify-center border-y border-[#dfe5ef] bg-white text-sm font-bold text-heading">
                      {s.quantity}
                    </span>
                    <button
                      type="button"
                      className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-r-md border border-[#dfe5ef] bg-white text-base leading-none font-semibold text-heading transition-colors hover:bg-[#f0f4f9] disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={!canUpdate}
                      onClick={() => onAdjust(s, 1)}
                    >
                      +
                    </button>
                  </div>
                </td>
                <td className="px-5 py-3.5 align-middle text-[15px] font-bold text-[#1a73e8]">
                  {riel(saleTotal(s))}
                </td>
                <td className="px-5 py-3.5 text-right align-middle whitespace-nowrap">
                  {canDelete && (
                    <button
                      type="button"
                      className="ml-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#fca5a5] bg-white text-sm text-[#e53e3e] transition-colors hover:bg-[#fee2e2]"
                      title="Delete sale"
                      onClick={() => onRemove(s)}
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
  )
}
