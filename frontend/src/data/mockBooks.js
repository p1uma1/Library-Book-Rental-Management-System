export const BOOK_CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics']

export const BOOK_FORMATS = ['Hardcover', 'Paperback', 'E-Book']

export const BOOK_AVAILABILITIES = ['All', 'Available']

export const RENTAL_FEE_PER_BOOK = 2.5
export const RENTAL_DURATION_DAYS = 14

export function getBookFormats(book) {
  if (Array.isArray(book?.formats) && book.formats.length > 0) {
    return book.formats
  }
  return book?.format ? [book.format] : []
}

const mockBooks = [
  {
    id: 1,
    title: 'Dune',
    author: 'Frank Herbert',
    description:
      'Set on the desert planet Arrakis, this sci-fi novel follows Paul Atreides as noble houses clash over the universe’s most vital resource.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780441172719-L.jpg',
    category: 'Fiction',
    formats: ['Hardcover', 'Paperback', 'E-Book'],
    availableCopies: 4,
  },
  {
    id: 2,
    title: 'Atomic Habits',
    author: 'James Clear',
    description:
      'A practical self-help guide to building good habits, breaking bad ones, and mastering small daily behaviors.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg',
    category: 'Non-Fiction',
    formats: ['Hardcover', 'Paperback'],
    availableCopies: 6,
  },
  {
    id: 3,
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen',
    description:
      'A comprehensive computer science textbook covering data structures and algorithms in depth for students and engineers.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780262046305-L.jpg',
    category: 'Academic',
    formats: ['Hardcover', 'E-Book'],
    availableCopies: 2,
  },
  {
    id: 4,
    title: 'Watchmen',
    author: 'Alan Moore',
    description:
      'An acclaimed graphic novel examining a group of retired masked vigilantes investigating a conspiracy in an alternate 1985.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9781779501127-L.jpg',
    category: 'Comics',
    formats: ['Paperback'],
    availableCopies: 3,
  },
  {
    id: 5,
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    description:
      'An exploration of how Homo sapiens shaped societies, economies, and cultures from the Stone Age to the modern era.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg',
    category: 'Non-Fiction',
    formats: ['E-Book'],
    availableCopies: 9,
  },
  {
    id: 6,
    title: '1984',
    author: 'George Orwell',
    description:
      'A dystopian novel depicting a totalitarian regime driven by constant surveillance, historical revisionism, and control of thought.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg',
    category: 'Fiction',
    formats: ['Paperback', 'E-Book'],
    availableCopies: 0,
  },
  {
    id: 7,
    title: 'Steve Jobs',
    author: 'Walter Isaacson',
    description:
      'An authorized biography of Apple co-founder Steve Jobs, detailing his creative drive, leadership style, and technological impact.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9781451648539-L.jpg',
    category: 'Non-Fiction',
    formats: ['Hardcover', 'Paperback', 'E-Book'],
    availableCopies: 5,
  },
  {
    id: 8,
    title: 'Clean Code',
    author: 'Robert C. Martin',
    description:
      'A software engineering handbook presenting principles, patterns, and practices for writing readable and maintainable code.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg',
    category: 'Academic',
    formats: ['Paperback', 'E-Book'],
    availableCopies: 5,
  },
  {
    id: 9,
    title: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    description:
      'A classic novel narrated by Scout Finch exploring justice, empathy, and moral courage in the American South.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780061120084-L.jpg',
    category: 'Fiction',
    formats: ['Hardcover', 'Paperback'],
    availableCopies: 7,
  },
  {
    id: 10,
    title: 'Maus',
    author: 'Art Spiegelman',
    description:
      'A Pulitzer Prize-winning graphic memoir recounting the author’s father’s survival during the Holocaust.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780394747231-L.jpg',
    category: 'Comics',
    formats: ['Hardcover', 'Paperback'],
    availableCopies: 4,
  },
  {
    id: 11,
    title: 'Deep Work',
    author: 'Cal Newport',
    description:
      'A self-help book offering strategies to cultivate focused, distraction-free work in a connected world.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg',
    category: 'Non-Fiction',
    formats: ['Paperback', 'E-Book'],
    availableCopies: 3,
  },
  {
    id: 12,
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    description:
      'A Jazz Age novel capturing ambition, illusion, and the pursuit of the American Dream on Long Island.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg',
    category: 'Fiction',
    formats: ['Paperback'],
    availableCopies: 8,
  },
  {
    id: 13,
    title: 'Operating System Concepts',
    author: 'Abraham Silberschatz',
    description:
      'A foundational academic textbook covering process management, memory architecture, file systems, and concurrency.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9781118063330-L.jpg',
    category: 'Academic',
    formats: ['Hardcover'],
    availableCopies: 2,
  },
  {
    id: 14,
    title: 'Batman: Year One',
    author: 'Frank Miller',
    description:
      'A grounded comic story chronicling Bruce Wayne’s first year as Batman alongside Detective James Gordon in Gotham.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9781401207526-L.jpg',
    category: 'Comics',
    formats: ['Paperback', 'E-Book'],
    availableCopies: 4,
  },
  {
    id: 15,
    title: 'Educated',
    author: 'Tara Westover',
    description:
      'A memoir about growing up off the grid in rural Idaho and pursuing formal education all the way to Cambridge.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780399590504-L.jpg',
    category: 'Non-Fiction',
    formats: ['Hardcover', 'Paperback'],
    availableCopies: 0,
  },
  {
    id: 16,
    title: 'Design Patterns',
    author: 'Erich Gamma',
    description:
      'The classic academic reference cataloging reusable object-oriented software design patterns and architectural solutions.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780201633610-L.jpg',
    category: 'Academic',
    formats: ['Hardcover', 'E-Book'],
    availableCopies: 3,
  },
  {
    id: 17,
    title: 'The Hobbit',
    author: 'J.R.R. Tolkien',
    description:
      'A fantasy novel following Bilbo Baggins on an unexpected journey across Middle-earth to reclaim a dwarven kingdom.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg',
    category: 'Fiction',
    formats: ['Hardcover', 'Paperback', 'E-Book'],
    availableCopies: 6,
  },
  {
    id: 18,
    title: 'Persepolis',
    author: 'Marjane Satrapi',
    description:
      'An autobiographical comic chronicling the author’s childhood in Tehran during and after the Islamic Revolution.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780375714573-L.jpg',
    category: 'Comics',
    formats: ['Paperback'],
    availableCopies: 5,
  },
  {
    id: 19,
    title: 'Thinking, Fast and Slow',
    author: 'Daniel Kahneman',
    description:
      'A behavioral economics classic explaining the two systems that drive how humans make judgments and decisions.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9780374533557-L.jpg',
    category: 'Academic',
    formats: ['Paperback', 'E-Book'],
    availableCopies: 4,
  },
  {
    id: 20,
    title: 'Becoming',
    author: 'Michelle Obama',
    description:
      'An intimate biography and memoir tracing Michelle Obama’s journey from Chicago’s South Side to the White House.',
    coverImage: 'https://covers.openlibrary.org/b/isbn/9781524763138-L.jpg',
    category: 'Non-Fiction',
    formats: ['Hardcover', 'E-Book'],
    availableCopies: 0,
  },
]

export default mockBooks
