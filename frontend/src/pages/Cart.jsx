import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { RENTAL_FEE_PER_BOOK } from '../data/mockBooks'

export default function Cart() {
  const { isAuthenticated } = useAuth()
  const { items, totalItems, totalFee, updateQuantity, removeFromCart, getItemQuantity } = useCart()

  return (
    <section>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
        <h1 className="h3 mb-0">Rental Cart</h1>
        <span className="text-body-secondary small">
          Flat rental fee: ${RENTAL_FEE_PER_BOOK.toFixed(2)} per copy
        </span>
      </div>

      {items.length === 0 ? (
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
              const totalForBook = getItemQuantity(item.id)
              const atMaxCopies = totalForBook >= item.availableCopies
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
                        <Link to={`/books/${item.id}`} className="fw-medium">
                          {item.title}
                        </Link>
                        <span className="badge badge-neutral">{item.format}</span>
                      </div>
                      <div className="text-body-secondary small">
                        {item.author} &middot; {item.category}
                      </div>
                      <div className="text-body-secondary small">
                        ${lineFee} ({item.availableCopies} available)
                      </div>
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="btn-group btn-group-sm"
                      role="group"
                      aria-label={`Quantity for ${item.title} (${item.format})`}
                    >
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => updateQuantity(item.id, item.format, item.quantity - 1)}
                      >
                        &minus;
                      </button>
                      <span className="btn btn-outline-secondary disabled text-body">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={atMaxCopies}
                        onClick={() => updateQuantity(item.id, item.format, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => removeFromCart(item.id, item.format)}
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
            <Link to="/checkout" className="btn btn-primary btn-sm">
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
