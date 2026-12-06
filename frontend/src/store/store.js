import { create } from 'zustand'
import API from '../api/api'

// Safely restore from localStorage
const restoreAuth = () => {
  try {
    const auth = localStorage.getItem('dairyAuth')
    if (auth) {
      const parsed = JSON.parse(auth)
      if (parsed?.token && parsed?.user?.email) {
        return { token: parsed.token, admin: parsed.user, companyId: parsed.companyId }
      }
    }

    const token = localStorage.getItem('dairyToken')
    const adminStr = localStorage.getItem('dairyAdmin')
    const admin = adminStr ? JSON.parse(adminStr) : null
    if (token && admin && admin.email) {
      return { token, admin, companyId: admin.email }
    }

    localStorage.removeItem('dairyToken')
    localStorage.removeItem('dairyAdmin')
    localStorage.removeItem('companyId')
    localStorage.removeItem('dairyAuth')
    return { token: null, admin: null, companyId: null }
  } catch {
    localStorage.removeItem('dairyToken')
    localStorage.removeItem('dairyAdmin')
    localStorage.removeItem('companyId')
    localStorage.removeItem('dairyAuth')
    return { token: null, admin: null, companyId: null }
  }
}

const restored = restoreAuth()

export const useStore = create((set) => ({
  admin: restored.admin,
  token: restored.token,
  companyId: restored.companyId,
  isReady: false,
  allAdmins: [],
  users: [],
  products: [],
  todaysTransactions: [],
  monthlyReports: [],
  
  setAdmin: (admin, token) => {
    if (!admin || !token) return
    const normalizedAdmin = { ...admin, email: (admin.email || '').toLowerCase().trim() }
    const authPayload = { token, user: normalizedAdmin, companyId: normalizedAdmin.email }
    localStorage.setItem('dairyToken', token)
    localStorage.setItem('dairyAdmin', JSON.stringify(normalizedAdmin))
    localStorage.setItem('companyId', normalizedAdmin.email)
    localStorage.setItem('dairyAuth', JSON.stringify(authPayload))
    set({ admin: normalizedAdmin, token, companyId: normalizedAdmin.email, isReady: true })
  },
  
  markReady: () => set({ isReady: true }),
  
  updateAdmin: (admin, tokenOverride) => {
    if (!admin) return
    const normalizedAdmin = { ...admin, email: (admin.email || '').toLowerCase().trim() }
    const token = tokenOverride || localStorage.getItem('dairyToken')
    const authPayload = { token, user: normalizedAdmin, companyId: normalizedAdmin.email }
    if (token) localStorage.setItem('dairyToken', token)
    localStorage.setItem('dairyAdmin', JSON.stringify(normalizedAdmin))
    localStorage.setItem('companyId', normalizedAdmin.email)
    localStorage.setItem('dairyAuth', JSON.stringify(authPayload))
    set({ admin: normalizedAdmin, token, companyId: normalizedAdmin.email })
  },
  
  fetchAdmins: async () => {
    try {
      const res = await API.get('/auth/admins')
      set({ allAdmins: res.data.admins || [] })
    } catch (e) {
      console.error('[Store] fetchAdmins failed:', e.message)
    }
  },
  
  logout: () => {
    localStorage.removeItem('dairyToken')
    localStorage.removeItem('dairyAdmin')
    localStorage.removeItem('companyId')
    localStorage.removeItem('dairyAuth')
    set({ admin: null, token: null, companyId: null, isReady: true, allAdmins: [], users: [], products: [], todaysTransactions: [], monthlyReports: [] })
  },
  
  fetchUsers: async () => {
    try {
      const res = await API.get('/user/all')
      set({ users: res.data.users || [] })
    } catch (e) {
      console.error('[Store] fetchUsers failed:', e.message)
    }
  },
  
  fetchTodayTransactions: async (date) => {
    try {
      const query = date ? `?startDate=${encodeURIComponent(date)}&endDate=${encodeURIComponent(date)}` : ''
      const res = await API.get(`/transaction/today${query}`)
      set({ todaysTransactions: res.data.transactions || [] })
    } catch (e) {
      console.error('[Store] fetchTodayTransactions failed:', e.message)
    }
  },
  
  fetchMonthlyReports: async () => {
    try {
      const res = await API.get('/report/monthly')
      set({ monthlyReports: Array.isArray(res.data) ? res.data : [] })
    } catch (e) {
      console.error('[Store] fetchMonthlyReports failed:', e.message)
    }
  },
  
  fetchProducts: async () => {
    try {
      const res = await API.get('/product/all')
      set({ products: res.data.products || [] })
    } catch (e) {
      console.error('[Store] fetchProducts failed:', e.message)
    }
  },
  
  addUser: (user) => set(state => ({ users: [...state.users, user] })),
  updateUser: (user) => set(state => ({ users: state.users.map(u => u._id === user._id ? user : u) })),
  removeUser: (id) => set(state => ({ users: state.users.filter(u => u._id !== id) })),
  addProduct: (product) => set(state => ({ products: [...state.products, product] })),
  updateProduct: (product) => set(state => ({ products: state.products.map(p => p._id === product._id ? product : p) })),
  removeProduct: (id) => set(state => ({ products: state.products.filter(p => p._id !== id) }))
}))
