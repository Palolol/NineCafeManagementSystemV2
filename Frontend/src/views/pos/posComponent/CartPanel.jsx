import { riel } from '../../../utils/format'
import { useCart } from '../../../context/CartContext'

/**
 * Right-hand POS bill summary, quantity controls, discount/cash inputs, and action buttons.
 */
export default function CartPanel({ onPay, onPrint, onCancel }) {
  const cart = useCart()

  return (
    <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-white">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="m-0 text-[15px] font-bold text-heading">Current Bill</h3>
        {cart.itemCount > 0 && (
          <span className="rounded-xl bg-light-primary px-2.5 py-0.5 text-xs font-bold text-primary">
            {cart.itemCount} items
          </span>
        )}
      </div>

      <div className="min-h-[120px] flex-1 overflow-y-auto">
        {cart.lines.length ? (
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="sticky top-0 w-7 border-b border-border bg-[#f8fafc] px-2.5 py-2 text-left text-[11px] tracking-wider text-secondary uppercase">
                  #
                </th>
                <th className="sticky top-0 border-b border-border bg-[#f8fafc] px-2.5 py-2 text-left text-[11px] tracking-wider text-secondary uppercase">
                  Item
                </th>
                <th className="sticky top-0 border-b border-border bg-[#f8fafc] px-2.5 py-2 text-right text-[11px] tracking-wider text-secondary uppercase">
                  Price
                </th>
                <th className="sticky top-0 w-[90px] border-b border-border bg-[#f8fafc] px-2.5 py-2 text-left text-[11px] tracking-wider text-secondary uppercase">
                  Qty
                </th>
                <th className="sticky top-0 border-b border-border bg-[#f8fafc] px-2.5 py-2 text-right text-[11px] tracking-wider text-secondary uppercase">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {cart.lines.map((line, idx) => (
                <tr key={line.id} className="border-b border-[#f0f4f8]">
                  <td className="px-2.5 py-2 align-middle text-secondary">{idx + 1}</td>
                  <td className="px-2.5 py-2 align-middle">{line.name}</td>
                  <td className="px-2.5 py-2 text-right align-middle whitespace-nowrap">
                    {riel(line.price)}
                  </td>
                  <td className="px-2.5 py-2 align-middle">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        className="grid h-6 w-6 cursor-pointer place-items-center rounded-md border border-border bg-white p-0 text-sm leading-none font-bold text-heading hover:bg-light-secondary"
                        onClick={() => cart.decrement(line.id)}
                      >
                        −
                      </button>
                      <span className="min-w-[18px] text-center text-[13px] font-bold">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        className="grid h-6 w-6 cursor-pointer place-items-center rounded-md border border-border bg-white p-0 text-sm leading-none font-bold text-heading hover:bg-light-secondary"
                        onClick={() => cart.increment(line.id)}
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="px-2.5 py-2 text-right align-middle font-bold whitespace-nowrap text-heading">
                    {riel(line.price * line.qty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="px-4 py-9 text-center text-[13px] text-secondary">
            Tap items on the left to start a bill
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-border bg-[#fafbfc] px-4 pt-3 pb-3.5">
        <div className="flex items-center justify-between text-[13px]">
          <label htmlFor="discount" className="m-0 text-[13px] font-semibold text-heading">
            Discount (៛)
          </label>
          <input
            id="discount"
            className="field-input w-[120px] px-2.5 py-1.5 text-right text-[13px]"
            type="number"
            min={0}
            step={100}
            placeholder="0"
            value={cart.discount}
            onChange={(e) =>
              cart.setDiscount(e.target.value === '' ? 0 : Number(e.target.value))
            }
          />
        </div>

        <div className="flex items-center justify-between text-[13px]">
          <label htmlFor="cash" className="m-0 text-[13px] font-semibold text-heading">
            Cash Received (៛)
          </label>
          <input
            id="cash"
            className="field-input w-[120px] px-2.5 py-1.5 text-right text-[13px]"
            type="number"
            min={0}
            step={100}
            placeholder="0"
            value={cart.cashReceived}
            onChange={(e) =>
              cart.setCashReceived(e.target.value === '' ? 0 : Number(e.target.value))
            }
          />
        </div>

        <div className="mt-1 space-y-1 border-t border-dashed border-border pt-2">
          <div className="flex items-center justify-between text-[13px]">
            <span>Subtotal</span>
            <span>{riel(cart.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span>Discount</span>
            <span>− {riel(cart.discount)}</span>
          </div>
          <div className="mt-0.5 flex items-center justify-between text-base font-bold text-heading">
            <span>Grand Total</span>
            <span>{riel(cart.grandTotal)}</span>
          </div>
          <div
            className={`flex items-center justify-between text-[13px] font-bold ${
              cart.balance >= 0 ? 'text-[#0b9e82]' : 'text-[#c8553a]'
            }`}
          >
            <span>Balance / Change</span>
            <span>{riel(cart.balance)}</span>
          </div>
        </div>

        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn col-span-full px-3 py-2.5 text-sm"
            disabled={!cart.lines.length}
            onClick={onPay}
          >
            Payment
          </button>
          <button
            type="button"
            className="btn light px-3 py-2.5 text-sm"
            disabled={!cart.lines.length}
            onClick={onPrint}
          >
            Print
          </button>
          <button
            type="button"
            className="btn danger px-3 py-2.5 text-sm"
            disabled={!cart.lines.length}
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </aside>
  )
}
