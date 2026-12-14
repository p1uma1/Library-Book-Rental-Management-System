import { Link } from 'react-router'
import { useCart } from '../context/CartContext'

export default function Cart() {
  const { items, removeFromCart } = useCart()

  return (
    <section>
      <h1 className="h3 mb-4">Cart</h1>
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
            {items.map((item) => (
              <li
                key={item.id}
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
                      <span className="fw-medium">{item.title}</span>
                      <span className="badge badge-neutral">{item.format}</span>
                    </div>
                    <div className="text-body-secondary small">
                      {item.author} &middot; {item.category}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => removeFromCart(item.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="card-footer bg-transparent d-flex justify-content-between align-items-center py-3">
            <span className="fw-semibold">
              {items.length} {items.length === 1 ? 'book' : 'books'} selected
            </span>
            <Link to="/checkout" className="btn btn-primary btn-sm">
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
