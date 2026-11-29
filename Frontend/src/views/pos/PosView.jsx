import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCart } from '../../context/CartContext'
import { mockPosApi } from '../../api/mock/posMock'
import { riel } from '../../utils/format'
import CategoryTabs from './posComponent/CategoryTabs'
import ItemGrid from './posComponent/ItemGrid'
import CartPanel from './posComponent/CartPanel'
import CheckoutModal from './posComponent/CheckoutModal'

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/**
 * Point of Sale (POS) screen with category filtering, cart management, checkout, and receipt printing.
 */
export default function PosView() {
  const cart = useCart()

  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeCategory, setActiveCategory] = useState(null)

  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [lastBillId, setLastBillId] = useState('')

  const filteredItems = useMemo(() => {
    if (activeCategory == null) return items
    return items.filter((i) => i.categoryId === activeCategory)
  }, [items, activeCategory])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [cats, its] = await Promise.all([
        mockPosApi.getCategories(),
        mockPosApi.getItems(),
      ])
      setCategories(cats)
      setItems(its)
    } catch (e) {
      setError(e.message || 'Failed to load menu')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function openPayment() {
    if (!cart.lines.length) return
    setCheckoutError('')
    setLastBillId('')
    setCheckoutOpen(true)
  }

  async function confirmPayment() {
    setSaving(true)
    setCheckoutError('')
    try {
      const payload = {
        lines: cart.lines.map((l, idx) => ({
          rowNo: idx + 1,
          itemId: l.id,
          name: l.name,
          price: l.price,
          qty: l.qty,
          lineTotal: l.price * l.qty,
        })),
        subtotal: cart.subtotal,
        discount: Number(cart.discount) || 0,
        grandTotal: cart.grandTotal,
        cashReceived: Number(cart.cashReceived) || 0,
        balance: cart.balance,
      }
      const bill = await mockPosApi.createBill(payload)
      setLastBillId(bill.id)
    } catch (e) {
      setCheckoutError(e.message || 'Transaction failed')
    } finally {
      setSaving(false)
    }
  }

  function closeCheckout() {
    if (lastBillId) {
      cart.clear()
    }
    setCheckoutOpen(false)
    setLastBillId('')
  }

  function cancelBill() {
    if (!cart.lines.length) return
    if (window.confirm('Cancel current transaction and clear the bill?')) {
      cart.clear()
    }
  }

  function printBill() {
    if (!cart.lines.length) return

    const rows = cart.lines
      .map(
        (l, i) =>
          `<tr>
            <td>${i + 1}</td>
            <td>${escapeHtml(l.name)}</td>
            <td style="text-align:right">${riel(l.price)}</td>
            <td style="text-align:center">${l.qty}</td>
            <td style="text-align:right">${riel(l.price * l.qty)}</td>
          </tr>`
      )
      .join('')

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt</title>
        <style>
          body { font-family: 'Courier New', monospace; font-size: 13px; padding: 16px; max-width: 320px; margin: 0 auto; }
          h2 { text-align: center; margin: 0 0 4px; }
          .meta { text-align: center; color: #555; margin-bottom: 12px; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
          th, td { padding: 3px 4px; }
          th { border-bottom: 1px solid #000; text-align: left; font-size: 11px; }
          .totals td { padding-top: 4px; }
          .grand { font-weight: bold; border-top: 1px dashed #000; }
          .center { text-align: center; margin-top: 16px; font-size: 12px; }
        </style>
      </head>
      <body>
        <h2>Nine Cafe</h2>
        <div class="meta">${new Date().toLocaleString()}</div>
        <table>
          <thead>
            <tr><th>#</th><th>Item</th><th style="text-align:right">Price</th><th style="text-align:center">Qty</th><th style="text-align:right">Total</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <table class="totals">
          <tr><td>Subtotal</td><td style="text-align:right">${riel(cart.subtotal)}</td></tr>
          <tr><td>Discount</td><td style="text-align:right">− ${riel(cart.discount)}</td></tr>
          <tr class="grand"><td>Grand Total</td><td style="text-align:right">${riel(cart.grandTotal)}</td></tr>
          <tr><td>Cash</td><td style="text-align:right">${riel(cart.cashReceived)}</td></tr>
          <tr><td>Change</td><td style="text-align:right">${riel(cart.balance)}</td></tr>
        </table>
        <div class="center">Thank you!</div>
        <script>window.onload = () => { window.print(); }</script>
      </body>
      </html>
    `

    const w = window.open('', '_blank', 'width=360,height=600')
    if (!w) return
    w.document.write(html)
    w.document.close()
  }

  return (
    <>
      {error && <div className="alert error">{error}</div>}

      {loading ? (
        <div className="empty">Loading menu…</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-100px)] lg:min-h-[560px] lg:grid-cols-[1fr_380px]">
          <div className="flex min-h-0 flex-col gap-3">
            <CategoryTabs
              categories={categories}
              value={activeCategory}
              onChange={setActiveCategory}
            />
            <ItemGrid items={filteredItems} onAdd={cart.addItem} />
          </div>

          <CartPanel
            onPay={openPayment}
            onCancel={cancelBill}
            onPrint={printBill}
          />
        </div>
      )}

      <CheckoutModal
        open={checkoutOpen}
        saving={saving}
        error={checkoutError}
        lastBillId={lastBillId}
        onClose={closeCheckout}
        onConfirm={confirmPayment}
      />
    </>
  )
}
