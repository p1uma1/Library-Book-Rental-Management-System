import { useState } from 'react'
import { Link } from 'react-router'
import { getBookFormats } from '../data/mockBooks'

export default function BookCard({ book, onAddToCart, cartQuantity = 0 }) {
  const formats = getBookFormats(book)
  const hasMultipleFormats = formats.length > 1
  const [selectedFormat, setSelectedFormat] = useState(hasMultipleFormats ? '' : (formats[0] ?? ''))
  const [formatError, setFormatError] = useState(false)

  const isAvailable = book.availableCopies > 0
  const canAddMore = isAvailable && cartQuantity < book.availableCopies

  let buttonLabel = 'Add to Cart'
  if (!isAvailable) {
    buttonLabel = 'Unavailable'
  } else if (!canAddMore) {
    buttonLabel = `Max in Cart (${cartQuantity})`
  } else if (cartQuantity > 0) {
    buttonLabel = `Add More (${cartQuantity})`
  }

  const handleAdd = () => {
    const chosenFormat = hasMultipleFormats ? selectedFormat : formats[0]
    if (!chosenFormat) {
      setFormatError(true)
      return
    }
    setFormatError(false)
    onAddToCart(book, chosenFormat, 1)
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
              {fmt}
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
              disabled={!canAddMore}
              onChange={(e) => {
                setSelectedFormat(e.target.value)
                if (e.target.value) setFormatError(false)
              }}
            >
              <option value="">Select format...</option>
              {formats.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
            {formatError && <div className="invalid-feedback d-block">Please select a format.</div>}
          </div>
        )}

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
              disabled={!canAddMore}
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
