import { useEffect, useState } from 'react'
import { 
  TrendingUp, 
  TrendingDown, 
  IndianRupee, 
  Activity, 
  PlusCircle, 
  DollarSign, 
  MessageSquare, 
  History,
  ChevronRight,
  Package,
  Calendar
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import API from '../api/api'
import { useStore } from '../store/store'

export default function Dashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    summary: {
      totalRevenue: 0,
      totalCollected: 0,
      totalPending: 0,
      totalPaymentsToday: 0
    },
    topPending: [],
    productSummary: [],
    activity: []
  })
  
  const monthlyReports = useStore(state => state.monthlyReports)
  const fetchMonthlyReports = useStore(state => state.fetchMonthlyReports)

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const res = await API.get('/dashboard/summary')
        setData(prev => ({ ...prev, ...res.data }))
      } catch (e) {
        console.error("Dashboard fetch failed", e)
      } finally {
        setLoading(false)
      }
    }
    fetchDashboard()
    fetchMonthlyReports()
  }, [])


  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 overflow-y-auto pb-28 p-4 bg-slate-50">

      {/* Header */}
      <div className="mb-6 mt-2">
        <h1 className="text-2xl font-bold text-slate-800">Overview</h1>
        <p className="text-slate-500 text-sm font-medium">Business performance today</p>
      </div>

      {/* 1. Summary Cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-emerald-600 text-white p-4 rounded-2xl shadow-md border border-emerald-500">
          <div className="bg-white/20 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <TrendingUp size={18} />
          </div>
          <p className="text-emerald-100 text-[11px] font-bold uppercase tracking-wider">Today's Revenue</p>
          <p className="text-xl font-black mt-0.5">₹{data.summary.totalRevenue}</p>
        </div>

        <div className="bg-blue-600 text-white p-4 rounded-2xl shadow-md border border-blue-500">
          <div className="bg-white/20 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <TrendingDown size={18} />
          </div>
          <p className="text-blue-100 text-[11px] font-bold uppercase tracking-wider">Collected</p>
          <p className="text-xl font-black mt-0.5">₹{data.summary.totalCollected}</p>
        </div>

        <div className="bg-rose-600 text-white p-4 rounded-2xl shadow-md border border-rose-500">
          <div className="bg-white/20 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <Activity size={18} />
          </div>
          <p className="text-rose-100 text-[11px] font-bold uppercase tracking-wider">Total Pending</p>
          <p className="text-xl font-black mt-0.5">₹{data.summary.totalPending}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
          <div className="bg-slate-100 text-slate-500 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <IndianRupee size={18} />
          </div>
          <p className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">Paid Today</p>
          <p className="text-xl font-black text-slate-800 mt-0.5">₹{data.summary.totalPaymentsToday}</p>
        </div>
      </div>

      <div className="border-t border-slate-200 my-6"></div>

      {/* 2. Quick Actions */}
      <div className="mb-8">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Quick Actions</h2>
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'Add Entry', icon: PlusCircle, path: '/', color: 'text-emerald-600', bg: 'bg-emerald-50' },
            { label: 'Payment', icon: DollarSign, path: '/ledger', color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Remind', icon: MessageSquare, path: '/ledger', color: 'text-amber-600', bg: 'bg-amber-50' },
            { label: 'Repeat', icon: History, path: '/', color: 'text-indigo-600', bg: 'bg-indigo-50' },
          ].map((act, i) => (
            <button
              key={i}
              onClick={() => navigate(act.path)}
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition-all"
            >
              <div className={`${act.bg} ${act.color} p-3.5 rounded-2xl shadow-sm group-hover:shadow-md transition-all`}>
                <act.icon size={24} />
              </div>
              <span className="text-[10px] font-bold text-slate-600 text-center">{act.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {/* 3. Monthly Analytics */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>
              Monthly Analytics
            </h2>
          </div>
          <div className="space-y-4">
            {monthlyReports.length === 0 && <p className="text-center text-slate-400 text-sm py-4 italic">No monthly data yet.</p>}
            {monthlyReports.slice(0, 3).map((m, i) => (
              <div key={i} className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-2">
                    <Calendar size={14} className="text-indigo-600" />
                    <span className="font-bold text-slate-700 text-sm">{m.month}</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-lg">DELIVERED</span>
                </div>
                <div className="flex justify-between items-end">
                   <div>
                      <p className="text-xs text-slate-500 font-medium">Total Delivered</p>
                      <p className="text-lg font-black text-slate-800">₹{m.totalDelivered}</p>
                   </div>
                   <div className="text-right">
                      <p className="text-xs text-slate-500 font-medium">Pending</p>
                      <p className={`text-lg font-black ${m.totalPending > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>₹{m.totalPending}</p>
                   </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Top Pending */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-rose-500 rounded-full"></span>
              Top Pending Users (All Time)
            </h2>

            <button onClick={() => navigate('/ledger')} className="text-xs font-bold text-emerald-600 flex items-center gap-1">
              View All <ChevronRight size={14} />
            </button>
          </div>
          <div className="space-y-3">
            {data.topPending.length === 0 && <p className="text-center text-slate-400 text-sm py-4 italic">No pending dues! 🥳</p>}
            {data.topPending.map((u, i) => (
              <div 
                key={i} 
                onClick={() => navigate('/ledger')}
                className="flex justify-between items-center p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${u.pending > 1000 ? 'bg-rose-500' : 'bg-orange-400'}`}></div>
                  <span className="font-bold text-slate-700 text-sm">{u.name}</span>
                </div>
                <span className={`font-black text-sm ${u.pending > 1000 ? 'text-rose-600' : 'text-orange-600'}`}>₹{u.pending}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 5. Product Summary (Today) */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
            <span className="w-1.5 h-6 bg-blue-500 rounded-full"></span>
            Today's Products
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {data.productSummary.length === 0 && <p className="col-span-2 text-center text-slate-400 text-sm py-4 italic">No items delivery today yet.</p>}
            {data.productSummary.map((p, i) => (
              <div key={i} className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-2xl border border-slate-100/50">
                <div className="p-1.5 bg-white rounded-lg shadow-sm text-blue-600">
                  <Package size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase leading-none">{p.name}</p>
                  <p className="text-sm font-black text-slate-700">{p.qty}{p.unit}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 6. Recent Activity */}
        <div className="bg-slate-800 text-white p-5 rounded-3xl shadow-xl">
          <h2 className="font-bold flex items-center gap-2 mb-4">
            <span className="w-1.5 h-6 bg-emerald-400 rounded-full"></span>
            Recent Activity
          </h2>
          <div className="space-y-4">
            {data.activity.length === 0 && <p className="text-center text-slate-500 text-sm py-8 italic">No activity today</p>}
            {data.activity.map((act, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${act.type === 'payment' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-blue-400 shadow-[0_0_8px_#60a5fa]'}`}></div>
                <div>
                  <p className="text-xs font-bold leading-tight line-clamp-1">{act.text}</p>
                  <p className="text-[10px] text-slate-400 font-medium mt-0.5">{new Date(act.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer padding */}
      </div>
    </div>
  )
}
