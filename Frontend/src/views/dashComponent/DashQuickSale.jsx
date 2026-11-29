import { riel } from './format'

/**
 * Quick-sale button strip for recording 1 cup at a configured price tier.
 */
export default function DashQuickSale({ prices, disabled, error, onSale }) {
  return (
    <div className="border-b border-border px-5 pt-3.5 pb-2.5">
      <div className="mb-2.5 text-[11px] font-bold tracking-wider text-secondary uppercase">
        QUICK SALE (RECORD 1 CUP):
      </div>
      <div className="flex flex-wrap gap-2">
        {prices.map((p) => (
          <button
            key={p.id}
            type="button"
            className="cursor-pointer rounded-lg border-none bg-[#1a73e8] px-4 py-2 text-sm font-bold text-white transition-all hover:-translate-y-px hover:bg-[#1558b0] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55"
            disabled={disabled}
            onClick={() => onSale(p)}
          >
            {riel(p.priceRiel)}
          </button>
        ))}
      </div>
      {error && <div className="pt-1 pb-2 text-xs text-[#b91c1c]">{error}</div>}
    </div>
  )
}
