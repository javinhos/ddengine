import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate, Link } from 'react-router-dom'

export default function Login() {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const [form,    setForm]    = useState({ email: '', password: '' })
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      await login(form.email, form.password)
      navigate('/')
    } catch(err) {
      setError(err.response?.data?.error || 'Error al iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex">

      {/* Left — branding */}
      <div className="hidden lg:flex w-1/2 flex-col justify-between p-12 border-r border-border bg-surface relative overflow-hidden">
        <div className="absolute inset-0 bg-grid bg-grid opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-br from-gold/3 via-transparent to-transparent" />

        <div className="relative flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg border border-gold/30 bg-gold/5 flex items-center justify-center">
            <svg className="w-5 h-5 text-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <span className="font-semibold text-text tracking-wide">DD Engine</span>
        </div>

        <div className="relative">
          <p className="text-[11px] font-mono text-gold/60 uppercase tracking-widest mb-4">Due Diligence automatizado</p>
          <h2 className="text-3xl font-semibold text-text leading-snug mb-6">
            Red flags detectados<br />en segundos, no días.
          </h2>
          <div className="space-y-3">
            {[
              'Análisis de P&L con Claude AI',
              'Red flags priorizados por severidad',
              'Preguntas listas para management call',
              'Historial de análisis y exportación PDF',
            ].map((f, i) => (
              <div key={i} className="flex items-center gap-3 text-sm text-dim">
                <div className="w-1.5 h-1.5 rounded-full bg-gold/50" />
                {f}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs font-mono text-muted">powered by Claude · Anthropic</p>
      </div>

      {/* Right — form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm fade-up">

          <div className="mb-8">
            <h1 className="text-2xl font-semibold text-text mb-1">Acceder</h1>
            <p className="text-sm text-dim">Introduce tus credenciales para continuar</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-muted mb-2 uppercase tracking-wider">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="tu@email.com"
                required
                className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-sm text-text placeholder-muted focus:outline-none focus:border-gold/50 focus:bg-card transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-muted mb-2 uppercase tracking-wider">Contraseña</label>
              <input
                type="password"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="••••••••"
                required
                className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-sm text-text placeholder-muted focus:outline-none focus:border-gold/50 focus:bg-card transition-all"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gold hover:bg-gold/90 disabled:opacity-50 text-bg text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2"
            >
              {loading
                ? <><div className="w-4 h-4 border-2 border-bg/30 border-t-bg rounded-full spinner" /> Accediendo...</>
                : 'Acceder'}
            </button>
          </form>

          <p className="text-center text-sm text-dim mt-6">
            ¿Sin cuenta?{' '}
            <Link to="/register" className="text-gold hover:text-gold/80 transition-colors font-medium">
              Crear cuenta
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
