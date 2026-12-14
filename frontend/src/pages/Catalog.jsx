import { useState } from 'react'
import { useSearchParams } from 'react-router'
import BookCard from '../components/BookCard'
import BookFilters from '../components/BookFilters'
import Pagination from '../components/Pagination'
import { useCart } from '../context/CartContext'
import { BOOK_AVAILABILITIES, BOOK_CATEGORIES, BOOK_FORMATS } from '../data/mockBooks'
import { bookService } from '../services/api'

const DEFAULT_LIMIT = 10

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availability, setAvailability] = useState('All')
  const [format, setFormat] = useState('')
  const { addToCart, getItemQuantity } = useCart()

  const currentPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const limit = Math.max(1, Number(searchParams.get('limit')) || DEFAULT_LIMIT)

  const { books, total, page, totalPages } = bookService.getBooks({
    search,
    category,
    format,
    availability,
    page: currentPage,
    limit,
  })

  const goToPage = (nextPage) => {
    setSearchParams({ page: String(nextPage), limit: String(limit) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const resetPage = () => {
    if (currentPage !== 1) {
      setSearchParams({ page: '1', limit: String(limit) })
    }
  }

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
          {total === 0 ? '0 books' : `Showing ${startItem}\u2013${endItem} of ${total} books`}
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

      {books.length === 0 ? (
        <div className="card p-4 text-center text-body-secondary">No books match your search.</div>
      ) : (
        <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3">
          {books.map((book) => (
            <div className="col" key={book.id}>
              <BookCard
                book={book}
                onAddToCart={addToCart}
                cartQuantity={getItemQuantity(book.id)}
              />
            </div>
          ))}
        </div>
      )}

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={goToPage} />
    </section>
  )
}
