import { useState } from 'react'
import { User, Search, Phone, FileText, MessageCircle, CreditCard, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { useStore } from '../store/store'
import API from '../api/api'

export default function Ledger() {
  const users = useStore((state) => state.users)
  const [activeTab, setActiveTab] = useState('consumer')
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
  const [payLoading, setPayLoading] = useState(false)

  const filteredUsers = users.filter(u =>
    u.role === activeTab && (u.name || '').toLowerCase().includes((search || '').toLowerCase())
  )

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
        mode: payMode
      })
      setPayAmount('')
      setShowPayment(false)
      // Refresh ledger
      const res = await API.get(`/user/ledger/${selectedUser._id}`)
      setLedgerData(res.data)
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
      msg += `\n\n🙏 Please clear your dues using UPI:\n👉 *mivivek05@oksbi*\n\nThank you! 😊`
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
    } catch(e) {
      alert('Failed to send reminders')
    }
  }

  // Format date
  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="mb-4 mt-2 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Ledger</h1>
        {!selectedUser && (
          <button
            onClick={handleSendReminders}
            className="bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-sm active:bg-emerald-700"
          >
            <MessageCircle size={14}/> Send All Reminders
          </button>
        )}
      </div>

      {!selectedUser ? (
        <>
          <div className="flex bg-slate-200/50 p-1 rounded-xl mb-4">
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

          <div className="relative mb-4">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              type="text"
              placeholder={`Search ${activeTab} ledger...`}
              className="w-full bg-white border border-slate-200 rounded-xl py-2 pl-10 pr-4 outline-none focus:border-emerald-500 font-medium text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pb-6">
            {filteredUsers.map(u => (
              <div
                key={u._id}
                onClick={() => fetchLedger(u)}
                className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4 active:scale-95 transition-transform"
              >
                <div className="bg-slate-100 p-3 rounded-full text-slate-500">
                  <User size={20} />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-slate-800">{u.name}</p>
                  <p className="text-xs text-slate-400">{u.phone}</p>
                </div>
                <div className="text-emerald-600 font-bold text-xs bg-emerald-50 px-2 py-1 rounded-lg">View →</div>
              </div>
            ))}
            {filteredUsers.length === 0 && (
              <div className="text-center text-slate-400 py-10 text-sm">No {activeTab}s found.</div>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-col h-full pb-4 overflow-y-auto">
          <button
            onClick={() => setSelectedUser(null)}
            className="text-emerald-600 font-semibold mb-4 w-max flex items-center gap-1"
          >
            ← Back
          </button>

          {/* User header */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm mb-4">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold text-slate-800">{selectedUser.name}</h2>
                <p className="text-slate-500 flex items-center gap-1 mt-1 text-sm">
                  <Phone size={14}/> {selectedUser.phone}
                </p>
              </div>
              <span className="text-xs font-bold uppercase text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md capitalize">
                {selectedUser.role}
              </span>
            </div>
          </div>

          {/* Summary cards */}
          {loading && <div className="text-center py-8 text-slate-400">Loading ledger...</div>}

          {ledgerData && (
            <>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
                  <p className="text-slate-400 text-[10px] font-bold uppercase">Total</p>
                  <p className="text-lg font-black text-slate-700">₹{ledgerData.totalTransactionsAmount}</p>
                </div>
                <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100 text-center">
                  <p className="text-emerald-500 text-[10px] font-bold uppercase">Paid</p>
                  <p className="text-lg font-black text-emerald-700">₹{ledgerData.totalPaymentsAmount}</p>
                </div>
                <div className={`p-3 rounded-xl border text-center ${ledgerData.pendingAmount > 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
                  <p className={`text-[10px] font-bold uppercase ${ledgerData.pendingAmount > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                    {selectedUser.role === 'seller' ? 'We Owe' : 'Pending'}
                  </p>
                  <p className={`text-lg font-black ${ledgerData.pendingAmount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    ₹{Math.abs(ledgerData.pendingAmount)}
                  </p>
                </div>
              </div>

              {/* Product breakdown */}
              {ledgerData.productBreakdown?.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm mb-4 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                    <h3 className="font-bold text-slate-700 text-sm">📦 Product Breakdown</h3>
                  </div>
                  {ledgerData.productBreakdown.map((p, i) => (
                    <div key={i} className="px-4 py-3 border-b border-slate-50 flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-slate-700 text-sm">{p.productName}</p>
                        <p className="text-xs text-slate-400">{p.totalQuantity} {p.unit} total</p>
                      </div>
                      <p className="font-bold text-emerald-700">₹{p.totalAmount}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Payment Panel */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm mb-4 overflow-hidden">
                <button
                  onClick={() => setShowPayment(!showPayment)}
                  className="w-full px-4 py-3 flex justify-between items-center bg-slate-50 border-b border-slate-100"
                >
                  <span className="font-bold text-slate-700 text-sm flex items-center gap-2">
                    <CreditCard size={16}/> Record Payment
                  </span>
                  {showPayment ? <ChevronUp size={16} className="text-slate-400"/> : <ChevronDown size={16} className="text-slate-400"/>}
                </button>

                {showPayment && (
                  <div className="p-4 space-y-3">
                    {/* Quick amounts */}
                    <div className="grid grid-cols-4 gap-2">
                      {[100, 200, 500, ledgerData.pendingAmount].map((amt, i) => (
                        <button
                          key={i}
                          onClick={() => setPayAmount(String(amt))}
                          className={`py-2 rounded-xl font-bold text-sm transition-all ${payAmount === String(amt) ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-700 active:bg-slate-200'}`}
                        >
                          {i === 3 ? 'Full' : `+${amt}`}
                        </button>
                      ))}
                    </div>

                    <input
                      type="number"
                      placeholder="Custom amount..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-lg outline-none focus:border-emerald-500"
                      value={payAmount}
                      onChange={e => setPayAmount(e.target.value)}
                    />

                    {/* Mode */}
                    <div className="flex gap-2">
                      {['cash', 'upi'].map(m => (
                        <button
                          key={m}
                          onClick={() => setPayMode(m)}
                          className={`flex-1 py-2 rounded-xl font-bold text-sm capitalize transition-all ${payMode === m ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                        >
                          {m === 'cash' ? '💵 Cash' : '📱 UPI'}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={handleAddPayment}
                        disabled={!payAmount || payLoading}
                        className="flex-1 bg-emerald-600 text-white font-bold py-3 rounded-xl disabled:opacity-50 active:bg-emerald-700"
                      >
                        {payLoading ? 'Saving...' : '✓ Add Payment'}
                      </button>
                      {ledgerData.pendingAmount > 0 && (
                        <button
                          onClick={handleClearDues}
                          disabled={payLoading}
                          className="flex-1 bg-rose-600 text-white font-bold py-3 rounded-xl disabled:opacity-50 active:bg-rose-700 text-sm"
                        >
                          Clear All Dues
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Transactions */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden mb-4">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                  <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                    <FileText size={16}/> Transactions
                  </h3>
                  <button
                    onClick={() => setSortOrder(prev => prev === 'date' ? 'amount' : 'date')}
                    className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg"
                  >
                    Sort: {sortOrder === 'date' ? 'Date' : 'Amount'}
                  </button>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {(ledgerData.transactions || []).slice().sort((a, b) => {
                    if (sortOrder === 'amount') {
                      return b.items.reduce((s,i) => s+i.total, 0) - a.items.reduce((s,i) => s+i.total, 0)
                    }
                    return new Date(b.date) - new Date(a.date)
                  }).slice(0, txLimit).map(t => (
                    <div key={t._id} className="px-4 py-3 border-b border-slate-50 flex justify-between items-start hover:bg-slate-50 transition-colors">
                      <div className="flex-1">
                        <p className="font-semibold text-slate-700 text-sm capitalize flex items-center gap-1.5">
                          {t.type === 'delivery' ? '📤' : '📥'} {t.type}
                        </p>
                        <p className="text-[10px] text-slate-400 font-medium uppercase">{fmtDate(t.date)}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {t.items.map((item, i) => (
                            <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md border border-slate-200">
                              {item.productId?.name || '–'}: {item.quantity} {item.productId?.unit}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-black text-sm ${t.type === 'collection' ? 'text-blue-600' : 'text-emerald-600'}`}>
                          ₹{t.items.reduce((s,i) => s+i.total, 0)}
                        </p>
                      </div>
                    </div>
                  ))}
                  
                  {ledgerData.transactions?.length > txLimit && (
                    <button 
                      onClick={() => setTxLimit(prev => prev + 50)}
                      className="w-full py-4 text-sm font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition-colors"
                    >
                      Load More History... ({ledgerData.transactions.length - txLimit} left)
                    </button>
                  )}

                  {ledgerData.transactions?.length === 0 && (
                    <p className="text-slate-400 text-sm text-center py-10">No transactions recorded for this period.</p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* WhatsApp */}
          <button
            onClick={handleWhatsApp}
            className="w-full bg-emerald-100 active:bg-emerald-200 text-emerald-800 font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle size={18}/> Send WhatsApp Reminder
          </button>
        </div>
      )}
    </div>
  )
}
