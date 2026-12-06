import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { User, Search, Phone, FileText, MessageCircle, CreditCard, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { useStore } from '../store/store'
import API from '../api/api'

export default function Ledger() {
  const users = useStore((state) => state.users)
  const admin = useStore((state) => state.admin)
  const fetchUsers = useStore((state) => state.fetchUsers)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(() => {
    const requestedTab = searchParams.get('tab')
    return requestedTab === 'seller' ? 'seller' : 'consumer'
  })
  const [search, setSearch] = useState('')
  const [selectedUser, setSelectedUser] = useState(null)
  const [ledgerData, setLedgerData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [sortOrder, setSortOrder] = useState('date')
  const [txLimit, setTxLimit] = useState(20) // Show only 20 transactions initially

  // Payment panel
  const [showPayment, setShowPayment] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payMode, setPayMode] = useState('cash')
  const [payDate, setPayDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [payNote, setPayNote] = useState('')
  const [payLoading, setPayLoading] = useState(false)
  const [paymentHistory, setPaymentHistory] = useState([])
  const [loadedPaymentHistoryKey, setLoadedPaymentHistoryKey] = useState('')
  const handledUserRequest = useRef('')
  const isPaymentHistory = searchParams.get('view') === 'payments'
  const paymentHistoryKey = `${searchParams.get('role') || 'consumer'}:${searchParams.get('date') || 'all'}`
  const paymentHistoryLoading = isPaymentHistory && loadedPaymentHistoryKey !== paymentHistoryKey
  const pendingOnly = searchParams.get('pending') === '1'

  const filteredUsers = users.filter(u =>
    u.role === activeTab && (!pendingOnly || u.pending > 0) &&
    (u.name || '').toLowerCase().includes((search || '').toLowerCase())
  )
  useEffect(() => {
    if (!isPaymentHistory) return
    let active = true
    const date = searchParams.get('date')
    const params = { role: searchParams.get('role') || 'consumer' }
    if (date) {
      params.startDate = date
      params.endDate = date
    }
    API.get('/payment/history', { params })
      .then(res => {
        if (active) {
          setPaymentHistory(res.data.payments || [])
          setLoadedPaymentHistoryKey(paymentHistoryKey)
        }
      })
      .catch(error => {
        console.error(error)
        if (active) {
          setPaymentHistory([])
          setLoadedPaymentHistoryKey(paymentHistoryKey)
        }
      })
    return () => { active = false }
  }, [isPaymentHistory, paymentHistoryKey, searchParams])

  useEffect(() => {
    const userId = searchParams.get('userId')
    if (!userId || !users.length) return
    const recordPayment = searchParams.get('recordPayment') === '1'
    const requestKey = `${userId}:${recordPayment}`
    if (handledUserRequest.current === requestKey) return
    const user = users.find(item => item._id === userId)
    if (!user) return
    handledUserRequest.current = requestKey
    API.get(`/user/ledger/${user._id}`)
      .then(res => {
        setActiveTab(user.role)
        setSelectedUser(user)
        setLedgerData(res.data)
        setShowPayment(recordPayment)
      })
      .catch(error => console.error(error))
      .finally(() => setLoading(false))
  }, [searchParams, users])

  const fetchLedger = async (user) => {
    setSelectedUser(user)
    setLedgerData(null)
    setLoading(true)
    setShowPayment(false)
    setTxLimit(20) // Reset limit on new user
    try {
      const res = await API.get(`/user/ledger/${user._id}`)
      setLedgerData(res.data)
    } catch(e) {
      console.error(e)
    }
    setLoading(false)
  }

  const handleAddPayment = async () => {
    if (!payAmount || payLoading) return
    setPayLoading(true)
    try {
      await API.post('/payment/add', {
        personId: selectedUser._id,
        amount: Number(payAmount),
        mode: payMode,
        date: payDate ? new Date(`${payDate}T12:00:00`).toISOString() : undefined,
        note: payNote
      })
      setPayAmount('')
      setPayNote('')
      setShowPayment(false)
      // Refresh ledger
      const res = await API.get(`/user/ledger/${selectedUser._id}`)
      setLedgerData(res.data)
      await fetchUsers()
    } catch(e) {
      console.error(e)
      alert('Failed to add payment')
    }
    setPayLoading(false)
  }

  const handleClearDues = async () => {
    if (!window.confirm(`Clear all dues for ${selectedUser.name}?`)) return
    setPayLoading(true)
    try {
      const res = await API.post(`/payment/clear/${selectedUser._id}`, { mode: payMode })
      alert(`Cleared ₹${res.data.clearedAmount} dues for ${selectedUser.name}`)
      const r2 = await API.get(`/user/ledger/${selectedUser._id}`)
      setLedgerData(r2.data)
      setShowPayment(false)
    } catch(e) {
      console.error(e)
      alert('Failed to clear dues')
    }
    setPayLoading(false)
  }

  const handleWhatsApp = () => {
    if (!ledgerData || !selectedUser) return
    const pending = ledgerData.pendingAmount
    if (pending <= 0) return alert('No pending dues for this user.')

    let msg = `✨ *नमस्ते / Hello ${selectedUser.name}!* ✨\n\n`
    msg += `Your dairy ledger has been updated. 🐄🥛\n\n`
    msg += `📊 *Summary:* \n`
    ;(ledgerData.productBreakdown || []).forEach(p => {
      msg += `▫️ ${p.productName}: ${p.totalQuantity} ${p.unit} → ₹${p.totalAmount}\n`
    })
    msg += `\n💵 *Total: ₹${ledgerData.totalTransactionsAmount}*`
    msg += `\n💳 *Paid: ₹${ledgerData.totalPaymentsAmount}*`
    msg += `\n📍 *Pending: ₹${pending}*`
    
    if (selectedUser.role === 'consumer') {
      const upiId = (admin?.upiId || '').trim()
      if (upiId) {
        msg += `\n\n🙏 Please clear your dues using UPI:\n👉 *${upiId}*\n\nThank you! 😊`
      } else {
        msg += `\n\nPlease configure your UPI ID in Manage before requesting payment. Thank you! 😊`
      }
    } else {
      msg += `\n\n✨ We will process your payment soon. Thank you! 🤝`
    }

    const encoded = encodeURIComponent(msg)
    window.location.href = `https://wa.me/91${selectedUser.phone}?text=${encoded}`
  }

  const handleSendReminders = async () => {
    try {
      const res = await API.post('/reminder/send')
      const { reminders } = res.data
      if (reminders.length === 0) return alert('No pending dues for any user.')
      // Open WhatsApp for first pending user
      const first = reminders[0]
      const encoded = encodeURIComponent(first.message)
      window.location.href = `https://wa.me/91${first.phone}?text=${encoded}`
    } catch {
      alert('Failed to send reminders')
    }
  }

  // Format date
  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const fmtDateTime = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <div className="flex-1 overflow-y-auto pb-28 p-4">
        <div className="mb-6 mt-2 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-slate-800">Ledger</h1>
          {!selectedUser && !isPaymentHistory && (
            <button
              onClick={handleSendReminders}
              className="bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-sm active:bg-emerald-700"
            >
              <MessageCircle size={14}/> Send All Reminders
            </button>
          )}
        </div>

        {!selectedUser ? (
          <div className="space-y-4">
            {isPaymentHistory ? (
              <section className="space-y-3">
                <button type="button" onClick={() => navigate('/ledger')} className="text-emerald-700 font-bold text-sm">← Back to Ledgers</button>
                <div className="flex justify-between items-center">
                  <h2 className="font-bold text-slate-800">{searchParams.get('date') ? 'Payments Today' : 'Payment History'}</h2>
                  <span className="text-xs font-bold text-slate-500">{paymentHistory.length} records</span>
                </div>
                {paymentHistoryLoading && <div className="space-y-2 animate-pulse">{[1, 2, 3].map(item => <div key={item} className="h-16 bg-white rounded-xl" />)}</div>}
                {!paymentHistoryLoading && paymentHistory.map(payment => (
                  <button
                    type="button"
                    key={payment._id}
                    onClick={() => payment.personId?._id && fetchLedger(users.find(user => user._id === payment.personId._id) || payment.personId)}
                    className="w-full bg-white p-4 rounded-xl border border-slate-100 flex justify-between items-start text-left active:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-800 truncate">{payment.personId?.name || 'Unknown user'}</span>
                      <span className="block text-xs text-slate-500 capitalize">{payment.mode} · {payment.personId?.role || 'user'} · {fmtDateTime(payment.date)}</span>
                      {payment.note && <span className="block text-xs text-slate-400 mt-1">{payment.note}</span>}
                    </span>
                    <span className="font-black text-emerald-700 whitespace-nowrap ml-3">₹{payment.amount}</span>
                  </button>
                ))}
                {!paymentHistoryLoading && paymentHistory.length === 0 && <p className="text-center text-slate-400 py-10 text-sm">No payment records found.</p>}
              </section>
            ) : (
              <>
            <div className="flex bg-slate-200/50 p-1 rounded-xl">
              <button
                onClick={() => { setActiveTab('consumer'); setSearch(''); }}
                className={`flex-1 py-1.5 rounded-lg font-bold text-sm transition-all ${activeTab==='consumer' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
              >
                Consumers
              </button>
              <button
                onClick={() => { setActiveTab('seller'); setSearch(''); }}
                className={`flex-1 py-1.5 rounded-lg font-bold text-sm transition-all ${activeTab==='seller' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
              >
                Sellers
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
              <input
                type="text"
                placeholder={`Search ${activeTab} ledger...`}
                className="w-full bg-white border border-slate-200 rounded-xl py-2 pl-10 pr-4 outline-none focus:border-emerald-500 font-medium text-sm shadow-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              {filteredUsers.map(u => (
                <div
                  key={u._id}
                  onClick={() => fetchLedger(u)}
                  className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4 active:scale-95 transition-transform"
                >
                  <div className="bg-slate-100 p-3 rounded-full text-slate-500">
                    <User size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{u.name}</p>
                    <p className="text-xs text-slate-400">{u.phone}</p>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <div className={`w-2 h-2 rounded-full ${u.pending > 0 ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]'}`}></div>
                    <div className="flex flex-col">
                      <p className={`text-sm font-black ${u.pending > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        ₹{Math.abs(u.pending || 0)}
                      </p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                        {activeTab === 'seller' ? (u.pending > 0 ? 'You Owe' : u.pending < 0 ? 'Advance' : 'Settled') : 'Pending'}
                      </p>
                    </div>
                  </div>

                </div>
              ))}
              {filteredUsers.length === 0 && (
                <div className="text-center text-slate-400 py-10 text-sm">No {activeTab}s found.</div>
              )}
            </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col space-y-4">
            <button
              onClick={() => setSelectedUser(null)}
              className="text-emerald-600 font-semibold w-max flex items-center gap-1 hover:bg-emerald-50 px-2 py-1 rounded-lg transition-colors"
            >
              ← Back to List
            </button>

            {/* User header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">{selectedUser.name}</h2>
                  <p className="text-slate-500 flex items-center gap-1 mt-1 text-sm font-medium">
                    <Phone size={14}/> {selectedUser.phone}
                  </p>
                </div>
                <span className="text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md tracking-wider">
                  {selectedUser.role}
                </span>
              </div>
            </div>

            {/* Summary cards */}
            {loading && <div className="text-center py-8 text-slate-400 font-medium italic">Loading details...</div>}

            {ledgerData && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-white p-3 rounded-2xl border border-slate-100 text-center shadow-sm">
                    <p className="text-slate-400 text-[10px] font-bold uppercase tracking-tight">{selectedUser.role === 'seller' ? 'Total Purchases' : 'Total'}</p>
                    <p className="text-base font-black text-slate-700">₹{ledgerData.totalTransactionsAmount}</p>
                  </div>
                  <div className="bg-white p-3 rounded-2xl border border-emerald-100 text-center shadow-sm">
                    <p className="text-emerald-500 text-[10px] font-bold uppercase tracking-tight">{selectedUser.role === 'seller' ? 'Total Paid' : 'Paid'}</p>
                    <p className="text-base font-black text-emerald-700">₹{ledgerData.totalPaymentsAmount}</p>
                  </div>
                  <div className={`p-3 rounded-2xl border text-center shadow-sm ${ledgerData.pendingAmount > 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-tight ${ledgerData.pendingAmount > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                      {selectedUser.role === 'seller'
                        ? ledgerData.pendingAmount > 0 ? 'You Owe' : ledgerData.pendingAmount < 0 ? 'Advance/Credit' : 'Settled'
                        : 'Due'}
                    </p>
                    <p className={`text-base font-black ${ledgerData.pendingAmount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      ₹{Math.abs(ledgerData.pendingAmount)}
                    </p>
                  </div>
                </div>

                {/* Product breakdown */}
                {ledgerData.productBreakdown?.length > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-50 bg-slate-50/50">
                      <h3 className="font-bold text-slate-600 text-xs uppercase tracking-wider">📦 Product Summary</h3>
                    </div>
                    <div className="divide-y divide-slate-50">
                      {ledgerData.productBreakdown.map((p, i) => (
                        <div key={i} className="px-4 py-3 flex justify-between items-center">
                          <div>
                            <p className="font-bold text-slate-700 text-sm">{p.productName}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">{p.totalQuantity} {p.unit}</p>
                          </div>
                          <p className="font-black text-emerald-600">₹{p.totalAmount}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Payment Panel */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-md overflow-hidden">
                  <button
                    onClick={() => setShowPayment(!showPayment)}
                    className="w-full px-4 py-4 flex justify-between items-center bg-slate-800 text-white transition-all active:bg-slate-900"
                  >
                    <span className="font-bold text-sm flex items-center gap-2">
                      <CreditCard size={18}/> Record Payment
                    </span>
                    {showPayment ? <ChevronUp size={20}/> : <ChevronDown size={20}/>}
                  </button>

                  {showPayment && (
                    <div className="p-4 space-y-4 bg-white border-t border-slate-100 animate-in slide-in-from-top-2 duration-200">
                      {/* Quick amounts */}
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { amount: 100, label: '+100' },
                          { amount: 200, label: '+200' },
                          { amount: 500, label: '+500' },
                          ...(ledgerData.pendingAmount > 0 ? [{ amount: ledgerData.pendingAmount, label: 'Full' }] : [])
                        ].map(({ amount, label }) => (
                          <button
                            key={label}
                            onClick={() => setPayAmount(String(amount))}
                            className={`py-2 rounded-xl font-bold text-xs border transition-all ${payAmount === String(amount) ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 active:bg-slate-50'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="relative">
                        <span className="absolute left-4 top-3.5 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          placeholder="0.00"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-4 py-3 font-black text-xl outline-none focus:border-emerald-500 focus:bg-white transition-all"
                          value={payAmount}
                          onChange={e => setPayAmount(e.target.value)}
                        />
                      </div>

                      <label className="block text-xs font-bold text-slate-500">
                        Payment date
                        <input type="date" max={new Date().toLocaleDateString('en-CA')} value={payDate} onChange={event => setPayDate(event.target.value)} className="mt-1 w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700" />
                      </label>
                      <input type="text" maxLength={200} placeholder="Optional payment note" value={payNote} onChange={event => setPayNote(event.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700" />

                      {/* Mode */}
                      <div className="flex gap-2 p-1 bg-slate-100 rounded-xl">
                        {['cash', 'upi'].map(m => (
                          <button
                            key={m}
                            onClick={() => setPayMode(m)}
                            className={`flex-1 py-2 rounded-lg font-bold text-xs capitalize transition-all ${payMode === m ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}
                          >
                            {m === 'cash' ? '💵 Cash' : '📱 UPI'}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col gap-2 pt-2">
                        <button
                          onClick={handleAddPayment}
                          disabled={!payAmount || payLoading}
                          className="w-full bg-emerald-600 text-white font-bold py-4 rounded-xl shadow-lg disabled:opacity-50 active:scale-[0.98] transition-all"
                        >
                          {payLoading ? 'Saving...' : '✓ Add Payment'}
                        </button>
                        {ledgerData.pendingAmount > 0 && (
                          <button
                            onClick={handleClearDues}
                            disabled={payLoading}
                            className="w-full bg-slate-100 text-rose-600 font-bold py-3 rounded-xl disabled:opacity-50 active:bg-rose-50 transition-colors text-xs"
                          >
                            Clear Full Dues
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Transactions */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-600 text-xs uppercase tracking-wider flex items-center gap-2">
                      <FileText size={14}/> Recent Activity
                    </h3>
                    <button
                      onClick={() => setSortOrder(prev => prev === 'date' ? 'amount' : 'date')}
                      className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg uppercase tracking-tight"
                    >
                      Sort: {sortOrder === 'date' ? 'By Date' : 'By Amount'}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {(ledgerData.transactions || []).slice().sort((a, b) => {
                      if (sortOrder === 'amount') {
                        return b.items.reduce((s,i) => s+i.total, 0) - a.items.reduce((s,i) => s+i.total, 0)
                      }
                      return new Date(b.date) - new Date(a.date)
                    }).slice(0, txLimit).map(t => (
                      <div key={t._id} className="px-4 py-3 flex justify-between items-start hover:bg-slate-50/50 transition-colors">
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-700 text-sm capitalize flex items-center gap-1.5">
                            {t.type === 'delivery' ? <span className="text-blue-500 text-[10px]">●</span> : <span className="text-emerald-500 text-[10px]">●</span>}
                            {t.type}
                          </p>
                          <p className="text-[10px] text-slate-400 font-bold mt-0.5">{fmtDate(t.date)}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {t.items.map((item, i) => (
                              <span key={i} className="text-[9px] font-black bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded border border-slate-100 uppercase">
                                {item.productId?.name || '–'}: {item.quantity} {item.productId?.unit}
                              </span>
                            ))}
                          </div>
                        </div>
                        <p className={`font-black text-sm whitespace-nowrap ml-2 ${t.type === 'collection' ? 'text-blue-600' : 'text-emerald-600'}`}>
                          ₹{t.items.reduce((s,i) => s+i.total, 0)}
                        </p>
                      </div>
                    ))}
                    
                    {ledgerData.transactions?.length > txLimit && (
                      <button 
                        onClick={() => setTxLimit(prev => prev + 50)}
                        className="w-full py-4 text-xs font-black text-emerald-600 bg-slate-50 hover:bg-slate-100 transition-colors uppercase tracking-widest"
                      >
                        Load More ({ledgerData.transactions.length - txLimit})
                      </button>
                    )}

                    {ledgerData.transactions?.length === 0 && (
                      <p className="text-slate-400 text-xs text-center py-10 italic">No activity found.</p>
                    )}
                  </div>
                </div>

                {/* WhatsApp */}
                <button
                  onClick={handleWhatsApp}
                  className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all"
                >
                  <MessageCircle size={20}/> Share Ledger on WhatsApp
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>

  )
}
