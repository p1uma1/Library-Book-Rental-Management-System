# Design Choices

## Data Model

| Collection | Design |
| --- | --- |
| `users` | Name, normalized unique email, bcrypt password hash and timestamps. |
| `books` | One document per title, with embedded inventory for each format and a GridFS cover image reference. |
| `carts` | Separate collection, with one cart per user and an array of book references, formats and quantities. |
| `orders` | User reference, user and book snapshots, selected formats, quantities, rental fees, order date and due date. |
| `images.files`, `images.chunks` | GridFS-managed cover image storage. |

Carts reference current book data to avoid duplication. Orders deliberately retain historical snapshots so later catalogue or user changes do not alter previous transactions.

## Inventory and Availability

```js
formats: {
  hardcover: { total: 10, available: 5 },
  paperback: { total: 1, available: 0 },
  ebook:     { total: 3, available: 2 }
}
```

- Inventory is tracked independently for each format. E-book copies represent concurrent lending licences.
- A format is offered when `total > 0` and rentable when `available > 0`.
- Overall book availability is derived from its formats, rather than stored redundantly.
- Inventory values are integers and must satisfy `0 <= available <= total`.

## Search, Filtering and Indexes

- Use MongoDB Search (Atlas Search) for title, author and description, with relevance ranking, fuzzy matching and autocomplete. Configure a dedicated Search index on the `books` collection.
- Use `$search` for text matching and a subsequent `$match` for category, format and current availability. Search indexes are eventually consistent; inventory must be checked against the actual book documents.
- When a format is selected, availability must apply to that same format. Without a search term, use a regular MongoDB query for structured filters.
- Apply all filters before pagination. Use stable sorting (relevance with an `_id` tie-breaker for search), `skip` and `limit`. Count results after filtering using `$facet` or a matching count pipeline; use `countDocuments` for ordinary queries. Debounce search requests on the client (300 ms).
- Create unique indexes on `users.email` and `carts.userId`, and a compound index on `orders` with keys `{ userId: 1, orderDate: -1 }`.
- Add category or nested inventory indexes for ordinary queries only when measurements justify them; frequent inventory writes incur index maintenance costs. Regular database indexes and Search indexes are separate.
- Use a MongoDB deployment that supports MongoDB Search and transactions. Document Search index setup in the README. Checkout always validates inventory independently of search results.

## Cart and Checkout

- Identify cart lines by `bookId + format`. Increment existing lines instead of creating duplicates; allow multiple copies and formats within stock limits.
- Store guest carts in `localStorage` and authenticated carts in MongoDB. Merge and revalidate on login; clear the guest cart after successful synchronization.
- Cart additions do not reserve inventory. Revalidate quantities and calculate fees on the server at checkout ($2.50 per copy, 14-day rental period).
- Use conditional atomic updates (`$gte` + `$inc`) to prevent overselling. Wrap inventory updates, order creation and cart clearing in one MongoDB transaction (requires a replica set or sharded cluster).
- Send the Nodemailer confirmation only after commit. Email failure must not roll back a successful rental.

## Authentication and Setup

- Hash passwords with bcrypt, which includes the salt in the hash. Never expose password hashes in API responses.
- Use JWT-based authentication and derive cart/order ownership from the verified token. Follow the existing Bearer-token API contract.
- Seed at least 20 distinct books from an array of objects. Store covers in GridFS, support Multer uploads and serve images through the backend.

## Assumptions and Remaining Decisions

- Physical books are collected at the library; payments and digital access are simulated. Returns and licence restoration are outside the stated assignment scope.
- Finalize the guest-cart conflict policy, token storage, duplicate checkout prevention and email retry handling during implementation.
