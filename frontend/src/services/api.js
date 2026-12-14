import mockBooks, {
  RENTAL_DURATION_DAYS,
  RENTAL_FEE_PER_BOOK,
  getBookFormats,
} from '../data/mockBooks'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export const AUTH_TOKEN_KEY = 'library_auth_token'
export const AUTH_USER_KEY = 'library_auth_user'
const MOCK_USERS_KEY = 'library_mock_users'
const MOCK_STOCK_KEY = 'library_mock_stock_overrides'
const ORDERS_KEY_PREFIX = 'library_orders_user_'

const DEFAULT_DEMO_USER = {
  id: 'user-demo-1',
  name: 'Demo Reader',
  email: 'demo@library.com',
  password: 'password123',
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

async function request(endpoint, options = {}) {
  const token = localStorage.getItem(AUTH_TOKEN_KEY)
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null)
    throw new Error(errorBody?.message || `API error: ${response.status}`)
  }

  return response.json()
}

export const api = {
  get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options) =>
    request(endpoint, { ...options, method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body, options) =>
    request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(body) }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),
}

function getMockUsers() {
  const users = readStorage(MOCK_USERS_KEY, null)
  if (Array.isArray(users) && users.length > 0) {
    return users
  }
  const seeded = [DEFAULT_DEMO_USER]
  writeStorage(MOCK_USERS_KEY, seeded)
  return seeded
}

function getBooksWithStock() {
  const stockOverrides = readStorage(MOCK_STOCK_KEY, {})
  return mockBooks.map((book) => ({
    ...book,
    availableCopies:
      typeof stockOverrides[book.id] === 'number'
        ? stockOverrides[book.id]
        : book.availableCopies,
  }))
}

export const authService = {
  async login({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase()
    const users = getMockUsers()
    const match = users.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.password === password,
    )

    if (!match) {
      throw new Error('Invalid email or password.')
    }

    const user = { id: match.id, name: match.name, email: match.email }
    const token = `mock-jwt-${match.id}-${Date.now()}`
    return { user, token }
  },

  async register({ name, email, password }) {
    const trimmedName = name.trim()
    const normalizedEmail = email.trim().toLowerCase()

    if (!trimmedName) {
      throw new Error('Name is required.')
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.')
    }

    const users = getMockUsers()
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('An account with this email already exists.')
    }

    const newUser = {
      id: `user-${Date.now()}`,
      name: trimmedName,
      email: normalizedEmail,
      password,
    }
    writeStorage(MOCK_USERS_KEY, [...users, newUser])

    const user = { id: newUser.id, name: newUser.name, email: newUser.email }
    const token = `mock-jwt-${newUser.id}-${Date.now()}`
    return { user, token }
  },
}

export const bookService = {
  getBooks({
    search = '',
    category = '',
    format = '',
    availability = 'All',
    page = 1,
    limit = 10,
  } = {}) {
    const allBooks = getBooksWithStock()
    const query = search.trim().toLowerCase()

    const filtered = allBooks.filter((book) => {
      const matchesSearch =
        !query ||
        book.title.toLowerCase().includes(query) ||
        book.author.toLowerCase().includes(query) ||
        book.description.toLowerCase().includes(query)
      const matchesCategory = !category || book.category === category
      const matchesFormat = !format || getBookFormats(book).includes(format)
      const matchesAvailability = availability !== 'Available' || book.availableCopies > 0
      return matchesSearch && matchesCategory && matchesFormat && matchesAvailability
    })

    const safeLimit = Math.max(1, Number(limit) || 10)
    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / safeLimit))
    const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages)
    const startIndex = (safePage - 1) * safeLimit
    const books = filtered.slice(startIndex, startIndex + safeLimit)

    return {
      books,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
    }
  },

  getBookById(id) {
    return getBooksWithStock().find((book) => String(book.id) === String(id)) || null
  },
}

export const orderService = {
  getOrders(userId) {
    if (!userId) return []
    return readStorage(`${ORDERS_KEY_PREFIX}${userId}`, [])
  },

  async createOrder({ user, items }) {
    if (!user?.id) {
      throw new Error('You must be logged in to complete checkout.')
    }
    if (!items || items.length === 0) {
      throw new Error('Your cart is empty.')
    }

    const currentBooks = getBooksWithStock()
    const stockOverrides = readStorage(MOCK_STOCK_KEY, {})

    // Validate available copies per book across formats
    const qtyByBookId = {}
    for (const item of items) {
      qtyByBookId[item.id] = (qtyByBookId[item.id] || 0) + item.quantity
    }

    for (const [bookId, requestedQty] of Object.entries(qtyByBookId)) {
      const book = currentBooks.find((b) => String(b.id) === String(bookId))
      if (!book || book.availableCopies < requestedQty) {
        throw new Error(
          `Not enough copies available for "${book?.title || 'selected book'}".`,
        )
      }
      stockOverrides[book.id] = book.availableCopies - requestedQty
    }

    writeStorage(MOCK_STOCK_KEY, stockOverrides)

    const orderDate = new Date()
    const dueDate = new Date(orderDate)
    dueDate.setDate(dueDate.getDate() + RENTAL_DURATION_DAYS)

    const totalCopies = items.reduce((sum, item) => sum + item.quantity, 0)
    const totalFee = Number((totalCopies * RENTAL_FEE_PER_BOOK).toFixed(2))

    const order = {
      id: `ORD-${Date.now().toString().slice(-6)}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      items: items.map((item) => ({
        bookId: item.id,
        title: item.title,
        author: item.author,
        coverImage: item.coverImage,
        category: item.category,
        format: item.format,
        quantity: item.quantity,
        feePerCopy: RENTAL_FEE_PER_BOOK,
      })),
      totalCopies,
      totalFee,
      orderDate: orderDate.toISOString(),
      dueDate: dueDate.toISOString(),
    }

    const existingOrders = readStorage(`${ORDERS_KEY_PREFIX}${user.id}`, [])
    writeStorage(`${ORDERS_KEY_PREFIX}${user.id}`, [order, ...existingOrders])

    return order
  },
}

export default api
