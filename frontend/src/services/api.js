const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
  /\/$/,
  '',
)
const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '')

export const AUTH_TOKEN_KEY = 'library_auth_token'
export const AUTH_USER_KEY = 'library_auth_user'

export function resolveCoverUrl(coverUrl) {
  if (!coverUrl) return ''
  if (/^https?:\/\//i.test(coverUrl)) return coverUrl
  if (coverUrl.startsWith('/')) return `${API_ORIGIN}${coverUrl}`
  return `${API_ORIGIN}/${coverUrl}`
}

function mapBook(book) {
  if (!book) return null
  return {
    ...book,
    id: book.id || book._id,
    coverImage: resolveCoverUrl(book.coverUrl || book.coverImage),
  }
}

function mapCart(cart) {
  if (!cart) {
    return {
      items: [],
      totalItems: 0,
      totalFee: 0,
      adjustments: [],
    }
  }

  return {
    ...cart,
    items: Array.isArray(cart.items)
      ? cart.items.map((item) => ({
          ...item,
          id: item.id || item._id,
          bookId: item.bookId,
          cartKey: `${item.bookId}:${item.format}`,
          coverImage: resolveCoverUrl(item.coverUrl || item.coverImage),
        }))
      : [],
    adjustments: Array.isArray(cart.adjustments) ? cart.adjustments : [],
  }
}

function mapOrder(order) {
  if (!order) return null
  return {
    ...order,
    id: order.id || order._id,
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({
          ...item,
          coverImage: resolveCoverUrl(item.coverUrl || item.coverImage),
        }))
      : [],
  }
}

async function request(endpoint, options = {}) {
  const token = localStorage.getItem(AUTH_TOKEN_KEY)
  const { headers: customHeaders, ...restOptions } = options

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...restOptions,
    headers: {
      ...(restOptions.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...customHeaders,
    },
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null)
    const error = new Error(errorBody?.message || `API error: ${response.status}`)
    error.status = response.status
    error.details = errorBody?.details

    if (response.status === 401 && token && !endpoint.startsWith('/auth/')) {
      window.dispatchEvent(new CustomEvent('library:unauthorized'))
    }

    throw error
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export const api = {
  get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options) =>
    request(endpoint, { ...options, method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body, options) =>
    request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(body) }),
  patch: (endpoint, body, options) =>
    request(endpoint, { ...options, method: 'PATCH', body: JSON.stringify(body) }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),
}

export const authService = {
  async login({ email, password }) {
    return api.post('/auth/login', { email, password })
  },

  async register({ name, email, password }) {
    return api.post('/auth/register', { name, email, password })
  },
}

export const bookService = {
  async getBooks(
    { search = '', category = '', format = '', availability = 'all', page = 1, limit = 12 } = {},
    options = {},
  ) {
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (category) params.set('category', category)
    if (format) params.set('format', format)
    if (availability && availability.toLowerCase() !== 'all') {
      params.set('availability', availability.toLowerCase())
    }
    params.set('page', String(page))
    params.set('limit', String(limit))

    const data = await api.get(`/books?${params.toString()}`, options)
    return {
      ...data,
      books: Array.isArray(data.books) ? data.books.map(mapBook) : [],
    }
  },

  async getBookById(id, options = {}) {
    const data = await api.get(`/books/${encodeURIComponent(id)}`, options)
    return mapBook(data)
  },
}

export const cartService = {
  async getCart(options = {}) {
    const data = await api.get('/cart', options)
    return mapCart(data)
  },

  async addItem({ bookId, format, quantity = 1 }) {
    const data = await api.post('/cart/items', { bookId, format, quantity })
    return mapCart(data)
  },

  async updateItem(itemId, { quantity }) {
    const data = await api.patch(`/cart/items/${encodeURIComponent(itemId)}`, { quantity })
    return mapCart(data)
  },

  async removeItem(itemId) {
    const data = await api.delete(`/cart/items/${encodeURIComponent(itemId)}`)
    return mapCart(data)
  },

  async mergeCart(items) {
    const data = await api.post('/cart/merge', { items })
    return mapCart(data)
  },
}

export const orderService = {
  async checkout() {
    const data = await api.post('/orders/checkout', {})
    return {
      order: mapOrder(data.order),
      emailSent: Boolean(data.emailSent),
    }
  },

  async getOrders({ page, limit } = {}, options = {}) {
    const params = new URLSearchParams()
    if (page !== undefined) params.set('page', String(page))
    if (limit !== undefined) params.set('limit', String(limit))
    const query = params.toString()

    const data = await api.get(`/orders${query ? `?${query}` : ''}`, options)
    return {
      ...data,
      orders: Array.isArray(data.orders) ? data.orders.map(mapOrder) : [],
    }
  },

  async getOrderById(id, options = {}) {
    const data = await api.get(`/orders/${encodeURIComponent(id)}`, options)
    return mapOrder(data)
  },
}

export default api
