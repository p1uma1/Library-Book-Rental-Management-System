import { Link } from 'react-router'

export default function Register() {
  return (
    <section className="row justify-content-center">
      <div className="col-12 col-sm-9 col-md-6 col-lg-4">
        <div className="card p-4">
          <h1 className="h4 mb-3">Create Account</h1>
          <form>
            <div className="mb-3">
              <label htmlFor="registerName" className="form-label">
                Full Name
              </label>
              <input id="registerName" type="text" className="form-control" required />
            </div>
            <div className="mb-3">
              <label htmlFor="registerEmail" className="form-label">
                Email
              </label>
              <input id="registerEmail" type="email" className="form-control" required />
            </div>
            <div className="mb-3">
              <label htmlFor="registerPassword" className="form-label">
                Password
              </label>
              <input id="registerPassword" type="password" className="form-control" required />
            </div>
            <button type="submit" className="btn btn-primary w-100">
              Register
            </button>
          </form>
          <p className="text-body-secondary small text-center mt-3 mb-0">
            Already have an account? <Link to="/login">Login</Link>
          </p>
        </div>
      </div>
    </section>
  )
}
