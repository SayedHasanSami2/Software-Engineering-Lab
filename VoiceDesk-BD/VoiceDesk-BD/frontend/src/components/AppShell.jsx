import { useNavigate, Link } from 'react-router-dom'

export const ROLE_TABS = {
  Citizen: ['Report a problem', 'My complaints', 'My profile', 'Map'],
  Operator: ['File for a citizen', 'All complaints', 'Map'],
  'Department Officer': ['Overview', 'Map', 'Complaints'],
  Administrator: ['Overview', 'All complaints', 'Users', 'Departments', 'Routing rules', 'Audit log', 'Map'],
}

// Roles that get a sidebar link to the dedicated review pages
const REVIEW_QUEUE_ROLES = ['Operator', 'Administrator']

export default function AppShell({ user, tab, onTab, title, children }) {
  const navigate = useNavigate()
  const tabs = ROLE_TABS[user.role_name] || []
  const showReviewLink = REVIEW_QUEUE_ROLES.includes(user.role_name)

  const logout = () => {
    localStorage.removeItem('vd_token')
    localStorage.removeItem('vd_user')
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[240px_1fr]">
      {/* Sidebar — deep teal, stacks on mobile */}
      <aside className="bg-deep text-white lg:min-h-screen">
        <div className="px-5 py-4 border-b border-white/10">
          <p className="font-extrabold text-lg">VoiceDesk BD</p>
          <p className="text-accent text-xs font-bold">আপনার কণ্ঠ, আপনার অধিকার</p>
          <p className="text-sm mt-2">
            {user.full_name}
            <br />
            <small className="text-white/70">
              {user.role_name}
              {user.role_name === 'Department Officer' && user.department_name ? `, ${user.department_name}` : ''}
            </small>
          </p>
        </div>
        <nav className="flex lg:flex-col gap-1 px-3 py-3 overflow-x-auto">
          {tabs.map((t, i) => (
            <button
              key={t}
              onClick={() => onTab(i)}
              className={`px-4 py-2.5 rounded-lg text-sm font-semibold text-left whitespace-nowrap transition-colors ${
                tab === i ? 'bg-primary text-white' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              {t}
            </button>
          ))}
          {showReviewLink && (
            <Link
              to="/reviews"
              className="px-4 py-2.5 rounded-lg text-sm font-semibold text-left text-white/80 hover:bg-white/10 whitespace-nowrap"
            >
              Review queue →
            </Link>
          )}
          <button
            onClick={logout}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold text-left text-white/60 hover:bg-white/10 whitespace-nowrap"
          >
            Sign out
          </button>
        </nav>
      </aside>

      <main className="p-5 lg:p-8 min-w-0">
        <h2 className="text-2xl font-extrabold mb-5">{title || tabs[tab]}</h2>
        {children}
      </main>
    </div>
  )
}
