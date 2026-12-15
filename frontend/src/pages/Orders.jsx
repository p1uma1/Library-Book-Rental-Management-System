import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formatFormatLabel } from '../constants/books'
import { orderService } from '../services/api'

function formatDate(dateInput) {
  return new Date(dateInput).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function Orders() {
  const [reloadTick, setReloadTick] = useState(0)
  const [ordersState, setOrdersState] = useState({
    key: '',
    orders: [],
    error: '',
  })

  const requestKey = String(reloadTick)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    orderService
      .getOrders({}, { signal: controller.signal })
      .then((data) => {
        if (!active) return
        setOrdersState({
          key: requestKey,
          orders: data.orders || [],
          error: '',
        })
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return
        setOrdersState({
          key: requestKey,
          orders: [],
          error: err.message || 'Unable to load your orders.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [requestKey])

  const loading = ordersState.key !== requestKey
  const error = loading ? '' : ordersState.error
  const orders = ordersState.orders

  return (
    <section>
      <h1 className="h3 mb-4">My Orders</h1>

      {error ? (
        <div className="card p-4 text-center">
          <p className="text-danger mb-3">{error}</p>
          <div>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setReloadTick((tick) => tick + 1)}
            >
              Retry
            </button>
          </div>
        </div>
      ) : loading ? (
        <div className="card p-4 text-center text-body-secondary">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="card p-4">
          <p className="text-body-secondary mb-3">You have no rental orders yet.</p>
          <div>
            <Link to="/" className="btn btn-outline-secondary btn-sm">
              Browse Catalog
            </Link>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {orders.map((order) => (
            <div key={order.id} className="card">
              <div className="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2 py-3 small">
                <div className="d-flex flex-wrap gap-3">
                  <span>
                    <span className="text-body-secondary">Order:</span>{' '}
                    <Link to={`/orders/${order.id}`} className="fw-semibold">
                      {order.id}
                    </Link>
                  </span>
                  <span>
                    <span className="text-body-secondary">Rented:</span>{' '}
                    {formatDate(order.orderDate)}
                  </span>
                  <span>
                    <span className="text-body-secondary">Due:</span>{' '}
                    <strong>{formatDate(order.dueDate)}</strong>
                  </span>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <span className="fw-semibold">Total: ${Number(order.totalFee).toFixed(2)}</span>
                  <Link to={`/orders/${order.id}`} className="btn btn-outline-secondary btn-sm">
                    Details
                  </Link>
                </div>
              </div>

              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Book</th>
                      <th>Format</th>
                      <th>Qty</th>
                      <th className="text-end pe-3">Fee</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={`${order.id}-${item.bookId}-${item.format}`}>
                        <td className="ps-3">
                          <Link to={`/books/${item.bookId}`} className="fw-medium">
                            {item.title}
                          </Link>
                          <div className="text-body-secondary small">{item.author}</div>
                        </td>
                        <td>
                          <span className="badge badge-neutral">
                            {formatFormatLabel(item.format)}
                          </span>
                        </td>
                        <td>{item.quantity}</td>
                        <td className="text-end pe-3">
                          ${(item.quantity * item.feePerCopy).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
