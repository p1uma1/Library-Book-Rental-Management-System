import { Link } from 'react-router'

export default function Login() {
  return (
    <section className="row justify-content-center">
      <div className="col-12 col-sm-9 col-md-6 col-lg-4">
        <div className="card p-4">
          <h1 className="h4 mb-3">Login</h1>
          <form>
            <div className="mb-3">
              <label htmlFor="loginEmail" className="form-label">
                Email
              </label>
              <input id="loginEmail" type="email" className="form-control" required />
            </div>
            <div className="mb-3">
              <label htmlFor="loginPassword" className="form-label">
                Password
              </label>
              <input id="loginPassword" type="password" className="form-control" required />
            </div>
            <button type="submit" className="btn btn-primary w-100">
              Sign In
            </button>
          </form>
          <p className="text-body-secondary small text-center mt-3 mb-0">
            Don&apos;t have an account? <Link to="/register">Register</Link>
          </p>
        </div>
      </div>
    </section>
  )
}
