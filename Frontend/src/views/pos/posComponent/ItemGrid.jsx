import { riel } from '../../../utils/format'

/**
 * Clickable grid of POS menu items.
 */
export default function ItemGrid({ items = [], onAdd }) {
  return (
    <div
      className="grid flex-1 content-start gap-2.5 overflow-y-auto pb-2"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))' }}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className="cursor-pointer rounded-xl border border-border bg-white px-2.5 pt-3.5 pb-3 text-center transition-all select-none hover:-translate-y-px hover:border-primary hover:shadow-[0_4px_12px_rgba(0,133,219,0.12)] active:translate-y-0"
          role="button"
          tabIndex={0}
          onClick={() => onAdd(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onAdd(item)
            }
          }}
        >
          <div className="mb-1.5 text-[28px] leading-none">{item.emoji || '📦'}</div>
          <div className="mb-1 text-[13px] leading-tight font-semibold text-heading">
            {item.name}
          </div>
          <div className="text-xs font-bold text-primary">{riel(item.price)}</div>
        </div>
      ))}
      {!items.length && (
        <div className="empty col-span-full">No items in this category</div>
      )}
    </div>
  )
}
