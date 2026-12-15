import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useCart } from '../context/CartContext'
import {
  RENTAL_DURATION_DAYS,
  RENTAL_FEE_PER_BOOK,
  formatFormatLabel,
  getBookFormats,
  getFormatInventory,
} from '../constants/books'
import { bookService } from '../services/api'

export default function BookDetails() {
  const { id } = useParams()
  const { addToCart, getItemQuantity } = useCart()

  const [fetchState, setFetchState] = useState({
    key: '',
    book: null,
    error: '',
  })
  const [selectionState, setSelectionState] = useState({
    key: '',
    format: '',
    quantity: 1,
    formatError: false,
    actionError: '',
  })
  const [adding, setAdding] = useState(false)

  const requestKey = String(id)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    bookService
      .getBookById(id, { signal: controller.signal })
      .then((data) => {
        if (!active) return
        const offered = getBookFormats(data)
        const rentable = offered.filter((fmt) => getFormatInventory(data, fmt).available > 0)
        const defaultFormat =
          offered.length === 1 ? offered[0] : rentable.length === 1 ? rentable[0] : ''

        setFetchState({ key: requestKey, book: data, error: '' })
        setSelectionState({
          key: requestKey,
          format: defaultFormat,
          quantity: 1,
          formatError: false,
          actionError: '',
        })
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return
        setFetchState({
          key: requestKey,
          book: null,
          error: err.status === 404 ? 'Book not found.' : err.message || 'Unable to load book.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [id, requestKey])

  const loading = fetchState.key !== requestKey
  const book = loading ? null : fetchState.book
  const error = loading ? '' : fetchState.error

  if (loading) {
    return (
      <div className="card p-4 text-center text-body-secondary">Loading book details...</div>
    )
  }

  if (error || !book) {
    return (
      <div className="card p-4">
        <p className="mb-3 text-body-secondary">{error || 'Book not found.'}</p>
        <div>
          <Link to="/" className="btn btn-outline-secondary btn-sm">
            Back to Catalog
          </Link>
        </div>
      </div>
    )
  }

  const currentSelection =
    selectionState.key === requestKey
      ? selectionState
      : { key: requestKey, format: '', quantity: 1, formatError: false, actionError: '' }

  const formats = getBookFormats(book)
  const hasMultipleFormats = formats.length > 1
  const activeFormat = formats.includes(currentSelection.format)
    ? currentSelection.format
    : hasMultipleFormats
      ? ''
      : (formats[0] ?? '')

  const isAvailable = book.availableCopies > 0
  const inCartTotal = getItemQuantity(book.id)

  const formatAvailable = activeFormat
    ? getFormatInventory(book, activeFormat).available
    : book.availableCopies
  const inCartForFormat = activeFormat ? getItemQuantity(book.id, activeFormat) : inCartTotal
  const remainingCopies = Math.max(formatAvailable - inCartForFormat, 0)
  const selectedQty = Math.min(currentSelection.quantity, Math.max(remainingCopies, 1))

  const handleAdd = async () => {
    const chosenFormat = hasMultipleFormats ? activeFormat : formats[0]
    if (!chosenFormat) {
      setSelectionState((prev) => ({
        ...prev,
        key: requestKey,
        formatError: true,
        actionError: '',
      }))
      return
    }
    if (remainingCopies <= 0) return

    setSelectionState((prev) => ({
      ...prev,
      key: requestKey,
      formatError: false,
      actionError: '',
    }))
    setAdding(true)
    try {
      await addToCart(book, chosenFormat, selectedQty)
      setSelectionState((prev) => ({ ...prev, key: requestKey, quantity: 1 }))
    } catch (err) {
      setSelectionState((prev) => ({
        ...prev,
        key: requestKey,
        actionError: err.message || 'Unable to add book to cart.',
      }))
    } finally {
      setAdding(false)
    }
  }

  return (
    <section>
      <div className="mb-3">
        <Link to="/" className="text-body-secondary small">
          &larr; Back to Catalog
        </Link>
      </div>
      <div className="card p-4">
        <div className="row g-4 align-items-start">
          <div className="col-12 col-md-4 text-center text-md-start">
            <img src={book.coverImage} alt={book.title} className="book-cover-detail" />
          </div>
          <div className="col-12 col-md-8">
            <div className="d-flex flex-wrap gap-2 mb-2">
              <span className="badge badge-neutral">{book.category}</span>
              {!hasMultipleFormats && formats[0] && (
                <span className="badge badge-neutral">{formatFormatLabel(formats[0])}</span>
              )}
              <span className={`badge ${isAvailable ? 'badge-available' : 'badge-unavailable'}`}>
                {isAvailable
                  ? `${book.availableCopies} ${book.availableCopies === 1 ? 'copy' : 'copies'} available`
                  : 'Out of stock'}
              </span>
            </div>
            <h1 className="h3 mb-1">{book.title}</h1>
            <p className="text-body-secondary mb-3">by {book.author}</p>
            <p className="mb-3">{book.description}</p>
            <p className="small text-body-secondary mb-4">
              Rental fee: <strong className="text-body">${RENTAL_FEE_PER_BOOK.toFixed(2)}</strong>{' '}
              per copy &middot; {RENTAL_DURATION_DAYS}-day rental period
            </p>

            {hasMultipleFormats && (
              <div className="mb-4">
                <div className="form-label small fw-medium mb-2">
                  Format <span className="text-danger">*</span>
                </div>
                <div className="d-flex flex-wrap gap-2" role="group" aria-label="Select format">
                  {formats.map((fmt) => {
                    const { available } = getFormatInventory(book, fmt)
                    const isSelected = activeFormat === fmt
                    return (
                      <button
                        key={fmt}
                        type="button"
                        className={`btn btn-sm ${
                          isSelected ? 'btn-primary' : 'btn-outline-secondary'
                        }`}
                        disabled={available <= 0 || adding}
                        onClick={() =>
                          setSelectionState({
                            key: requestKey,
                            format: fmt,
                            quantity: 1,
                            formatError: false,
                            actionError: '',
                          })
                        }
                      >
                        {formatFormatLabel(fmt)}{' '}
                        <span className="opacity-75">
                          ({available > 0 ? `${available} avail.` : 'Out of stock'})
                        </span>
                      </button>
                    )
                  })}
                </div>
                {currentSelection.formatError && (
                  <div className="text-danger small mt-2">
                    Please select a format before adding to cart.
                  </div>
                )}
              </div>
            )}

            {currentSelection.actionError && (
              <div className="alert alert-error py-2 px-3 small mb-3" role="alert">
                {currentSelection.actionError}
              </div>
            )}

            <div className="pt-3 border-top d-flex flex-wrap align-items-center gap-3">
              {remainingCopies > 0 && (
                <div className="btn-group btn-group-sm" role="group" aria-label="Select quantity">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={selectedQty <= 1 || adding}
                    onClick={() =>
                      setSelectionState((prev) => ({
                        ...prev,
                        key: requestKey,
                        quantity: Math.max(1, selectedQty - 1),
                      }))
                    }
                  >
                    &minus;
                  </button>
                  <span className="btn btn-outline-secondary disabled text-body">
                    {selectedQty}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={selectedQty >= remainingCopies || adding}
                    onClick={() =>
                      setSelectionState((prev) => ({
                        ...prev,
                        key: requestKey,
                        quantity: Math.min(remainingCopies, selectedQty + 1),
                      }))
                    }
                  >
                    +
                  </button>
                </div>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={remainingCopies <= 0 || adding}
                onClick={handleAdd}
              >
                {adding
                  ? 'Adding...'
                  : !isAvailable
                    ? 'Unavailable'
                    : remainingCopies <= 0
                      ? 'All Copies in Cart'
                      : 'Add to Cart'}
              </button>
              {inCartTotal > 0 && (
                <Link to="/cart" className="text-body-secondary small">
                  {inCartTotal} {inCartTotal === 1 ? 'copy' : 'copies'} in cart &rarr;
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
