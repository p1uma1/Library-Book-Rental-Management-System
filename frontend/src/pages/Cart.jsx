import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { RENTAL_FEE_PER_BOOK, formatFormatLabel } from '../constants/books'

function describeAdjustment(adj) {
  const title = adj.title || 'Selected book'
  const format = formatFormatLabel(adj.format)
  switch (adj.reason) {
    case 'capped_to_available_stock':
      return `"${title}" (${format}) adjusted from ${adj.requestedQuantity} to ${adj.appliedQuantity} based on available stock.`
    case 'out_of_stock':
      return `"${title}" (${format}) was removed because it is currently out of stock.`
    case 'format_not_offered':
      return `"${title}" (${format}) was removed because this format is no longer offered.`
    default:
      return `"${title}" (${format}) was removed because it is no longer available.`
  }
}

export default function Cart() {
  const { isAuthenticated } = useAuth()
  const {
    items,
    totalItems,
    totalFee,
    loading,
    mutating,
    error,
    clearError,
    mergeAdjustments,
    dismissMergeAdjustments,
    updateQuantity,
    removeFromCart,
  } = useCart()

  const hasOutOfStockItems = items.some((item) => item.inStock === false)

  return (
    <section>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
        <h1 className="h3 mb-0">Rental Cart</h1>
        <span className="text-body-secondary small">
          Flat rental fee: ${RENTAL_FEE_PER_BOOK.toFixed(2)} per copy
        </span>
      </div>

      {mergeAdjustments.length > 0 && (
        <div
          className="alert alert-neutral d-flex justify-content-between align-items-start gap-3 small mb-3"
          role="status"
        >
          <div>
            <div className="fw-semibold mb-1">Cart updated after sign-in</div>
            <ul className="mb-0 ps-3">
              {mergeAdjustments.map((adj, index) => (
                <li key={`${adj.bookId}-${adj.format}-${index}`}>{describeAdjustment(adj)}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            className="btn-close btn-sm"
            aria-label="Dismiss notice"
            onClick={dismissMergeAdjustments}
          />
        </div>
      )}

      {error && (
        <div
          className="alert alert-error d-flex justify-content-between align-items-center gap-3 py-2 px-3 small mb-3"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn-close btn-sm"
            aria-label="Dismiss error"
            onClick={clearError}
          />
        </div>
      )}

      {loading ? (
        <div className="card p-4 text-center text-body-secondary">Loading your cart...</div>
      ) : items.length === 0 ? (
        <div className="card p-4">
          <p className="text-body-secondary mb-3">Your cart is empty.</p>
          <div>
            <Link to="/" className="btn btn-outline-secondary btn-sm">
              Browse Catalog
            </Link>
          </div>
        </div>
      ) : (
        <div className="card">
          <ul className="list-group list-group-flush">
            {items.map((item) => {
              const atMaxCopies = item.quantity >= (item.availableCopies ?? 0)
              const lineFee = (item.quantity * RENTAL_FEE_PER_BOOK).toFixed(2)

              return (
                <li
                  key={item.cartKey}
                  className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-3 py-3"
                >
                  <div className="d-flex align-items-center gap-3">
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      width={42}
                      height={60}
                      className="rounded border object-fit-cover"
                    />
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <Link to={`/books/${item.bookId}`} className="fw-medium">
                          {item.title}
                        </Link>
                        <span className="badge badge-neutral">
                          {formatFormatLabel(item.format)}
                        </span>
                      </div>
                      <div className="text-body-secondary small">
                        {item.author} &middot; {item.category}
                      </div>
                      <div className="text-body-secondary small">
                        ${lineFee} ({item.availableCopies} available)
                        {item.inStock === false && (
                          <span className="text-danger ms-2">Exceeds current stock</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="btn-group btn-group-sm"
                      role="group"
                      aria-label={`Quantity for ${item.title} (${formatFormatLabel(item.format)})`}
                    >
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={mutating}
                        onClick={() =>
                          updateQuantity(item.bookId, item.format, item.quantity - 1, item.id).catch(
                            () => {},
                          )
                        }
                      >
                        &minus;
                      </button>
                      <span className="btn btn-outline-secondary disabled text-body">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={mutating || atMaxCopies}
                        onClick={() =>
                          updateQuantity(item.bookId, item.format, item.quantity + 1, item.id).catch(
                            () => {},
                          )
                        }
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      disabled={mutating}
                      onClick={() =>
                        removeFromCart(item.bookId, item.format, item.id).catch(() => {})
                      }
                    >
                      Remove
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="card-footer bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-3 py-3">
            <div>
              <div className="fw-semibold">Total Fee: ${totalFee.toFixed(2)}</div>
              <div className="text-body-secondary small">
                {totalItems} {totalItems === 1 ? 'copy' : 'copies'} selected
                {!isAuthenticated ? ' · Sign in required at checkout' : ''}
              </div>
            </div>
            <Link
              to="/checkout"
              className={`btn btn-primary btn-sm ${hasOutOfStockItems ? 'disabled' : ''}`}
              aria-disabled={hasOutOfStockItems}
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
