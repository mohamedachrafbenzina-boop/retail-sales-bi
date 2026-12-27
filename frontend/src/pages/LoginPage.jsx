import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { TextField } from '../components/Field'
import { ThemeToggle } from '../components/ThemeToggle'
import { HOME_BY_ROLE } from '../config/navigation'

function validate({ username, password }) {
  const errors = {}
  if (!username.trim()) errors.username = 'Enter your username.'
  if (!password) errors.password = 'Enter your password.'
  return errors
}

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ username: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />

  const update = (field) => (event) => {
    setValues((v) => ({ ...v, [field]: event.target.value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validate(values)
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      const loggedIn = await login(values.username.trim(), values.password)
      const allowed = location.state?.from
      navigate(allowed && allowed !== '/login' ? allowed : HOME_BY_ROLE[loggedIn.role], { replace: true })
    } catch (error) {
      setFormError(error.message)
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen grid-rows-[auto_1fr] px-4">
      <div className="flex justify-end py-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm place-self-center pb-24">
        <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-md border border-line bg-surface p-6">
          <div className="-mx-6 mb-6 border-b border-line px-6 pb-6">
            <h1 className="text-lg font-semibold tracking-[-0.02em] text-ink">Retail Sales BI</h1>
            <p className="mt-1 text-sm text-secondary">Log in to see your sales dashboards.</p>
          </div>
          {formError && (
            <div className="flex gap-2 rounded-md border border-negative px-3 py-2 text-sm text-negative" role="alert">
              <CircleAlert className="h-5 w-4 shrink-0" aria-hidden="true" />
              {formError}
            </div>
          )}
          <TextField
            label="Username"
            name="username"
            autoComplete="username"
            autoFocus
            value={values.username}
            onChange={update('username')}
            error={errors.username}
          />
          <div className="relative">
            <TextField
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={values.password}
              onChange={update('password')}
              error={errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute top-7 right-1 rounded-sm p-2 text-muted hover:bg-subtle hover:text-ink"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <Button type="submit" loading={submitting} className="w-full">
            {submitting ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          No account? Ask your administrator to create one.
        </p>
      </div>
    </main>
  )
}
