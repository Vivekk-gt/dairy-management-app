import { useState } from 'react'
import API from '../api/api'
import { useStore } from '../store/store'

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  
  const setAdmin = useStore(state => state.setAdmin)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isLogin) {
        const res = await API.post('/auth/login', { email, password })
        setAdmin(res.data.admin, res.data.token)
      } else {
        const res = await API.post('/auth/register', { name, phone, email, password })
        setAdmin(res.data.admin, res.data.token)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed")
    } finally {
      setLoading(false)
    }
  }


  return (
    <div className="h-screen w-full bg-slate-50 flex items-center justify-center p-4">
       <div className="bg-white p-8 rounded-3xl shadow-lg border border-slate-100 max-w-sm w-full">
         <div className="text-center mb-8">
           <h1 className="text-3xl font-black text-emerald-600">DairyApp</h1>
           <p className="text-slate-500 text-sm mt-2 font-medium">Management User Portal</p>
         </div>

         {error && <div className="bg-rose-50 text-rose-600 p-3 rounded-xl text-sm font-bold mb-4">{error}</div>}

         <form onSubmit={handleSubmit} className="flex flex-col gap-4">
           {!isLogin && (
             <>
               <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Dairy Name</label>
                  <input type="text" required className="w-full bg-slate-50 border border-slate-200 mt-1 p-3 rounded-xl outline-none focus:border-emerald-500" value={name} onChange={e=>setName(e.target.value)} />
               </div>
               <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Mobile Number</label>
                  <input type="tel" required className="w-full bg-slate-50 border border-slate-200 mt-1 p-3 rounded-xl outline-none focus:border-emerald-500" value={phone} onChange={e=>setPhone(e.target.value)} />
               </div>
             </>
           )}
           <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Email</label>
              <input type="email" required className="w-full bg-slate-50 border border-slate-200 mt-1 p-3 rounded-xl outline-none focus:border-emerald-500" value={email} onChange={e=>setEmail(e.target.value)} />
           </div>
           <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Password</label>
              <input type="password" required className="w-full bg-slate-50 border border-slate-200 mt-1 p-3 rounded-xl outline-none focus:border-emerald-500" value={password} onChange={e=>setPassword(e.target.value)} />
           </div>

            <button 
              type="submit" 
              disabled={loading}
              className={`mt-4 bg-emerald-600 text-white font-bold py-4 rounded-xl shadow-md active:bg-emerald-700 transition ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {loading ? "Please wait..." : (isLogin ? "Sign In" : "Register")}
            </button>

         </form>

         <p className="text-center mt-6 text-sm text-slate-500">
           {isLogin ? "Don't have an account? " : "Already registered? "}
           <button onClick={() => setIsLogin(!isLogin)} className="text-emerald-600 font-bold hover:underline">
             {isLogin ? "Sign up" : "Sign in"}
           </button>
         </p>
       </div>
    </div>
  )
}
