import { useState, useEffect } from 'react'
import { Users, Box, Save, Search, User as UserIcon, Trash2, Link as LinkIcon, ShieldCheck, IndianRupee, Clock, LogIn } from 'lucide-react'
import { useStore } from '../store/store'
import API from '../api/api'

export default function Manage() {
  const [activeTab, setActiveTab] = useState('users')
  
  // Adding user state
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('consumer')
  const [userSearch, setUserSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  
  const [editingUserId, setEditingUserId] = useState(null)
  const [editingProdId, setEditingProdId] = useState(null)
  
  // Account update state
  const admin = useStore(state => state.admin)
  const [accName, setAccName] = useState(admin?.name || '')
  const [accPhone, setAccPhone] = useState(admin?.phone || '')
  const [accEmail, setAccEmail] = useState(admin?.email || '')
  const [accPass, setAccPass] = useState('')
  const [accNewPass, setAccNewPass] = useState('')

  // UPI state
  const [accUpi, setAccUpi] = useState(admin?.upiId || '')
  const [upiConfirmPass, setUpiConfirmPass] = useState('')

  // Adding product state
  const [prodName, setProdName] = useState('')
  const [unit, setUnit] = useState('litre')
  const [price, setPrice] = useState('')

  const users = useStore(state => state.users)
  const products = useStore(state => state.products)
  const allAdmins = useStore(state => state.allAdmins)
  const fetchAdmins = useStore(state => state.fetchAdmins)
  const setAdmin = useStore(state => state.updateAdmin)
  const addUserStore = useStore(state => state.addUser)
  const updateUserStore = useStore(state => state.updateUser)
  const removeUserStore = useStore(state => state.removeUser)
  const addProductStore = useStore(state => state.addProduct)
  const updateProductStore = useStore(state => state.updateProduct)
  const removeProductStore = useStore(state => state.removeProduct)
  const logout = useStore(state => state.logout)

  const handleAddUser = async () => {
    if(!name || !phone || isSaving) return;
    setIsSaving(true);
    try {
      if (editingUserId) {
        const res = await API.put(`/user/edit/${editingUserId}`, { name, phone, email, role })
        updateUserStore(res.data.user)
        setEditingUserId(null)
      } else {
        const res = await API.post('/user/add', { name, phone, email, role, language: 'en' })
        addUserStore(res.data.user)
      }
      setName('')
      setPhone('')
      setEmail('')
    } catch(e) { 
      console.error(e)
      alert("Failed to save user.") 
    }
    setIsSaving(false);
  }

  const handleUpdateProfile = async () => {
    if(!accName || !accPhone || !accEmail || isSaving) return;
    if(!accPass) return alert("Enter your current password to save profile changes.");
    setIsSaving(true);
    try {
      const res = await API.put('/auth/profile/update', { 
        id: admin._id, 
        name: accName, 
        phone: accPhone, 
        email: accEmail,
        password: accPass,
        newPassword: accNewPass || undefined
      })
      setAdmin(res.data.admin, res.data.token)
      setAccPass('')
      setAccNewPass('')
      alert("Profile updated successfully!")
    } catch(e) { 
      console.error(e)
      alert(e.message || "Failed to update profile")
    }
    setIsSaving(false);
  }

  const handleUpdateUpi = async () => {
    if(!accUpi || !upiConfirmPass || isSaving) return alert("Please enter UPI ID and your Password to confirm.");
    setIsSaving(true);
    try {
      const res = await API.put('/auth/profile/update', { 
        id: admin._id, 
        upiId: accUpi,
        password: upiConfirmPass
      })
      setAdmin(res.data.admin, res.data.token)
      setUpiConfirmPass('')
      alert("UPI ID updated successfully!")
    } catch(e) { 
      console.error(e)
      alert(e.response?.data?.error || "Failed to update UPI") 
    }
    setIsSaving(false);
  }

  const handleAddProduct = async () => {
    if(!prodName || !price || isSaving) return;
    setIsSaving(true);
    try {
      if (editingProdId) {
        const res = await API.put(`/product/edit/${editingProdId}`, { name: prodName, unit, defaultPrice: Number(price) })
        updateProductStore(res.data.product)
        setEditingProdId(null)
      } else {
        const res = await API.post('/product/add', { name: prodName, unit, defaultPrice: Number(price) })
        addProductStore(res.data.product)
      }
      setProdName('')
      setPrice('')
    } catch(e) { 
      console.error(e)
      alert("Failed to save product.") 
    }
    setIsSaving(false);
  }

  const startEditUser = (u) => {
    setActiveTab('users');
    setEditingUserId(u._id)
    setName(u.name)
    setPhone(u.phone)
    setEmail(u.email || '')
    setRole(u.role)
  }

  const startEditProduct = (p) => {
    setActiveTab('products');
    setEditingProdId(p._id)
    setProdName(p.name)
    setUnit(p.unit)
    setPrice(p.defaultPrice)
  }

  const handleDeleteUser = async (id, e) => {
    e.stopPropagation()
    if(!window.confirm("Are you sure you want to permanently delete this user?")) return;
    try {
      await API.delete(`/user/delete/${id}`)
      removeUserStore(id)
    } catch(err) { alert("Failed to delete") }
  }

  const handleDeleteProduct = async (id, e) => {
    e.stopPropagation()
    if(!window.confirm("Are you sure you want to delete this product?")) return;
    try {
      await API.delete(`/product/delete/${id}`)
      removeProductStore(id)
    } catch(err) { alert("Failed to delete") }
  }

  const formatLastLogin = (dateString) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
    
    if (date.toDateString() === now.toDateString()) return `Today ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    
    const oneDay = 24 * 60 * 60 * 1000;
    if (diff < oneDay * 7) return `${Math.floor(diff/oneDay)}d ago`;
    
    return date.toLocaleDateString();
  }

  const getLoginStatusColor = (dateString) => {
    if (!dateString) return 'bg-slate-300';
    const diff = new Date() - new Date(dateString);
    if (diff < 3600000) return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]';
    if (diff < 86400000) return 'bg-amber-500';
    return 'bg-rose-400';
  }

  const filteredUsers = users.filter(u => u.name.toLowerCase().includes(userSearch.toLowerCase()))

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 overflow-y-auto pb-28 p-4">

      <div className="mb-6 mt-2 flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
        <h1 className="text-2xl font-bold text-slate-800">Management</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <a 
            href="#" 
            onClick={async (e) => {
              e.preventDefault();
              try {
                const res = await API.get('/backup/csv', { responseType: 'blob' });
                const url = window.URL.createObjectURL(new Blob([res.data]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', `dairy_data_${new Date().toISOString().split('T')[0]}.csv`);
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.URL.revokeObjectURL(url);
                alert('CSV downloaded!');
              } catch(err) { alert('Failed to download CSV'); }
            }}
            className="bg-emerald-100 text-emerald-800 px-3 py-2 rounded-xl text-xs font-bold shadow-sm"
          >
            Sheets
          </a>
          <button onClick={logout} className="bg-rose-100 text-rose-700 px-3 py-2 rounded-xl text-xs font-bold shadow-sm">
            Sign out
          </button>
        </div>
      </div>

      <div className="flex bg-slate-200/50 p-1 rounded-xl mb-6">
         <button onClick={() => setActiveTab('users')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-semibold transition-all ${activeTab==='users' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}><Users size={16}/> Users</button>
         <button onClick={() => setActiveTab('products')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-semibold transition-all ${activeTab==='products' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}><Box size={16}/> Products</button>
         <button onClick={() => { setActiveTab('admins'); fetchAdmins(); }} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-semibold transition-all ${activeTab==='admins' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}><ShieldCheck size={16}/> Admin</button>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex-1 overflow-y-auto">
        {activeTab === 'users' && (
          <div className="flex flex-col gap-4">
             <h2 className="font-bold text-slate-800 border-b border-slate-100 pb-2">Save Consumer/Seller</h2>
             <input type="text" className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={name} onChange={e=>setName(e.target.value)} placeholder="Name"/>
             <input type="tel" className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Phone"/>
             <input type="email" className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email (Optional)"/>
             <select className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={role} onChange={e=>setRole(e.target.value)}>
               <option value="consumer">Consumer</option>
               <option value="seller">Seller</option>
             </select>
             <button onClick={handleAddUser} disabled={isSaving} className="bg-emerald-600 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2">
               <Save size={18}/> {isSaving ? "Saving..." : "Save User"}
             </button>
             
             <div className="relative mt-6"><Search className="absolute left-3 top-3 text-slate-400" size={18} /><input type="text" placeholder="Search..." className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 outline-none" value={userSearch} onChange={e=>setUserSearch(e.target.value)}/></div>
             <div className="space-y-2 mt-3">
               {filteredUsers.map(u => (
                 <div key={u._id} className="bg-slate-50 p-3 rounded-xl flex justify-between items-center shadow-sm border border-slate-100">
                    <div>
                        <p className="font-bold text-slate-700 text-sm">{u.name}</p>
                        <p className="text-xs text-slate-400">{u.phone}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => startEditUser(u)} className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg">Edit</button>
                      <button onClick={(e) => handleDeleteUser(u._id, e)} className="text-rose-600 bg-rose-50 p-1.5 rounded-lg"><Trash2 size={16}/></button>
                    </div>
                 </div>
               ))}
             </div>
          </div>
        )}

        {activeTab === 'products' && (
          <div className="flex flex-col gap-4">
             <h2 className="font-bold text-slate-800 border-b border-slate-100 pb-2">Save Product</h2>
             <input type="text" className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={prodName} onChange={e=>setProdName(e.target.value)} placeholder="Product Name"/>
             <input type="number" className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={price} onChange={e=>setPrice(e.target.value)} placeholder="Price"/>
             <select className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none" value={unit} onChange={e=>setUnit(e.target.value)}>
               <option value="litre">Litre (L)</option>
               <option value="kg">Kilogram (Kg)</option>
             </select>
             <button onClick={handleAddProduct} disabled={isSaving} className="bg-emerald-600 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2">
               <Save size={18}/> {isSaving ? "Saving..." : "Save Product"}
             </button>
             <div className="space-y-2 mt-6">
               {products.map(p => (
                 <div key={p._id} className="bg-slate-50 p-3 rounded-xl flex justify-between items-center shadow-sm border border-slate-100">
                   <div><p className="font-bold text-slate-700 text-sm">{p.name}</p><p className="text-xs text-emerald-600 font-bold">₹{p.defaultPrice} / {p.unit}</p></div>
                   <div className="flex gap-2">
                     <button onClick={() => startEditProduct(p)} className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg">Edit</button>
                     <button onClick={(e) => handleDeleteProduct(p._id, e)} className="text-rose-600 bg-rose-50 p-1.5 rounded-lg"><Trash2 size={16}/></button>
                   </div>
                 </div>
               ))}
             </div>
          </div>
        )}

        {activeTab === 'admins' && (
          <div className="flex flex-col gap-8 pb-10">
             {/* Admin Activity Tracking - KEEP THIS */}
             <div>
               <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
                 <ShieldCheck size={18} className="text-emerald-600"/> Administrator Access Log
               </h2>
               <div className="space-y-3">
                  {allAdmins.map(adm => (
                    <div key={adm._id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between items-center">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className="bg-white p-2.5 rounded-full text-slate-400 border border-slate-100 shadow-sm"><UserIcon size={20}/></div>
                          <div className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-slate-50 ${getLoginStatusColor(adm.lastLoginAt)}`}></div>
                        </div>
                        <div>
                          <p className="font-bold text-slate-700 text-sm">{adm.name}</p>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium">
                            <Clock size={10}/> Last Active: {formatLastLogin(adm.lastLoginAt)}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md">ADMIN</span>
                    </div>
                  ))}
               </div>
             </div>

             {/* Profile Update Only */}
             <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
                  <LogIn size={18} className="text-indigo-600"/> Update My Profile
                </h2>
                <div className="space-y-3">
                  <input type="text" className="w-full bg-white border border-slate-200 p-3 rounded-xl outline-none" value={accName} onChange={e=>setAccName(e.target.value)} placeholder="Name"/>
                  <input type="tel" className="w-full bg-white border border-slate-200 p-3 rounded-xl outline-none" value={accPhone} onChange={e=>setAccPhone(e.target.value)} placeholder="Phone"/>
                  <input type="email" className="w-full bg-white border border-slate-200 p-3 rounded-xl outline-none" value={accEmail} onChange={e=>setAccEmail(e.target.value)} placeholder="Email"/>
                  
                  <div className="pt-2 border-t border-slate-200 mt-2">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">
                      Current password required to save profile changes
                      <input type="password" autoComplete="current-password" className="w-full bg-emerald-50 border border-emerald-100 p-3 rounded-xl outline-none mt-2 normal-case" value={accPass} onChange={e=>setAccPass(e.target.value)} placeholder="Current Password"/>
                    </label>
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2 mt-3">Change Password (optional)</p>
                    <input type="password" autoComplete="new-password" className="w-full bg-white border border-slate-200 p-3 rounded-xl outline-none" value={accNewPass} onChange={e=>setAccNewPass(e.target.value)} placeholder="New Password"/>
                  </div>

                  <button onClick={handleUpdateProfile} disabled={isSaving} className="w-full bg-slate-800 text-white font-bold py-3.5 rounded-xl shadow-md mt-4">
                    Save Changes
                  </button>
                </div>
             </div>

             {/* UPI Card */}
             <div className="bg-indigo-50/50 p-5 rounded-3xl border border-indigo-100 shadow-sm">
                <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
                  <IndianRupee size={18} className="text-indigo-600"/> Payment UPI Setting (Public)
                </h2>
                <div className="space-y-3">
                    <input type="text" className="w-full bg-white border border-slate-200 p-3 rounded-xl outline-none font-bold text-indigo-700 text-center" value={accUpi} onChange={e=>setAccUpi(e.target.value)} placeholder="UPI ID (e.g. name@upi)"/>
                    <input type="password" underline="none" className="w-full bg-white border border-slate-200 p-3 rounded-xl outline-none" value={upiConfirmPass} onChange={e=>setUpiConfirmPass(e.target.value)} placeholder="Confirm Password to change UPI"/>
                    <button onClick={handleUpdateUpi} disabled={isSaving} className="w-full bg-indigo-600 text-white font-bold py-3.5 rounded-xl shadow-md">
                       Update UPI ID
                    </button>
                </div>
             </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}


