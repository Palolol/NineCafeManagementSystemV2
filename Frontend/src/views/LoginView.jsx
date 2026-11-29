import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { firstAllowedPath } from '../router'

/**
 * Staff and administrator JWT login screen with redirect support.
 */
export default function LoginView() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const session = await auth.login(username.trim(), password)
      const redirect = searchParams.get('redirect')
      const safeRedirect =
        redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : null
      const target =
        safeRedirect ||
        firstAllowedPath({
          user: session.user,
          isAdmin: (session.user?.role || '').toLowerCase() === 'admin',
        })
      navigate(target, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <form className="card w-full max-w-[400px]" onSubmit={handleSubmit}>
        <img src="/favicon.png" alt="Nine Cafe" className="mx-auto mb-2.5 block w-[72px]" />
        <h2 className="mb-1 text-center text-xl font-bold text-heading">Nine Cafe</h2>
        <p className="mt-0 mb-3 text-center text-secondary">Management System</p>
        {error && <div className="alert error">{error}</div>}

        <label htmlFor="u" className="field-label">
          Username
        </label>
        <input
          id="u"
          className="field-input"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
          autoFocus
        />

        <label htmlFor="p" className="field-label">
          Password
        </label>
        <div className="flex gap-1.5">
          <input
            id="p"
            className="field-input"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            className="btn light shrink-0"
            onClick={() => setShow((s) => !s)}
          >
            {show ? 'Hide' : 'Show'}
          </button>
        </div>

        <button className="btn mt-[18px] w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
