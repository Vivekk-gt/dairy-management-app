import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, History, CheckCircle2, Calendar, ChevronLeft, X } from 'lucide-react'
import { useStore } from '../store/store'
import API from '../api/api'
import cowIcon from '../assets/cow.png'

export default function EntryPage() {
  const [searchParams] = useSearchParams()
  const users = useStore((state) => state.users)
  const products = useStore((state) => state.products)
  const todaysTransactions = useStore((state) => state.todaysTransactions)
  const fetchToday = useStore((state) => state.fetchTodayTransactions)

  const [activeTab, setActiveTab] = useState('consumer')
  const [search, setSearch] = useState('')
  const [selectedUser, setSelectedUser] = useState(null)

  const getLocalDateString = (date = new Date()) => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const today = getLocalDateString()
  const [entryDate, setEntryDate] = useState(() => {
    const requestedDate = searchParams.get('date')
    return requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate <= today
      ? requestedDate
      : today
  })
  const isToday = entryDate === today

  // Date history panel
  const [showDatePanel, setShowDatePanel] = useState(() => searchParams.get('history') === '1')
  const [activeDates, setActiveDates] = useState([])
  const [dateEntries, setDateEntries] = useState([]) // entries for a viewed date

  // Modal state
  const [activeProduct, setActiveProduct] = useState(null)
  const [qty, setQty] = useState('')

  // Fetch ticks whenever entryDate changes
  useEffect(() => {
    fetchToday(entryDate)
    if (searchParams.get('history') === '1') {
      API.get(`/transaction/date/${entryDate}`)
        .then(res => setDateEntries(res.data.transactions || []))
        .catch(error => { console.error(error); setDateEntries([]) })
    }
    
    // Auto-save/Draft recovery
    const draft = localStorage.getItem('entry_draft')
    if (draft) {
      let parsed
      try {
        parsed = JSON.parse(draft)
      } catch {
        localStorage.removeItem('entry_draft')
      }
      if (parsed?.date === entryDate && parsed.userId) {
        const user = users.find(u => u._id === parsed.userId)
        if (user) {
          setSelectedUser(user)
          setQty(parsed.qty || '')
          if (parsed.productId) {
            const prod = products.find(p => p._id === parsed.productId)
            if (prod) setActiveProduct(prod)
          }
        }
      }
    }
  }, [entryDate, users, products, searchParams, fetchToday])

  // Save draft whenever state changes
  useEffect(() => {
    if (selectedUser) {
      localStorage.setItem('entry_draft', JSON.stringify({
        userId: selectedUser._id,
        productId: activeProduct?._id,
        qty: qty,
        date: entryDate
      }))
    } else {
      localStorage.removeItem('entry_draft')
    }
  }, [selectedUser, activeProduct, qty, entryDate])

  // Fetch active dates when panel opens
  useEffect(() => {
    if (showDatePanel) {
      API.get('/transaction/active-dates').then(r => {
        setActiveDates(r.data.dates || [])
      }).catch(console.error)
    }
  }, [showDatePanel])

  // When a date is selected from history, load its entries
  const loadDateEntries = async (dateStr) => {
    try {
      const res = await API.get(`/transaction/date/${dateStr}`)
      setDateEntries(res.data.transactions || [])
    } catch (e) {
      console.error(e)
      setDateEntries([])
    }
  }

  const handlePickDate = (dateStr) => {
    setEntryDate(dateStr)
    loadDateEntries(dateStr)
    setShowDatePanel(false)
  }

  const filteredUsers = users.filter(u =>
    u.role === activeTab && (u.name || '').toLowerCase().includes((search || '').toLowerCase())
  )

  const handleSelectUser = (u) => {
    setSelectedUser(u)
    if (products.length > 0) setActiveProduct(products[0])
  }

  const handleQuickEntry = (q) => {
    setQty(q.toString())
  }

  const adjustQty = (amount) => {
    const current = parseFloat(qty) || 0
    const next = Math.max(0, current + amount)
    setQty(next.toString())
  }

  const handleRepeatYesterday = async () => {
    try {
      const res = await API.get(`/transaction/${selectedUser._id}`)
      if (res.data.transactions && res.data.transactions.length > 0) {
        const lastTx = res.data.transactions[0]
        if (lastTx.items && lastTx.items.length > 0) {
          const item = lastTx.items[0]
          const prod = products.find(p => p._id === item.productId)
          if (prod) setActiveProduct(prod)
          setQty(item.quantity.toString())
        }
      } else {
        alert("No previous transactions found for this user.")
      }
    } catch (e) {
      console.error(e)
      alert("Could not fetch previous entry.")
    }
  }

  // Track saved items for current user session
  const [savedItems, setSavedItems] = useState([])
  const [showSavedFlash, setShowSavedFlash] = useState(false)

  const [submitting, setSubmitting] = useState(false)

  const submitTransaction = async () => {
    if (!qty || !activeProduct || !selectedUser || submitting) return

    setSubmitting(true)
    const customPrice = selectedUser.customPrices?.[activeProduct._id]
    const finalPrice = customPrice || activeProduct.defaultPrice

    try {
      await API.post('/transaction/add', {
        personId: selectedUser._id,
        type: activeTab === 'seller' ? 'collection' : 'delivery',
        date: new Date(`${entryDate}T12:00:00`).toISOString(),
        items: [{
          productId: activeProduct._id,
          quantity: Number(qty),
          price: finalPrice
        }]
      })

      // Show "Saved ✓" flash — DON'T jump to next user
      setSavedItems(prev => [...prev, { product: activeProduct.name, qty: Number(qty), price: finalPrice }])
      setShowSavedFlash(true)
      setQty('')
      setTimeout(() => setShowSavedFlash(false), 1500)

      fetchToday(entryDate)
    } catch (e) {
      console.error(e)
      alert(e instanceof Error ? e.message : "Failed to save entry. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }


  const handleNextUser = () => {
    const currentIndex = filteredUsers.findIndex(u => u._id === selectedUser._id)
    setQty('')
    setSavedItems([])
    if (currentIndex !== -1 && currentIndex < filteredUsers.length - 1) {
      setSelectedUser(filteredUsers[currentIndex + 1])
      if (products.length > 0) setActiveProduct(products[0])
    } else {
      setSelectedUser(null)
    }
  }

  const handleCloseModal = () => {
    setSelectedUser(null)
    setSavedItems([])
    setQty('')
  }

  // Helper: look up product name by ID
  const getProductName = (prodId) => {
    const p = products.find(prod => prod._id === prodId)
    return p ? p.name : 'Unknown'
  }

  // Helper: look up user name by ID
  // Format date for display
  const formatDate = (dateStr) => {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 overflow-y-auto pb-28 p-4">

      {/* Header */}
      <div className="flex justify-between items-center mb-4 mt-2">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-800">Quick Entry</h1>
          <img src={cowIcon} alt="Cow" className="w-8 h-8 object-contain drop-shadow-sm" />
        </div>
        <button
          onClick={() => setShowDatePanel(!showDatePanel)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold shadow-sm border transition-colors cursor-pointer ${isToday
            ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200'
            : 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200'
          }`}
        >
          <Calendar size={14} />
          {isToday ? 'Today' : formatDate(entryDate)}
        </button>
      </div>

      {/* Date History Panel */}
      {showDatePanel && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg mb-4 overflow-hidden animate-in fade-in duration-200">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2">
              <Calendar size={16} /> Entry History — Pick a Date
            </h3>
            <button onClick={() => setShowDatePanel(false)} className="text-slate-400 hover:text-slate-600">
              <X size={18} />
            </button>
          </div>

          {/* Date picker */}
          <div className="p-3 border-b border-slate-100 space-y-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide" htmlFor="back-date">
              Enter data for a previous date
            </label>
            <input
              id="back-date"
              type="date"
              max={today}
              value={entryDate}
              onChange={(e) => {
                if (e.target.value && e.target.value <= today) {
                  handlePickDate(e.target.value)
                }
              }}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
            <button
              onClick={() => handlePickDate(today)}
              className={`w-full py-2.5 rounded-xl font-bold text-sm transition-all ${entryDate === today
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              Today — {formatDate(today)}
            </button>
          </div>

          {/* Scrollable date list */}
          <div className="max-h-60 overflow-y-auto p-3 space-y-1.5">
            {activeDates.length === 0 && (
              <p className="text-slate-400 text-sm text-center py-4">No previous entries found.</p>
            )}
            {activeDates.map(dateStr => (
              <button
                key={dateStr}
                onClick={() => handlePickDate(dateStr)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all flex justify-between items-center ${entryDate === dateStr
                  ? 'bg-emerald-50 border-2 border-emerald-300 text-emerald-800'
                  : 'bg-slate-50 border border-slate-100 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{formatDate(dateStr)}</span>
                {entryDate === dateStr && <CheckCircle2 size={16} className="text-emerald-500" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Show saved entries for the selected date */}
      {(!isToday || searchParams.get('history') === '1') && dateEntries.length > 0 && !showDatePanel && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-amber-800 text-sm">
              📋 Saved entries for {formatDate(entryDate)}
            </h3>
            <span className="text-xs font-bold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
              {dateEntries.length} entries
            </span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {dateEntries.map(t => (
              <div key={t._id} className="bg-white p-2.5 rounded-xl flex justify-between items-center text-sm border border-amber-100">
                <div>
                  <span className="font-bold text-slate-700">{t.personId?.name || 'Unknown'}</span>
                  <span className="text-slate-400 text-xs ml-2 capitalize">{t.type}</span>
                </div>
                <div className="text-right">
                  {t.items.map((item, i) => (
                    <span key={i} className="text-emerald-700 font-bold text-xs">
                      {item.productId?.name || 'Product'}: {item.quantity} × ₹{item.price} = ₹{item.total}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Non-today info bar */}
      {(!isToday || searchParams.get('history') === '1') && dateEntries.length === 0 && !showDatePanel && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-4 text-center">
          <p className="text-slate-500 text-sm font-medium">No entries saved for {formatDate(entryDate)}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex bg-slate-200/50 p-1 rounded-xl mb-4">
        <button
          onClick={() => { setActiveTab('consumer'); setSearch(''); }}
          className={`flex-1 py-1.5 rounded-lg font-bold text-sm transition-all ${activeTab === 'consumer' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
        >
          Consumers
        </button>
        <button
          onClick={() => { setActiveTab('seller'); setSearch(''); }}
          className={`flex-1 py-1.5 rounded-lg font-bold text-sm transition-all ${activeTab === 'seller' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
        >
          Sellers
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
        <input
          type="text"
          placeholder={`Search ${activeTab}s...`}
          className="w-full bg-white border border-slate-200 rounded-xl py-2 pl-10 pr-4 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all font-medium text-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* User list */}
      <div className="flex-1 overflow-y-auto space-y-2 pb-6">
        {filteredUsers.map(u => {
          // Find this specific user's transactions for the selected date
          const userTransactions = (todaysTransactions || []).filter(t => {
            const tPersonId = t.personId?._id || t.personId;
            return tPersonId?.toString() === u._id?.toString();
          });
          const isCompletedToday = userTransactions.length > 0;

          // Build a short summary of what was saved
          let savedSummary = '';
          if (isCompletedToday) {
            const parts = [];
            userTransactions.forEach(t => {
              t.items.forEach(item => {
                const prodName = item.productId?.name || getProductName(item.productId);
                parts.push(`${prodName}: ${item.quantity}`);
              });
            });
            savedSummary = parts.join(', ');
          }

          return (
            <div
              key={u._id}
              onClick={() => handleSelectUser(u)}
              className={`bg-white p-4 rounded-2xl shadow-sm border flex justify-between items-center active:scale-95 transition-transform ${isCompletedToday ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-100'}`}
            >
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-800 text-lg flex items-center gap-2">
                  {u.name}
                  {isCompletedToday && <CheckCircle2 size={16} className="text-emerald-500" />}
                </p>
                {isCompletedToday ? (
                  <p className="text-xs text-emerald-600 font-medium truncate">✅ {savedSummary}</p>
                ) : (
                  <p className="text-sm text-slate-400">Pending</p>
                )}
              </div>
              <div className={`p-2 rounded-full shrink-0 ${isCompletedToday ? 'bg-emerald-100 text-emerald-500' : 'bg-slate-50 text-slate-300'}`}>
                <CheckCircle2 size={24} />
              </div>
            </div>
          )
        })}
        {filteredUsers.length === 0 && (
          <div className="text-center text-slate-400 py-10 text-sm">No {activeTab}s found.</div>
        )}
      </div>

      {/* Bottom Sheet Modal for Entry */}
      {selectedUser && (
        <div className="absolute inset-0 bg-black/40 z-50 flex items-end">
          <div className="bg-white w-full rounded-t-3xl p-5 pb-8 relative flex flex-col gap-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            
            {/* Saved flash */}
            {showSavedFlash && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-emerald-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg z-10 animate-bounce">
                ✓ Saved!
              </div>
            )}

            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold text-slate-800">{selectedUser.name}</h2>
                <p className="text-xs text-emerald-600 font-bold uppercase tracking-wider">
                  {activeTab === 'seller' ? 'Collecting' : 'Delivering'}
                  {!isToday && <span className="ml-2 text-amber-600">({formatDate(entryDate)})</span>}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="w-8 h-8 bg-rose-100 rounded-full flex items-center justify-center font-bold text-rose-500"
              >
                ✕
              </button>
            </div>

            {/* Saved items summary for this session */}
            {savedItems.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <p className="text-xs font-bold text-emerald-700 uppercase mb-1.5">Saved for {selectedUser.name}:</p>
                <div className="flex flex-wrap gap-2">
                  {savedItems.map((item, i) => (
                    <span key={i} className="bg-white text-emerald-700 text-xs font-bold px-2 py-1 rounded-lg border border-emerald-200">
                      {item.product}: {item.qty} × ₹{item.price}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Product Selector */}
            <div>
              <label className="text-xs font-bold text-slate-500 mb-2 block uppercase tracking-wide">Select Product</label>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                {products.map(p => (
                  <button
                    key={p._id}
                    onClick={() => setActiveProduct(p)}
                    className={`px-4 py-2 rounded-xl whitespace-nowrap text-sm font-bold transition-all ${activeProduct?._id === p._id ? 'bg-emerald-500 text-white shadow-md' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity quick buttons */}
            {activeProduct && (
              <div>
                <label className="text-xs font-bold text-slate-500 mb-2 block uppercase tracking-wide">Quantity ({activeProduct.unit})</label>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {[0.25, 0.5, 1, 1.5, 2, 3].map(q => (
                    <button
                      key={q}
                      onClick={() => handleQuickEntry(q)}
                      className={`py-4 rounded-xl font-bold text-lg transition-all ${qty === q.toString() ? 'bg-emerald-100 border-2 border-emerald-500 text-emerald-700' : 'bg-slate-50 border-2 border-slate-100 text-slate-700 active:bg-slate-200'}`}
                    >
                      {q} {activeProduct.unit === 'litre' ? 'L' : 'Kg'}
                    </button>
                  ))}
                </div>

                <div className="flex gap-3">
                  <div className="flex-1 flex bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                    <button 
                      onClick={() => adjustQty(-0.5)}
                      className="px-4 text-slate-500 font-bold border-r border-slate-200 active:bg-slate-200"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      placeholder="Qty"
                      className="w-full bg-transparent px-2 font-bold text-center outline-none"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                    />
                    <button 
                      onClick={() => adjustQty(0.5)}
                      className="px-4 text-slate-500 font-bold border-l border-slate-200 active:bg-slate-200"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={submitTransaction}
                    disabled={!qty || submitting}
                    className="bg-emerald-600 active:bg-emerald-700 disabled:opacity-50 text-white font-bold py-4 px-8 rounded-xl shadow-lg transition-all min-w-[100px]"
                  >
                    {submitting ? '...' : 'SAVE'}
                  </button>

                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3 mt-1">
              <button
                onClick={handleRepeatYesterday}
                className="flex-1 flex items-center justify-center gap-2 text-emerald-600 font-semibold py-3 bg-emerald-50 rounded-xl active:bg-emerald-100 transition-colors text-sm"
              >
                <History size={16} /> Repeat Yesterday
              </button>
              <button
                onClick={handleNextUser}
                className="flex-1 flex items-center justify-center gap-2 text-white font-bold py-3 bg-blue-600 rounded-xl active:bg-blue-700 shadow-md transition-all text-sm"
              >
                Next → {filteredUsers.findIndex(u => u._id === selectedUser._id) + 1}/{filteredUsers.length}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  )
}

