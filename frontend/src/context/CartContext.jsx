import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  RENTAL_FEE_PER_BOOK,
  getBookFormats,
  getFormatInventory,
} from '../constants/books'
import { cartService } from '../services/api'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)

const GUEST_CART_KEY = 'library_cart_guest'

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeGuestCart(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
}

function clearGuestCartStorage() {
  localStorage.removeItem(GUEST_CART_KEY)
}

function CartSessionProvider({ userId, children }) {
  const isAuthenticated = Boolean(userId)
  const [items, setItems] = useState(() => (isAuthenticated ? [] : readGuestCart()))
  const [loading, setLoading] = useState(isAuthenticated)
  const [mutating, setMutating] = useState(false)
  const [error, setError] = useState('')
  const [mergeAdjustments, setMergeAdjustments] = useState([])

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined
    }

    const controller = new AbortController()
    let active = true

    const guestItems = readGuestCart()
    const validGuestPayload = guestItems
      .filter((item) => item?.bookId && item?.format && Number(item?.quantity) > 0)
      .map((item) => ({
        bookId: String(item.bookId),
        format: item.format,
        quantity: Number(item.quantity),
      }))

    const requestPromise =
      validGuestPayload.length > 0
        ? cartService.mergeCart(validGuestPayload).then((merged) => {
            clearGuestCartStorage()
            return { items: merged.items, adjustments: merged.adjustments || [] }
          })
        : cartService.getCart({ signal: controller.signal }).then((cart) => ({
            items: cart.items,
            adjustments: [],
          }))

    requestPromise
      .then(({ items: serverItems, adjustments }) => {
        if (!active) return
        setItems(serverItems)
        if (adjustments.length > 0) {
          setMergeAdjustments(adjustments)
        }
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return
        setError(err.message || 'Unable to load your cart.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [isAuthenticated])

  const updateGuestCart = useCallback((updater) => {
    setItems((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      writeGuestCart(next)
      return next
    })
  }, [])

  const addToCart = useCallback(
    async (book, format, amount = 1) => {
      const bookId = String(book.id || book._id)
      const selectedFormat = format || getBookFormats(book)[0]
      const { available } = getFormatInventory(book, selectedFormat)

      if (!selectedFormat || amount <= 0) {
        return
      }

      setError('')

      if (isAuthenticated) {
        setMutating(true)
        try {
          const updated = await cartService.addItem({
            bookId,
            format: selectedFormat,
            quantity: amount,
          })
          setItems(updated.items)
        } catch (err) {
          setError(err.message || 'Unable to add item to cart.')
          throw err
        } finally {
          setMutating(false)
        }
        return
      }

      if (available <= 0) {
        const err = new Error(`"${book.title}" is currently out of stock in this format.`)
        setError(err.message)
        throw err
      }

      let stockError = null
      updateGuestCart((prev) => {
        const existing = prev.find(
          (item) => item.bookId === bookId && item.format === selectedFormat,
        )
        const nextQty = (existing?.quantity || 0) + amount

        if (nextQty > available) {
          stockError = new Error(
            `Only ${available} ${available === 1 ? 'copy' : 'copies'} available for "${book.title}".`,
          )
          return prev
        }

        if (existing) {
          return prev.map((item) =>
            item.bookId === bookId && item.format === selectedFormat
              ? {
                  ...item,
                  availableCopies: available,
                  quantity: nextQty,
                  inStock: available >= nextQty,
                }
              : item,
          )
        }

        return [
          ...prev,
          {
            id: `${bookId}:${selectedFormat}`,
            cartKey: `${bookId}:${selectedFormat}`,
            bookId,
            title: book.title,
            author: book.author,
            category: book.category,
            coverImage: book.coverImage,
            format: selectedFormat,
            availableCopies: available,
            inStock: available >= amount,
            quantity: amount,
          },
        ]
      })

      if (stockError) {
        setError(stockError.message)
        throw stockError
      }
    },
    [isAuthenticated, updateGuestCart],
  )

  const removeFromCart = useCallback(
    async (bookId, format, itemId) => {
      const targetBookId = String(bookId)
      setError('')

      if (isAuthenticated) {
        const matched = items.find(
          (item) =>
            (itemId && item.id === itemId) ||
            (item.bookId === targetBookId && item.format === format),
        )
        const targetId = matched?.id || itemId || `${targetBookId}:${format}`

        setMutating(true)
        try {
          const updated = await cartService.removeItem(targetId)
          setItems(updated.items)
        } catch (err) {
          setError(err.message || 'Unable to remove item from cart.')
          throw err
        } finally {
          setMutating(false)
        }
        return
      }

      updateGuestCart((prev) =>
        prev.filter((item) => !(item.bookId === targetBookId && item.format === format)),
      )
    },
    [isAuthenticated, items, updateGuestCart],
  )

  const updateQuantity = useCallback(
    async (bookId, format, quantity, itemId) => {
      const targetBookId = String(bookId)
      if (quantity <= 0) {
        await removeFromCart(targetBookId, format, itemId)
        return
      }

      setError('')

      if (isAuthenticated) {
        const matched = items.find(
          (item) =>
            (itemId && item.id === itemId) ||
            (item.bookId === targetBookId && item.format === format),
        )
        const targetId = matched?.id || itemId || `${targetBookId}:${format}`

        setMutating(true)
        try {
          const updated = await cartService.updateItem(targetId, { quantity })
          setItems(updated.items)
        } catch (err) {
          setError(err.message || 'Unable to update item quantity.')
          throw err
        } finally {
          setMutating(false)
        }
        return
      }

      updateGuestCart((prev) =>
        prev.map((item) => {
          if (!(item.bookId === targetBookId && item.format === format)) return item
          const maxForEntry = Math.max(item.availableCopies ?? quantity, 1)
          const capped = Math.min(quantity, maxForEntry)
          return {
            ...item,
            quantity: capped,
            inStock: (item.availableCopies ?? capped) >= capped,
          }
        }),
      )
    },
    [isAuthenticated, items, removeFromCart, updateGuestCart],
  )

  const clearCart = useCallback(() => {
    setItems([])
    setError('')
    setMergeAdjustments([])
    if (!isAuthenticated) {
      clearGuestCartStorage()
    }
  }, [isAuthenticated])

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) return
    setLoading(true)
    setError('')
    try {
      const cart = await cartService.getCart()
      setItems(cart.items)
    } catch (err) {
      setError(err.message || 'Unable to refresh cart.')
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  const getItemQuantity = useCallback(
    (bookId, format) => {
      const targetBookId = String(bookId)
      if (format) {
        return (
          items.find((item) => item.bookId === targetBookId && item.format === format)?.quantity ??
          0
        )
      }
      return items
        .filter((item) => item.bookId === targetBookId)
        .reduce((sum, item) => sum + item.quantity, 0)
    },
    [items],
  )

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0)
  const totalFee = Number((totalItems * RENTAL_FEE_PER_BOOK).toFixed(2))

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        totalFee,
        loading,
        mutating,
        error,
        clearError: () => setError(''),
        mergeAdjustments,
        dismissMergeAdjustments: () => setMergeAdjustments([]),
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart,
        getItemQuantity,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function CartProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  return (
    <CartSessionProvider key={userId ?? 'guest'} userId={userId}>
      {children}
    </CartSessionProvider>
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
