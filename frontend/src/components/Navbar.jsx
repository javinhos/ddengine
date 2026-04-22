import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

const Logo = () => (
  <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="12" width="9" height="15" rx="2" fill="url(#g1)"/>
    <rect x="18" y="5" width="9" height="22" rx="2" fill="url(#g2)"/>
    <path d="M4 22 L28 8" stroke="url(#g3)" strokeWidth="2.2" strokeLinecap="round"/>
    <defs>
      <linearGradient id="g1" x1="5" y1="12" x2="14" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e8c882"/>
        <stop offset="100%" stopColor="#9a6b30"/>
      </linearGradient>
      <linearGradient id="g2" x1="18" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e8c882"/>
        <stop offset="100%" stopColor="#9a6b30"/>
      </linearGradient>
      <linearGradient id="g3" x1="4" y1="22" x2="28" y2="8" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#9a6b30"/>
        <stop offset="100%" stopColor="#e8c882"/>
      </linearGradient>
    </defs>
  </svg>
)

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <nav className="border-b border-border bg-surface/60 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">

        <button onClick={() => navigate('/')} className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-lg border border-gold/30 bg-gold/5 flex items-center justify-center group-hover:border-gold/60 transition-colors">
            <Logo />
          </div>
          <span className="font-semibold text-sm text-text tracking-wide">DD Engine</span>
        </button>

        <div className="flex items-center gap-4">
          <span className="text-xs font-mono text-muted hidden sm:block">
            {user?.email}
          </span>
          <div className="w-8 h-8 rounded-full bg-gold/10 border border-gold/20 flex items-center justify-center">
            <span className="text-xs font-semibold text-gold">
              {user?.name?.charAt(0).toUpperCase()}
            </span>
          </div>
          <button
            onClick={logout}
            className="text-xs font-mono text-muted hover:text-text transition-colors px-3 py-1.5 border border-border hover:border-border2 rounded-lg"
          >
            Salir
          </button>
        </div>
      </div>
    </nav>
  )
}