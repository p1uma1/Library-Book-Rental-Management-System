# Library Book Rental Management System

## Configure Environment

Create `backend/.env` from `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
```

Required variables in `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/library?directConnection=true
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=1d
ATLAS_SEARCH_INDEX=books_search
```

Optional SMTP variables in `backend/.env` (if `SMTP_HOST` is blank, emails use Nodemailer JSON transport and log to console):

```env
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Library Book Rental" <no-reply@library.local>
```

Optional `frontend/.env` (defaults to `http://localhost:5000/api`):

```bash
cp frontend/.env.example frontend/.env
```

## Quick Start (Docker — Full Stack)

Starts MongoDB Atlas Local, seeds the 20 books + covers + `books_search` index, and runs both backend and frontend:

```bash
docker compose --env-file backend/.env --profile app up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

Stop containers:

```bash
docker compose --profile app down
```

---

## Local Development

### Prerequisites

- Node.js (v20+)
- Docker

### 1. Start MongoDB

Starts MongoDB Atlas Local (`mongodb/mongodb-atlas-local:8.0`), which supports Atlas Search and multi-document transactions.

```bash
docker compose up -d
```

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Seed Books & Search Index

Inserts 20 books, uploads local cover images from `backend/src/seeds/covers/` to GridFS (`images` bucket), and creates the `books_search` Atlas Search index on `books` (`title`, `author`, `description`).

```bash
cd backend
npm run seed
```

Other seed commands:

- Reset books and covers, then re-seed: `npm run seed:reset`
- Create or update only the Atlas Search index: `npm run setup:search-index`

### 5. Run the App

Backend (`http://localhost:5000`):

```bash
cd backend
npm run dev
```

Frontend (`http://localhost:5173`):

```bash
cd frontend
npm run dev
```

### 6. Tests & Checks

Backend unit tests:

```bash
cd backend
npm test
```

Frontend lint & build:

```bash
cd frontend
npm run lint
npm run build
```

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | No | Register user and return JWT |
| POST | `/api/auth/login` | No | Login and return JWT |
| GET | `/api/books` | No | Search, filter (`category`, `format`, `availability`), and paginate books (`?page=1&limit=12`) |
| POST | `/api/books` | Yes | Create a book with a cover image uploaded via Multer (`multipart/form-data`, field `cover`) and stored in GridFS |
| GET | `/api/books/:id` | No | Get book details |
| GET | `/api/books/:id/cover` | No | Stream cover image from GridFS |
| POST | `/api/books/:id/cover` | Yes | Upload/replace a book's cover image via Multer (`multipart/form-data`, field `cover`) and store in GridFS |
| GET | `/api/cart` | Yes | Get user's cart |
| POST | `/api/cart/items` | Yes | Add item (`bookId`, `format`, `quantity`) |
| PATCH | `/api/cart/items/:id` | Yes | Update item quantity |
| DELETE | `/api/cart/items/:id` | Yes | Remove item |
| POST | `/api/cart/merge` | Yes | Merge guest cart after login |
| POST | `/api/orders/checkout` | Yes | Validate stock, decrement inventory, create order, clear cart, queue email |
| GET | `/api/orders` | Yes | Get user's order history |
| GET | `/api/orders/:id` | Yes | Get specific order details |

Example Multer + GridFS book upload (`POST /api/books`):

```bash
curl -X POST http://localhost:5000/api/books \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -F "title=Neuromancer" \
  -F "author=William Gibson" \
  -F "description=A cyberpunk sci-fi novel." \
  -F "category=Fiction" \
  -F 'formats={"hardcover":{"total":3,"available":3},"ebook":{"total":5,"available":5}}' \
  -F "cover=@backend/src/seeds/covers/dune.jpg"
```

## Notes

- **Rental terms**: $2.50 per copy, 14-day rental duration (computed on the server).
- **Email retries**: Checkout creates a job in `emailJobs`. A background worker runs every 30 seconds and retries transient failures with exponential backoff (1m, 2m, 4m, 8m; max 5 attempts). Permanent errors (e.g. SMTP 5xx / invalid address) fail immediately. Email failure does not roll back the order.
- **Design notes**: See `backend/DESIGN_CHOICES.md`.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
