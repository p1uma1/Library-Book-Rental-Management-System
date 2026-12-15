import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { RENTAL_DURATION_DAYS, RENTAL_FEE_PER_BOOK, formatFormatLabel } from '../constants/books'
import { orderService } from '../services/api'

function formatDate(dateInput) {
  return new Date(dateInput).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function Checkout() {
  const { user } = useAuth()
  const { items, totalItems, totalFee, loading, clearCart, refreshCart } = useCart()
  const [confirmedOrder, setConfirmedOrder] = useState(null)
  const [emailSent, setEmailSent] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [{ today, previewDueDate }] = useState(() => {
    const now = new Date()
    const due = new Date(now)
    due.setDate(due.getDate() + RENTAL_DURATION_DAYS)
    return { today: now, previewDueDate: due }
  })

  const handleConfirmCheckout = async () => {
    setError('')
    setSubmitting(true)
    try {
      const { order, emailSent: sent } = await orderService.checkout()
      clearCart()
      setConfirmedOrder(order)
      setEmailSent(sent)
    } catch (err) {
      setError(err.message || 'Unable to complete checkout.')
      // Refresh cart so latest availability is shown if stock changed
      if (err.status === 409) {
        refreshCart()
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (confirmedOrder) {
    return (
      <section>
        <div className="alert alert-confirmed mb-4" role="status">
          <div className="fw-semibold mb-1">Rental Confirmed &middot; {confirmedOrder.id}</div>
          <div className="small">
            {emailSent ? (
              <>
                A confirmation email has been sent to <strong>{confirmedOrder.userEmail}</strong>.
              </>
            ) : (
              <>
                Your rental is confirmed. The confirmation email to{' '}
                <strong>{confirmedOrder.userEmail}</strong> is queued and will be retried
                automatically.
              </>
            )}
          </div>
        </div>

        <div className="card p-4">
          <div className="row g-3 pb-3 mb-3 border-bottom small">
            <div className="col-6 col-md-3">
              <div className="text-body-secondary">Order ID</div>
              <div className="fw-semibold text-break">{confirmedOrder.id}</div>
            </div>
            <div className="col-6 col-md-3">
              <div className="text-body-secondary">Rental Date</div>
              <div className="fw-semibold">{formatDate(confirmedOrder.orderDate)}</div>
            </div>
            <div className="col-6 col-md-3">
              <div className="text-body-secondary">Due Date</div>
              <div className="fw-semibold">{formatDate(confirmedOrder.dueDate)}</div>
            </div>
            <div className="col-6 col-md-3">
              <div className="text-body-secondary">Total Rental Fee</div>
              <div className="fw-semibold">${Number(confirmedOrder.totalFee).toFixed(2)}</div>
            </div>
          </div>

          <h2 className="h6 mb-3">Rented Books</h2>
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-3">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Format</th>
                  <th>Qty</th>
                  <th className="text-end">Fee</th>
                </tr>
              </thead>
              <tbody>
                {confirmedOrder.items.map((item) => (
                  <tr key={`${item.bookId}-${item.format}`}>
                    <td>
                      <div className="fw-medium">{item.title}</div>
                      <div className="text-body-secondary small">{item.author}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">
                        {formatFormatLabel(item.format)}
                      </span>
                    </td>
                    <td>{item.quantity}</td>
                    <td className="text-end">
                      ${(item.quantity * item.feePerCopy).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Link to={`/orders/${confirmedOrder.id}`} className="btn btn-primary btn-sm">
              View Order Details
            </Link>
            <Link to="/orders" className="btn btn-outline-secondary btn-sm">
              All Orders
            </Link>
            <Link to="/" className="btn btn-outline-secondary btn-sm">
              Back to Catalog
            </Link>
          </div>
        </div>
      </section>
    )
  }

  if (loading) {
    return (
      <section>
        <h1 className="h3 mb-4">Checkout</h1>
        <div className="card p-4 text-center text-body-secondary">Loading cart summary...</div>
      </section>
    )
  }

  if (items.length === 0) {
    return (
      <section>
        <h1 className="h3 mb-4">Checkout</h1>
        <div className="card p-4">
          <p className="text-body-secondary mb-3">Your cart is empty.</p>
          <div>
            <Link to="/" className="btn btn-outline-secondary btn-sm">
              Browse Catalog
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section>
      <h1 className="h3 mb-4">Checkout</h1>

      {error && (
        <div className="alert alert-error py-2 px-3 small mb-4" role="alert">
          {error}
        </div>
      )}

      <div className="row g-4">
        <div className="col-12 col-lg-8">
          <div className="card">
            <div className="card-header bg-transparent fw-semibold py-3">Rental Summary</div>
            <ul className="list-group list-group-flush">
              {items.map((item) => (
                <li
                  key={item.cartKey}
                  className="list-group-item d-flex justify-content-between align-items-center gap-3 py-3"
                >
                  <div>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="fw-medium">{item.title}</span>
                      <span className="badge badge-neutral">
                        {formatFormatLabel(item.format)}
                      </span>
                    </div>
                    <div className="text-body-secondary small">
                      {item.author} &middot; Qty: {item.quantity}
                    </div>
                  </div>
                  <span className="fw-medium">
                    ${(item.quantity * RENTAL_FEE_PER_BOOK).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="card p-4">
            <h2 className="h6 mb-3">Rental Details</h2>
            <dl className="row small mb-3">
              <dt className="col-5 text-body-secondary fw-normal">Borrower</dt>
              <dd className="col-7 text-end">{user?.name}</dd>
              <dt className="col-5 text-body-secondary fw-normal">Email</dt>
              <dd className="col-7 text-end text-break">{user?.email}</dd>
              <dt className="col-5 text-body-secondary fw-normal">Rental Date</dt>
              <dd className="col-7 text-end">{formatDate(today)}</dd>
              <dt className="col-5 text-body-secondary fw-normal">Due Date</dt>
              <dd className="col-7 text-end">{formatDate(previewDueDate)}</dd>
              <dt className="col-5 text-body-secondary fw-normal">Total Copies</dt>
              <dd className="col-7 text-end">{totalItems}</dd>
            </dl>
            <div className="d-flex justify-content-between align-items-center pt-3 mb-3 border-top">
              <span className="fw-semibold">Total Rental Fee</span>
              <span className="fs-5 fw-semibold">${totalFee.toFixed(2)}</span>
            </div>
            <p className="text-body-secondary small mb-3">
              Simulated checkout &mdash; no real payment is processed ($
              {RENTAL_FEE_PER_BOOK.toFixed(2)} flat fee per copy, {RENTAL_DURATION_DAYS}-day
              rental).
            </p>
            <button
              type="button"
              className="btn btn-primary w-100"
              disabled={submitting}
              onClick={handleConfirmCheckout}
            >
              {submitting ? 'Confirming...' : 'Confirm Rental'}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
