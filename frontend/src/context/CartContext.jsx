import { createContext, useContext, useEffect, useState } from 'react'
import { RENTAL_FEE_PER_BOOK, getBookFormats } from '../data/mockBooks'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)

const GUEST_CART_KEY = 'library_cart_guest'
const getUserCartKey = (userId) => `library_cart_user_${userId}`

function readCart(key) {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeCart(key, items) {
  localStorage.setItem(key, JSON.stringify(items))
}

function mergeCartItems(baseItems, incomingItems) {
  const merged = baseItems.map((item) => ({ ...item }))

  for (const incoming of incomingItems) {
    const maxCopies = incoming.availableCopies ?? incoming.quantity ?? 1
    const totalForBook = merged
      .filter((item) => item.id === incoming.id)
      .reduce((sum, item) => sum + item.quantity, 0)
    const remaining = Math.max(maxCopies - totalForBook, 0)
    if (remaining <= 0) continue

    const toAdd = Math.min(incoming.quantity || 1, remaining)
    const existing = merged.find(
      (item) => item.id === incoming.id && item.format === incoming.format,
    )

    if (existing) {
      existing.quantity += toAdd
    } else {
      merged.push({
        ...incoming,
        cartKey: `${incoming.id}:${incoming.format}`,
        quantity: toAdd,
      })
    }
  }

  return merged
}

export function CartProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [items, setItems] = useState(() => {
    if (userId) {
      return readCart(getUserCartKey(userId))
    }
    return readCart(GUEST_CART_KEY)
  })

  // Switch between guest cart and per-user cart (merging guest items on login)
  useEffect(() => {
    if (userId) {
      const userKey = getUserCartKey(userId)
      const savedUserCart = readCart(userKey)
      const guestCart = readCart(GUEST_CART_KEY)

      if (guestCart.length > 0) {
        const merged = mergeCartItems(savedUserCart, guestCart)
        writeCart(userKey, merged)
        localStorage.removeItem(GUEST_CART_KEY)
        setItems(merged)
      } else {
        setItems(savedUserCart)
      }
    } else {
      setItems(readCart(GUEST_CART_KEY))
    }
  }, [userId])

  const updateAndPersist = (updater) => {
    setItems((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      const storageKey = userId ? getUserCartKey(userId) : GUEST_CART_KEY
      writeCart(storageKey, next)
      return next
    })
  }

  const addToCart = (book, format, amount = 1) => {
    const selectedFormat = format || getBookFormats(book)[0]
    const maxCopies = book.availableCopies ?? 0
    if (!selectedFormat || maxCopies <= 0 || amount <= 0) return

    updateAndPersist((prev) => {
      const totalForBook = prev
        .filter((item) => item.id === book.id)
        .reduce((sum, item) => sum + item.quantity, 0)
      const remaining = Math.max(maxCopies - totalForBook, 0)
      if (remaining <= 0) return prev

      const toAdd = Math.min(amount, remaining)
      const existing = prev.find(
        (item) => item.id === book.id && item.format === selectedFormat,
      )

      if (existing) {
        return prev.map((item) =>
          item.id === book.id && item.format === selectedFormat
            ? { ...item, availableCopies: maxCopies, quantity: item.quantity + toAdd }
            : item,
        )
      }

      return [
        ...prev,
        {
          ...book,
          format: selectedFormat,
          cartKey: `${book.id}:${selectedFormat}`,
          quantity: toAdd,
        },
      ]
    })
  }

  const updateQuantity = (bookId, format, quantity) => {
    updateAndPersist((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => !(item.id === bookId && item.format === format))
      }

      const otherFormatsQty = prev
        .filter((item) => item.id === bookId && item.format !== format)
        .reduce((sum, item) => sum + item.quantity, 0)

      return prev.map((item) => {
        if (!(item.id === bookId && item.format === format)) return item
        const maxForEntry = Math.max((item.availableCopies ?? quantity) - otherFormatsQty, 1)
        return { ...item, quantity: Math.min(quantity, maxForEntry) }
      })
    })
  }

  const removeFromCart = (bookId, format) => {
    updateAndPersist((prev) =>
      prev.filter((item) => !(item.id === bookId && item.format === format)),
    )
  }

  const clearCart = () => updateAndPersist([])

  const getItemQuantity = (bookId, format) => {
    if (format) {
      return items.find((item) => item.id === bookId && item.format === format)?.quantity ?? 0
    }
    return items
      .filter((item) => item.id === bookId)
      .reduce((sum, item) => sum + item.quantity, 0)
  }

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0)
  const totalFee = Number((totalItems * RENTAL_FEE_PER_BOOK).toFixed(2))

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        totalFee,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        getItemQuantity,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
