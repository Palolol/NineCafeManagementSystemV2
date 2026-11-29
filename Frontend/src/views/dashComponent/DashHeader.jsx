/**
 * Dashboard header with title and previous/next/today date navigation controls.
 */
export default function DashHeader({ displayDate, isToday, onPrev, onNext, onToday }) {
  return (
    <div className="mb-5 flex flex-col items-center gap-3 text-center">
      <h1 className="m-0 text-[26px] font-bold text-heading">
        Nine Cafe – Management System
      </h1>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-md border border-[#dfe5ef] bg-white text-lg leading-none text-heading transition-colors hover:bg-[#f0f4f9]"
          onClick={onPrev}
        >
          &#8249;
        </button>
        <span className="flex min-w-[130px] items-center justify-center gap-1.5 rounded-lg border border-[#dfe5ef] bg-white px-3.5 py-1.5 text-sm font-semibold text-heading">
          <span className="text-[15px]">📅</span>
          {displayDate}
        </span>
        <button
          type="button"
          className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-md border border-[#dfe5ef] bg-white text-lg leading-none text-heading transition-colors hover:bg-[#f0f4f9] disabled:cursor-not-allowed disabled:opacity-40"
          disabled={isToday}
          onClick={onNext}
        >
          &#8250;
        </button>
        <button
          type="button"
          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[13px] font-semibold transition-all ${
            isToday
              ? 'border-primary bg-primary text-white'
              : 'border-[#dfe5ef] bg-white text-heading hover:bg-[#f0f4f9]'
          }`}
          onClick={onToday}
        >
          🕐 Today
        </button>
      </div>
    </div>
  )
}
