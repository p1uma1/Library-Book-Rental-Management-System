import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useCart } from '../context/CartContext'
import { RENTAL_DURATION_DAYS, RENTAL_FEE_PER_BOOK, getBookFormats } from '../data/mockBooks'
import { bookService } from '../services/api'

export default function BookDetails() {
  const { id } = useParams()
  const { addToCart, getItemQuantity } = useCart()
  const book = bookService.getBookById(id)
  const formats = getBookFormats(book)
  const hasMultipleFormats = formats.length > 1

  const [selectedFormat, setSelectedFormat] = useState(hasMultipleFormats ? '' : (formats[0] ?? ''))
  const [formatError, setFormatError] = useState(false)
  const [quantity, setQuantity] = useState(1)

  if (!book) {
    return (
      <div className="card p-4">
        <p className="mb-3 text-body-secondary">Book not found.</p>
        <div>
          <Link to="/" className="btn btn-outline-secondary btn-sm">
            Back to Catalog
          </Link>
        </div>
      </div>
    )
  }

  const isAvailable = book.availableCopies > 0
  const inCartTotal = getItemQuantity(book.id)
  const remainingCopies = Math.max(book.availableCopies - inCartTotal, 0)
  const selectedQty = Math.min(quantity, Math.max(remainingCopies, 1))
  const activeFormat = formats.includes(selectedFormat)
    ? selectedFormat
    : hasMultipleFormats
      ? ''
      : (formats[0] ?? '')

  const handleAdd = () => {
    if (remainingCopies <= 0) return
    const chosenFormat = hasMultipleFormats ? activeFormat : formats[0]
    if (!chosenFormat) {
      setFormatError(true)
      return
    }
    setFormatError(false)
    addToCart(book, chosenFormat, selectedQty)
    setQuantity(1)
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
                <span className="badge badge-neutral">{formats[0]}</span>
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
                    const isSelected = activeFormat === fmt
                    return (
                      <button
                        key={fmt}
                        type="button"
                        className={`btn btn-sm ${
                          isSelected ? 'btn-primary' : 'btn-outline-secondary'
                        }`}
                        disabled={remainingCopies <= 0}
                        onClick={() => {
                          setSelectedFormat(fmt)
                          setFormatError(false)
                        }}
                      >
                        {fmt}
                      </button>
                    )
                  })}
                </div>
                {formatError && (
                  <div className="text-danger small mt-2">
                    Please select a format before adding to cart.
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-top d-flex flex-wrap align-items-center gap-3">
              {remainingCopies > 0 && (
                <div className="btn-group btn-group-sm" role="group" aria-label="Select quantity">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={selectedQty <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    &minus;
                  </button>
                  <span className="btn btn-outline-secondary disabled text-body">
                    {selectedQty}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={selectedQty >= remainingCopies}
                    onClick={() => setQuantity((q) => Math.min(remainingCopies, q + 1))}
                  >
                    +
                  </button>
                </div>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={remainingCopies <= 0}
                onClick={handleAdd}
              >
                {!isAvailable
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
