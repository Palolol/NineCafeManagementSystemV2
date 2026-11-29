import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const CartContext = createContext(null)

/**
 * Provides POS shopping cart state, discount/cash calculations, and line item mutations.
 */
export function CartProvider({ children }) {
  // lines: { id, name, price, qty }
  const [lines, setLines] = useState([])
  const [discount, setDiscount] = useState(0) // absolute amount in ៛
  const [cashReceived, setCashReceived] = useState(0) // amount customer paid

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + l.price * l.qty, 0),
    [lines]
  )

  // After discount (never negative)
  const afterDiscount = useMemo(
    () => Math.max(0, subtotal - (Number(discount) || 0)),
    [subtotal, discount]
  )

  // Grand total (no separate tax – matches the original WPF POS)
  const grandTotal = afterDiscount

  const balance = useMemo(() => {
    const cash = Number(cashReceived) || 0
    return cash - grandTotal
  }, [cashReceived, grandTotal])

  const itemCount = useMemo(
    () => lines.reduce((n, l) => n + l.qty, 0),
    [lines]
  )

  const addItem = useCallback((item) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.id === item.id)
      if (existing) {
        return prev.map((l) => (l.id === item.id ? { ...l, qty: l.qty + 1 } : l))
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }]
    })
  }, [])

  const increment = useCallback((id) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l)))
  }, [])

  const decrement = useCallback((id) => {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.id !== id) return [l]
        return l.qty <= 1 ? [] : [{ ...l, qty: l.qty - 1 }]
      })
    )
  }, [])

  const removeLine = useCallback((id) => {
    setLines((prev) => prev.filter((l) => l.id !== id))
  }, [])

  const clear = useCallback(() => {
    setLines([])
    setDiscount(0)
    setCashReceived(0)
  }, [])

  const value = useMemo(
    () => ({
      lines,
      discount,
      setDiscount,
      cashReceived,
      setCashReceived,
      subtotal,
      afterDiscount,
      grandTotal,
      balance,
      itemCount,
      addItem,
      increment,
      decrement,
      removeLine,
      clear,
    }),
    [
      lines,
      discount,
      cashReceived,
      subtotal,
      afterDiscount,
      grandTotal,
      balance,
      itemCount,
      addItem,
      increment,
      decrement,
      removeLine,
      clear,
    ]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within a CartProvider')
  return ctx
}
