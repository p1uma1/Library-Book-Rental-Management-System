import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { orderService } from '../services/api'

function formatDate(dateInput) {
  return new Date(dateInput).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function Orders() {
  const { user } = useAuth()
  const orders = orderService.getOrders(user?.id)

  return (
    <section>
      <h1 className="h3 mb-4">My Orders</h1>

      {orders.length === 0 ? (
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
                    <strong>{order.id}</strong>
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
                <span className="fw-semibold">Total: ${order.totalFee.toFixed(2)}</span>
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
                          <span className="badge badge-neutral">{item.format}</span>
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
