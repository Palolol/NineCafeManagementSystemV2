/**
 * Category filter tabs for the POS item catalog.
 */
export default function CategoryTabs({ categories = [], value = null, onChange }) {
  const pillClass = (active) =>
    `cursor-pointer rounded-full border px-4 py-1.5 text-[13px] font-semibold transition-colors ${
      active
        ? 'border-primary bg-primary text-white'
        : 'border-border bg-white text-heading hover:border-primary hover:bg-light-primary hover:text-primary'
    }`

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={pillClass(value === null)}
        onClick={() => onChange(null)}
      >
        All
      </button>
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          className={pillClass(value === c.id)}
          onClick={() => onChange(c.id)}
        >
          {c.name}
        </button>
      ))}
    </div>
  )
}
