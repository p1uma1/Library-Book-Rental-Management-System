import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { formatFormatLabel } from '../constants/books'
import { orderService } from '../services/api'

function formatDate(dateInput) {
  return new Date(dateInput).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function OrderDetails() {
  const { id } = useParams()
  const [fetchState, setFetchState] = useState({
    key: '',
    order: null,
    error: '',
  })

  const requestKey = String(id)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    orderService
      .getOrderById(id, { signal: controller.signal })
      .then((data) => {
        if (!active) return
        setFetchState({ key: requestKey, order: data, error: '' })
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return
        setFetchState({
          key: requestKey,
          order: null,
          error: err.status === 404 ? 'Order not found.' : err.message || 'Unable to load order.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [id, requestKey])

  const loading = fetchState.key !== requestKey
  const order = loading ? null : fetchState.order
  const error = loading ? '' : fetchState.error

  if (loading) {
    return (
      <div className="card p-4 text-center text-body-secondary">Loading order details...</div>
    )
  }

  if (error || !order) {
    return (
      <div className="card p-4">
        <p className="mb-3 text-body-secondary">{error || 'Order not found.'}</p>
        <div>
          <Link to="/orders" className="btn btn-outline-secondary btn-sm">
            Back to Orders
          </Link>
        </div>
      </div>
    )
  }

  return (
    <section>
      <div className="mb-3">
        <Link to="/orders" className="text-body-secondary small">
          &larr; Back to Orders
        </Link>
      </div>

      <div className="card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 pb-3 mb-3 border-bottom">
          <div>
            <h1 className="h4 mb-1">Order Details</h1>
            <div className="text-body-secondary small text-break">Order ID: {order.id}</div>
          </div>
          <span className="fs-5 fw-semibold">${Number(order.totalFee).toFixed(2)}</span>
        </div>

        <div className="row g-3 pb-3 mb-4 border-bottom small">
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Borrower</div>
            <div className="fw-semibold">{order.userName}</div>
          </div>
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Email</div>
            <div className="fw-semibold text-break">{order.userEmail}</div>
          </div>
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Rental Date</div>
            <div className="fw-semibold">{formatDate(order.orderDate)}</div>
          </div>
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Due Date</div>
            <div className="fw-semibold">{formatDate(order.dueDate)}</div>
          </div>
        </div>

        <h2 className="h6 mb-3">Rented Books ({order.totalCopies})</h2>
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Book</th>
                <th>Category</th>
                <th>Format</th>
                <th>Qty</th>
                <th className="text-end">Fee</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={`${item.bookId}-${item.format}`}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      {item.coverImage && (
                        <img
                          src={item.coverImage}
                          alt={item.title}
                          width={32}
                          height={46}
                          className="rounded border object-fit-cover"
                        />
                      )}
                      <div>
                        <Link to={`/books/${item.bookId}`} className="fw-medium">
                          {item.title}
                        </Link>
                        <div className="text-body-secondary small">{item.author}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-neutral">{item.category}</span>
                  </td>
                  <td>
                    <span className="badge badge-neutral">{formatFormatLabel(item.format)}</span>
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
      </div>
    </section>
  )
}
