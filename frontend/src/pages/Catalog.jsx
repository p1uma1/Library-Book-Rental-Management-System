import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import BookCard from '../components/BookCard'
import BookFilters from '../components/BookFilters'
import Pagination from '../components/Pagination'
import { useCart } from '../context/CartContext'
import { BOOK_AVAILABILITIES, BOOK_CATEGORIES, BOOK_FORMATS } from '../constants/books'
import { bookService } from '../services/api'

const DEFAULT_LIMIT = 10
const SEARCH_DEBOUNCE_MS = 300

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availability, setAvailability] = useState('all')
  const [format, setFormat] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  const [catalogState, setCatalogState] = useState({
    key: '',
    books: [],
    total: 0,
    page: 1,
    totalPages: 0,
    error: '',
  })

  const { addToCart, getItemQuantity } = useCart()

  const currentPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const limit = Math.max(1, Number(searchParams.get('limit')) || DEFAULT_LIMIT)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, SEARCH_DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [search])

  const requestKey = `${debouncedSearch}|${category}|${format}|${availability}|${currentPage}|${limit}|${reloadTick}`

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    bookService
      .getBooks(
        {
          search: debouncedSearch,
          category,
          format,
          availability,
          page: currentPage,
          limit,
        },
        { signal: controller.signal },
      )
      .then((data) => {
        if (!active) return
        setCatalogState({
          key: requestKey,
          books: data.books,
          total: data.total,
          page: data.page,
          totalPages: data.totalPages,
          error: '',
        })
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return
        setCatalogState((prev) => ({
          ...prev,
          key: requestKey,
          error: err.message || 'Unable to load books from the server.',
        }))
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [debouncedSearch, category, format, availability, currentPage, limit, reloadTick, requestKey])

  const goToPage = (nextPage) => {
    setSearchParams({ page: String(nextPage), limit: String(limit) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const resetPage = () => {
    if (currentPage !== 1) {
      setSearchParams({ page: '1', limit: String(limit) })
    }
  }

  const loading = catalogState.key !== requestKey
  const error = loading ? '' : catalogState.error
  const { books, total, page, totalPages } = catalogState
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1
  const endItem = Math.min(page * limit, total)

  return (
    <section>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1">Book Catalog</h1>
          <p className="text-body-secondary mb-0">Browse available titles for rental.</p>
        </div>
        <span className="text-body-secondary small">
          {loading
            ? 'Loading catalog...'
            : total === 0
              ? '0 books'
              : `Showing ${startItem}\u2013${endItem} of ${total} books`}
        </span>
      </div>

      <BookFilters
        search={search}
        onSearchChange={(val) => {
          setSearch(val)
          resetPage()
        }}
        category={category}
        onCategoryChange={(val) => {
          setCategory(val)
          resetPage()
        }}
        categories={BOOK_CATEGORIES}
        format={format}
        onFormatChange={(val) => {
          setFormat(val)
          resetPage()
        }}
        formats={BOOK_FORMATS}
        availability={availability}
        onAvailabilityChange={(val) => {
          setAvailability(val)
          resetPage()
        }}
        availabilities={BOOK_AVAILABILITIES}
      />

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
        <div className="card p-4 text-center text-body-secondary">Loading books...</div>
      ) : books.length === 0 ? (
        <div className="card p-4 text-center text-body-secondary">No books match your search.</div>
      ) : (
        <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3">
          {books.map((book) => (
            <div className="col" key={book.id}>
              <BookCard
                book={book}
                onAddToCart={addToCart}
                getItemQuantity={getItemQuantity}
              />
            </div>
          ))}
        </div>
      )}

      {!loading && !error && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={goToPage} />
      )}
    </section>
  )
}
