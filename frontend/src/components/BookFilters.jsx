import { formatFormatLabel } from '../constants/books'

export default function BookFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories = [],
  format,
  onFormatChange,
  formats = [],
  availability,
  onAvailabilityChange,
  availabilities = [],
}) {
  return (
    <div className="row g-2 mb-4">
      <div className="col-12 col-md-6">
        <input
          type="search"
          className="form-control"
          placeholder="Search by title, author, or description..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
      <div className="col-12 col-sm-4 col-md-2">
        <select
          className="form-select"
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>
      <div className="col-12 col-sm-4 col-md-2">
        <select
          className="form-select"
          value={format}
          onChange={(e) => onFormatChange(e.target.value)}
        >
          <option value="">All Formats</option>
          {formats.map((fmt) => (
            <option key={fmt} value={fmt}>
              {formatFormatLabel(fmt)}
            </option>
          ))}
        </select>
      </div>
      <div className="col-12 col-sm-4 col-md-2">
        <select
          className="form-select"
          value={availability}
          onChange={(e) => onAvailabilityChange(e.target.value)}
        >
          {availabilities.map((avl) => {
            const value = typeof avl === 'string' ? avl : avl.value
            const label = typeof avl === 'string' ? avl : avl.label
            return (
              <option key={value} value={value}>
                {label}
              </option>
            )
          })}
        </select>
      </div>
    </div>
  )
}
