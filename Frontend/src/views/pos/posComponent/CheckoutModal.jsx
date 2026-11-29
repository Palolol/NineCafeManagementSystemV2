import { riel } from '../../../utils/format'
import { useCart } from '../../../context/CartContext'
import BaseModal from '../../../components/BaseModal'

/**
 * Payment confirmation and transaction receipt modal for POS checkout.
 */
export default function CheckoutModal({ open, saving, error, lastBillId, onClose, onConfirm }) {
  const cart = useCart()

  if (!open) return null

  return (
    <BaseModal
      title={lastBillId ? 'Transaction Successful' : 'Confirm Payment'}
      onClose={onClose}
    >
      {lastBillId ? (
        <div className="pt-2 pb-1 text-center">
          <div className="text-[42px] leading-none">✅</div>
          <div className="mt-2 mb-1 text-base font-bold tracking-wide text-primary">
            {lastBillId}
          </div>
          <p className="mt-0 mb-3 text-secondary">
            Bill saved (mock). Ready for next customer.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <button type="button" className="btn" onClick={onClose}>
              New Order
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-3 mb-1.5 space-y-1 rounded-lg bg-[#f8fafc] px-3.5 py-3 text-[13px]">
            <div className="flex items-center justify-between">
              <span>Items</span>
              <span>{cart.itemCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Subtotal</span>
              <span>{riel(cart.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Discount</span>
              <span>− {riel(cart.discount)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between font-bold text-heading">
              <span>Grand Total</span>
              <span>{riel(cart.grandTotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Cash Received</span>
              <span>{riel(cart.cashReceived)}</span>
            </div>
            <div
              className={`flex items-center justify-between font-bold ${
                cart.balance >= 0 ? 'text-[#0b9e82]' : 'text-[#c8553a]'
              }`}
            >
              <span>Change</span>
              <span>{riel(cart.balance)}</span>
            </div>
          </div>

          {error && <div className="alert error mt-2.5">{error}</div>}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="btn light"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              disabled={saving}
              onClick={onConfirm}
            >
              {saving ? 'Saving…' : 'Confirm Payment'}
            </button>
          </div>
        </>
      )}
    </BaseModal>
  )
}
