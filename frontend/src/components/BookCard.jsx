import { useState } from 'react'
import { Link } from 'react-router'
import { formatFormatLabel, getBookFormats, getFormatInventory } from '../constants/books'

export default function BookCard({ book, onAddToCart, getItemQuantity }) {
  const formats = getBookFormats(book)
  const availableFormats = formats.filter((fmt) => getFormatInventory(book, fmt).available > 0)
  const hasMultipleFormats = formats.length > 1

  const defaultFormat =
    !hasMultipleFormats
      ? (formats[0] ?? '')
      : availableFormats.length === 1
        ? availableFormats[0]
        : ''

  const [selectedFormat, setSelectedFormat] = useState(defaultFormat)
  const [formatError, setFormatError] = useState(false)
  const [actionError, setActionError] = useState('')
  const [adding, setAdding] = useState(false)

  const activeFormat = hasMultipleFormats ? selectedFormat : (formats[0] ?? '')
  const isAvailable = book.availableCopies > 0

  const totalInCart = getItemQuantity ? getItemQuantity(book.id) : 0
  const selectedFormatAvailable = activeFormat
    ? getFormatInventory(book, activeFormat).available
    : book.availableCopies
  const selectedFormatInCart =
    activeFormat && getItemQuantity ? getItemQuantity(book.id, activeFormat) : totalInCart

  const canAddMore = activeFormat
    ? selectedFormatAvailable > 0 && selectedFormatInCart < selectedFormatAvailable
    : isAvailable && totalInCart < book.availableCopies

  let buttonLabel = 'Add to Cart'
  if (adding) {
    buttonLabel = 'Adding...'
  } else if (!isAvailable) {
    buttonLabel = 'Unavailable'
  } else if (activeFormat && selectedFormatAvailable <= 0) {
    buttonLabel = 'Out of Stock'
  } else if (!canAddMore) {
    buttonLabel = `Max in Cart (${selectedFormatInCart})`
  } else if (totalInCart > 0) {
    buttonLabel = `Add More (${totalInCart})`
  }

  const handleAdd = async () => {
    setActionError('')
    const chosenFormat = hasMultipleFormats ? selectedFormat : formats[0]
    if (!chosenFormat) {
      setFormatError(true)
      return
    }
    setFormatError(false)
    setAdding(true)
    try {
      await onAddToCart(book, chosenFormat, 1)
    } catch (err) {
      setActionError(err.message || 'Unable to add to cart.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="card h-100">
      <Link to={`/books/${book.id}`}>
        <img src={book.coverImage} alt={book.title} className="book-cover-card" loading="lazy" />
      </Link>
      <div className="card-body d-flex flex-column">
        <div className="d-flex flex-wrap gap-1 mb-2">
          <span className="badge badge-neutral">{book.category}</span>
          {formats.map((fmt) => (
            <span key={fmt} className="badge badge-neutral">
              {formatFormatLabel(fmt)}
            </span>
          ))}
        </div>
        <h3 className="h6 card-title mb-1">
          <Link to={`/books/${book.id}`}>{book.title}</Link>
        </h3>
        <p className="text-body-secondary small mb-2">{book.author}</p>
        <p className="text-body-secondary small line-clamp-2 mb-3">{book.description}</p>

        {hasMultipleFormats && isAvailable && (
          <div className="mb-3">
            <select
              aria-label={`Select format for ${book.title}`}
              className={`form-select form-select-sm ${formatError ? 'is-invalid' : ''}`}
              value={selectedFormat}
              disabled={adding}
              onChange={(e) => {
                setSelectedFormat(e.target.value)
                setActionError('')
                if (e.target.value) setFormatError(false)
              }}
            >
              <option value="">Select format...</option>
              {formats.map((fmt) => {
                const { available } = getFormatInventory(book, fmt)
                return (
                  <option key={fmt} value={fmt} disabled={available <= 0}>
                    {formatFormatLabel(fmt)} ({available > 0 ? `${available} avail.` : 'Out of stock'})
                  </option>
                )
              })}
            </select>
            {formatError && <div className="invalid-feedback d-block">Please select a format.</div>}
          </div>
        )}

        {actionError && <div className="text-danger small mb-2">{actionError}</div>}

        <div className="mt-auto d-flex justify-content-between align-items-center gap-2 pt-2 border-top">
          <span className={`badge ${isAvailable ? 'badge-available' : 'badge-unavailable'}`}>
            {isAvailable
              ? `${book.availableCopies} ${book.availableCopies === 1 ? 'copy' : 'copies'}`
              : 'Unavailable'}
          </span>
          {onAddToCart && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canAddMore || adding}
              onClick={handleAdd}
            >
              {buttonLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
