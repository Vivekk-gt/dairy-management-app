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
  const fetchMonthlyReports = useStore((state) => state.fetchMonthlyReports)
  const admin = useStore((state) => state.admin)
  const token = useStore((state) => state.token)
  const isReady = useStore((state) => state.isReady)
  const markReady = useStore((state) => state.markReady)
  const location = useLocation()

  // Mark ready on first render (auth is restored synchronously in store init)
  useEffect(() => {
    markReady()
  }, [])

  // Fetch data only when auth is confirmed ready AND we have a valid admin+token
  useEffect(() => {
    if (isReady && admin && token) {
       fetchUsers()
       fetchProducts()
       fetchToday(new Date().toISOString().split('T')[0])
       fetchMonthlyReports()
    }
  }, [isReady, admin, token, fetchUsers, fetchProducts, fetchToday, fetchMonthlyReports])

  // If on landing page, show it without the mobile shell
  if (location.pathname === '/') {
    return <LandingPage />
  }

  // Show loading spinner while auth state is being restored
  if (!isReady) {
    return (
      <div className="h-screen w-full bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    )
  }

  if (!admin) {
    return <AuthPage />
  }

  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto bg-slate-50 text-slate-800 shadow-xl relative">
      <div className="flex-1 pb-28">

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
      <div className="fixed bottom-0 w-full max-w-md bg-white border-t border-slate-200 flex justify-around items-center p-3 text-xs font-medium text-slate-500 pb-safe z-50">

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
