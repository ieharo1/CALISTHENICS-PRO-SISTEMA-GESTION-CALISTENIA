import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Carrito del socio, guardado por gimnasio en este dispositivo. */
export const useCart = create(
  persist(
    (set, get) => ({
      carts: {},
      items: (gymId) => get().carts[gymId] || [],
      add: (gymId, product, qty = 1) => {
        const list = [...(get().carts[gymId] || [])]
        const found = list.find((l) => l.id === product.id)
        if (found) found.quantity = Math.min(99, found.quantity + qty)
        else list.push({ id: product.id, name: product.name, price: product.price_with_tax, category: product.category, color: product.color, quantity: qty })
        set({ carts: { ...get().carts, [gymId]: list } })
      },
      setQty: (gymId, id, quantity) => {
        const list = (get().carts[gymId] || []).map((l) => (l.id === id ? { ...l, quantity } : l)).filter((l) => l.quantity > 0)
        set({ carts: { ...get().carts, [gymId]: list } })
      },
      clear: (gymId) => set({ carts: { ...get().carts, [gymId]: [] } }),
    }),
    { name: 'calipro-cart' },
  ),
)
