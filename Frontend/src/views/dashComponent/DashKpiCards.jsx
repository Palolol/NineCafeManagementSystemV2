import { riel, usd } from './format'

/**
 * Daily KPI summary cards for total cups sold, total income, and total withdrawals.
 */
export default function DashKpiCards({ displayDate, cups, income, withdrawn }) {
  return (
    <>
      <h2 className="mb-3.5 text-lg font-bold text-heading">
        Sales for {displayDate}
      </h2>
      <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="flex min-h-[110px] flex-col justify-center rounded-[14px] bg-gradient-to-br from-[#1a73e8] to-[#0f52ba] px-5 py-6 text-white">
          <div className="mb-2.5 text-[11px] font-bold tracking-wider uppercase opacity-90">
            TOTAL CUPS SOLD
          </div>
          <div className="text-4xl leading-none font-extrabold">{cups}</div>
        </div>
        <div className="flex min-h-[110px] flex-col justify-center rounded-[14px] bg-gradient-to-br from-[#2ec4a7] to-[#1a9c82] px-5 py-6 text-white">
          <div className="mb-2.5 text-[11px] font-bold tracking-wider uppercase opacity-90">
            TOTAL INCOME
          </div>
          <div className="text-4xl leading-none font-extrabold">{riel(income)}</div>
          <div className="mt-1.5 text-[13px] font-medium opacity-85">{usd(income)}</div>
        </div>
        <div className="flex min-h-[110px] flex-col justify-center rounded-[14px] bg-gradient-to-br from-[#f4694e] to-[#d94e35] px-5 py-6 text-white">
          <div className="mb-2.5 text-[11px] font-bold tracking-wider uppercase opacity-90">
            TOTAL WITHDRAWN
          </div>
          <div className="text-4xl leading-none font-extrabold">{riel(withdrawn)}</div>
          <div className="mt-1.5 text-[13px] font-medium opacity-85">
            {usd(withdrawn)}
          </div>
        </div>
      </div>
    </>
  )
}
