import { Link, NavLink } from 'react-router-dom'

export default function SiteHeader() {
  return (
    <header className="bg-surface border-b border-line">
      <div className="max-w-6xl mx-auto px-5 py-3 flex items-center gap-2 flex-wrap">
        <Link to="/" className="text-xl font-extrabold text-primary mr-auto">VoiceDesk BD</Link>
        <NavLink to="/map" className="px-3 py-2 text-sm font-medium text-muted hover:text-ink">Live map</NavLink>
        <a href="/#departments" className="px-3 py-2 text-sm font-medium text-muted hover:text-ink">Departments</a>
        <Link to="/staff" className="px-3 py-2 text-sm font-medium text-muted hover:text-ink">Staff login</Link>
        <Link
          to="/login"
          className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold hover:bg-deep transition-colors"
        >
          Sign in
        </Link>
      </div>
    </header>
  )
}
