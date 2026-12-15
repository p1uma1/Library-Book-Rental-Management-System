export const BOOK_CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics']

export const BOOK_FORMATS = ['hardcover', 'paperback', 'ebook']

export const FORMAT_LABELS = {
  hardcover: 'Hardcover',
  paperback: 'Paperback',
  ebook: 'E-Book',
}

export const BOOK_AVAILABILITIES = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
]

export const RENTAL_FEE_PER_BOOK = 2.5
export const RENTAL_DURATION_DAYS = 14

export function formatFormatLabel(format) {
  if (!format) return ''
  return FORMAT_LABELS[String(format).toLowerCase()] || format
}

export function getBookFormats(book) {
  if (Array.isArray(book?.offeredFormats) && book.offeredFormats.length > 0) {
    return book.offeredFormats
  }
  if (book?.formats && typeof book.formats === 'object' && !Array.isArray(book.formats)) {
    return BOOK_FORMATS.filter((fmt) => (book.formats[fmt]?.total ?? 0) > 0)
  }
  if (Array.isArray(book?.formats) && book.formats.length > 0) {
    return book.formats
  }
  return book?.format ? [book.format] : []
}

export function getFormatInventory(book, format) {
  const entry = book?.formats?.[format]
  if (entry && typeof entry === 'object') {
    return {
      total: entry.total ?? 0,
      available: entry.available ?? 0,
    }
  }
  return {
    total: book?.totalCopies ?? 0,
    available: book?.availableCopies ?? 0,
  }
}
