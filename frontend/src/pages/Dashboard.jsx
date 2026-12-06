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
  Calendar,
  MessageCircle
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import API from '../api/api'
import { useStore } from '../store/store'

export default function Dashboard() {
  const navigate = useNavigate()
  const admin = useStore(state => state.admin)
  const [loading, setLoading] = useState(true)
  const [monthlyLoading, setMonthlyLoading] = useState(false)
  const [activityFilter, setActivityFilter] = useState('all')
  const now = new Date()
  const [selectedMonth, setSelectedMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [monthlyData, setMonthlyData] = useState(null)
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
  }, [])

  useEffect(() => {
    let active = true
    setMonthlyLoading(true)
    API.get('/dashboard/monthly', { params: { month: selectedMonth } })
      .then(res => { if (active) setMonthlyData(res.data) })
      .catch(e => console.error('Monthly analytics fetch failed', e))
      .finally(() => { if (active) setMonthlyLoading(false) })
    return () => { active = false }
  }, [selectedMonth])

  const localDate = (date = new Date()) => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const today = localDate()
  const visibleActivity = data.activity.filter(item => activityFilter === 'all' || item.type === activityFilter)
  const openUserLedger = (userId, recordPayment = false) => {
    navigate(`/ledger?tab=consumer&userId=${encodeURIComponent(userId)}${recordPayment ? '&recordPayment=1' : ''}`)
  }
  const openWhatsAppReminder = (user) => {
    const digits = String(user.phone || '').replace(/\D/g, '')
    const phone = digits.length === 10 ? `91${digits}` : digits
    if (phone.length < 11 || phone.length > 15) {
      window.alert(`No valid WhatsApp number is available for ${user.name}.`)
      return
    }

    const upiId = (admin?.upiId || '').trim()
    let message = `✨ *नमस्ते / Hello ${user.name}!* ✨\n\n`
    message += `Your dairy ledger has been updated. 🐄🥛\n\n`
    message += `📍 *Pending: ₹${user.pending}*\n\n`
    message += upiId
      ? `🙏 Please clear your dues using UPI:\n👉 *${upiId}*\n\nThank you! 😊`
      : `Please contact us for payment details. Thank you! 😊`

    window.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
  }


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
        <button type="button" onClick={() => navigate(`/app?date=${today}`)} className="text-left bg-emerald-600 text-white p-4 rounded-2xl shadow-md border border-emerald-500 active:scale-[0.98] transition-transform">
          <div className="bg-white/20 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <TrendingUp size={18} />
          </div>
          <p className="text-emerald-100 text-[11px] font-bold uppercase tracking-wider">Today's Revenue</p>
          <p className="text-xl font-black mt-0.5">₹{data.summary.totalRevenue}</p>
        </button>

        <button type="button" onClick={() => navigate('/ledger?view=payments&role=consumer')} className="text-left bg-blue-600 text-white p-4 rounded-2xl shadow-md border border-blue-500 active:scale-[0.98] transition-transform">
          <div className="bg-white/20 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <TrendingDown size={18} />
          </div>
          <p className="text-blue-100 text-[11px] font-bold uppercase tracking-wider">Collected</p>
          <p className="text-xl font-black mt-0.5">₹{data.summary.totalCollected}</p>
        </button>

        <button type="button" onClick={() => navigate('/ledger?tab=consumer&pending=1')} className="text-left bg-rose-600 text-white p-4 rounded-2xl shadow-md border border-rose-500 active:scale-[0.98] transition-transform">
          <div className="bg-white/20 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <Activity size={18} />
          </div>
          <p className="text-rose-100 text-[11px] font-bold uppercase tracking-wider">Total Pending</p>
          <p className="text-xl font-black mt-0.5">₹{data.summary.totalPending}</p>
        </button>

        <button type="button" onClick={() => navigate(`/ledger?view=payments&role=consumer&date=${today}`)} className="text-left bg-white p-4 rounded-2xl shadow-sm border border-slate-200 active:scale-[0.98] transition-transform">
          <div className="bg-slate-100 text-slate-500 w-8 h-8 rounded-lg flex items-center justify-center mb-2">
            <IndianRupee size={18} />
          </div>
          <p className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">Paid Today</p>
          <p className="text-xl font-black text-slate-800 mt-0.5">₹{data.summary.totalPaymentsToday}</p>
        </button>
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
          <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>
              Monthly Analytics
            </h2>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Calendar size={14} className="text-indigo-600" />
              <input
                type="month"
                value={selectedMonth}
                onChange={event => setSelectedMonth(event.target.value)}
                className="min-w-0 border border-slate-200 rounded-lg px-2 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-400"
                aria-label="Select analytics month"
              />
            </label>
          </div>
          <div className="space-y-3">
            {monthlyLoading && <div className="grid grid-cols-2 gap-2 animate-pulse">{[1, 2, 3, 4].map(item => <div key={item} className="h-16 rounded-xl bg-slate-100" />)}</div>}
            {!monthlyLoading && monthlyData && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Delivered Value', value: `₹${Math.round(monthlyData.totalDelivered)}`, color: 'text-slate-800' },
                    { label: 'Unpaid From Month', value: `₹${Math.round(monthlyData.totalPending)}`, color: monthlyData.totalPending > 0 ? 'text-rose-600' : 'text-emerald-600' },
                    { label: 'Payments Received', value: `₹${Math.round(monthlyData.totalPayments)}`, color: 'text-emerald-700' },
                    { label: 'Quantity Delivered', value: monthlyData.quantityByUnit?.map(item => `${item.quantity} ${item.unit}`).join(' · ') || '0', color: 'text-blue-700' },
                  ].map(metric => (
                    <div key={metric.label} className="bg-slate-50 border border-slate-100 p-3 rounded-xl">
                      <p className="text-[10px] text-slate-500 font-bold uppercase">{metric.label}</p>
                      <p className={`text-lg font-black ${metric.color}`}>{metric.value}</p>
                    </div>
                  ))}
                </div>
                {monthlyData.products?.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {monthlyData.products.map(product => (
                      <div key={`${product.name}-${product.unit}`} className="flex justify-between py-2 text-xs">
                        <span className="font-semibold text-slate-600">{product.name}</span>
                        <span className="font-bold text-slate-800">{product.quantity} {product.unit}</span>
                      </div>
                    ))}
                  </div>
                )}
                {!monthlyData.products?.length && <p className="text-center text-slate-400 text-sm py-2">No deliveries for this month.</p>}
              </>
            )}
            {!monthlyLoading && !monthlyData && <p className="text-center text-rose-500 text-sm py-3">Monthly analytics could not be loaded.</p>}
          </div>
        </div>

        {/* 4. Top Pending */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-rose-500 rounded-full"></span>
              Top Pending Users (All Time)
            </h2>

            <button onClick={() => navigate('/ledger?tab=consumer&pending=1')} className="text-xs font-bold text-emerald-600 flex items-center gap-1">
              View All <ChevronRight size={14} />
            </button>
          </div>
          <div className="space-y-3">
            {data.topPending.length === 0 && <p className="text-center text-slate-400 text-sm py-4 italic">No pending dues! 🥳</p>}
            {data.topPending.map((u) => (
              <div key={u.id} className="flex justify-between items-center gap-2 p-3 rounded-xl hover:bg-slate-50 border border-slate-100 transition-all">
                <button type="button" onClick={() => openUserLedger(u.id)} className="flex items-center gap-3 min-w-0 text-left flex-1 active:opacity-70">
                  <div className={`w-2 h-2 rounded-full ${u.pending > 1000 ? 'bg-rose-500' : 'bg-orange-400'}`}></div>
                  <span className="font-bold text-slate-700 text-sm truncate">{u.name}</span>
                  <span className={`font-black text-sm whitespace-nowrap ml-auto ${u.pending > 1000 ? 'text-rose-600' : 'text-orange-600'}`}>₹{Math.round(u.pending)}</span>
                </button>
                <button type="button" title={`Open WhatsApp message for ${u.name}`} aria-label={`Open WhatsApp message for ${u.name}`} onClick={() => openWhatsAppReminder(u)} className="shrink-0 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2.5 py-2 flex items-center gap-1 active:bg-emerald-100">
                  <MessageCircle size={13} />WhatsApp
                </button>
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
              <button type="button" key={i} onClick={() => navigate(`/app?date=${today}&history=1`)} className="w-full text-left flex items-center gap-2.5 p-3 bg-slate-50 rounded-2xl border border-slate-100/50 active:bg-slate-100">
                <div className="p-1.5 bg-white rounded-lg shadow-sm text-blue-600">
                  <Package size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase leading-none">{p.name}</p>
                  <p className="text-sm font-black text-slate-700">{p.qty} {p.unit}</p>
                  <p className="text-[10px] text-slate-400">{p.consumerCount} consumers</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 6. Recent Activity */}
        <div className="bg-slate-800 text-white p-5 rounded-3xl shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-bold flex items-center gap-2">
              <span className="w-1.5 h-6 bg-emerald-400 rounded-full"></span>
              Recent Activity
            </h2>
            <div className="flex gap-1 rounded-lg bg-slate-700 p-1">
              {[['all', 'All'], ['entry', 'Entries'], ['payment', 'Payments']].map(([value, label]) => (
                <button key={value} type="button" onClick={() => setActivityFilter(value)} className={`px-2 py-1 rounded-md text-[10px] font-bold ${activityFilter === value ? 'bg-white text-slate-800' : 'text-slate-300'}`}>{label}</button>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            {visibleActivity.length === 0 && <p className="text-center text-slate-400 text-sm py-8 italic">No matching activity.</p>}
            {visibleActivity.map((act, i) => (
              <button type="button" key={`${act.type}-${act.userId}-${act.date}-${i}`} onClick={() => act.type === 'payment' ? navigate(`/ledger?view=payments&role=${act.role || 'consumer'}&date=${localDate(new Date(act.date))}`) : navigate(`/app?date=${localDate(new Date(act.date))}&history=1`)} className="w-full flex items-start gap-3 text-left active:opacity-70">
                <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${act.type === 'payment' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-blue-400 shadow-[0_0_8px_#60a5fa]'}`}></div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold leading-tight line-clamp-1">{act.text}</p>
                  {act.type === 'entry' && <p className="text-[10px] text-slate-300 mt-0.5">{(act.items || []).map(item => `${item.name}: ${item.quantity} ${item.unit}`).join(', ')} · ₹{Math.round(act.amount)}</p>}
                  <p className="text-[10px] text-slate-400 font-medium mt-0.5">{new Date(act.date).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer padding */}
      </div>
    </div>
  )
}
