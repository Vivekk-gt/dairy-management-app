import { useEffect } from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { Home, List, Users, Settings } from 'lucide-react'
import EntryPage from './pages/EntryPage'
import Dashboard from './pages/Dashboard'
import Ledger from './pages/Ledger'
import Manage from './pages/Manage'
import AuthPage from './pages/AuthPage'
import { useStore } from './store/store'

import LandingPage from './pages/LandingPage'

function App() {
  const fetchUsers = useStore((state) => state.fetchUsers)
  const fetchProducts = useStore((state) => state.fetchProducts)
  const fetchToday = useStore((state) => state.fetchTodayTransactions)
  const admin = useStore((state) => state.admin)
  const location = useLocation()

  useEffect(() => {
    if (admin) {
       fetchUsers()
       fetchProducts()
       fetchToday()
    }
  }, [admin])

  // If on landing page, show it without the mobile shell
  if (location.pathname === '/') {
    return <LandingPage />
  }

  if (!admin) {
    return <AuthPage />
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-slate-50 text-slate-800 shadow-xl overflow-hidden relative">
      <div className="flex-1 overflow-y-auto pb-20">
        <Routes>
          <Route path="/app" element={<EntryPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/ledger" element={<Ledger />} />
          <Route path="/manage" element={<Manage />} />
          {/* Redirect to app home if route matches nothing under app logic */}
          <Route path="*" element={<EntryPage />} />
        </Routes>
      </div>

      {/* Bottom Navigation */}
      <div className="absolute bottom-0 w-full bg-white border-t border-slate-200 flex justify-around items-center p-3 text-xs font-medium text-slate-500 pb-safe">
        <Link to="/app" className={`flex flex-col items-center p-2 rounded-xl transition-all ${location.pathname === '/app' || location.pathname === '/' ? 'text-emerald-600 bg-emerald-50' : 'hover:bg-slate-100'}`}>
          <Home size={22} className="mb-1" />
          <span>Entry</span>
        </Link>
        <Link to="/ledger" className={`flex flex-col items-center p-2 rounded-xl transition-all ${location.pathname === '/ledger' ? 'text-emerald-600 bg-emerald-50' : 'hover:bg-slate-100'}`}>
          <List size={22} className="mb-1" />
          <span>Ledger</span>
        </Link>
        <Link to="/dashboard" className={`flex flex-col items-center p-2 rounded-xl transition-all ${location.pathname === '/dashboard' ? 'text-emerald-600 bg-emerald-50' : 'hover:bg-slate-100'}`}>
          <Users size={22} className="mb-1" />
          <span>Dash</span>
        </Link>
        <Link to="/manage" className={`flex flex-col items-center p-2 rounded-xl transition-all ${location.pathname === '/manage' ? 'text-emerald-600 bg-emerald-50' : 'hover:bg-slate-100'}`}>
          <Settings size={22} className="mb-1" />
          <span>Manage</span>
        </Link>
      </div>
    </div>
  )
}

export default App
