import { create } from 'zustand'
import API from '../api/api'

export const useStore = create((set) => ({
  admin: null,
  token: null,
  allAdmins: [],
  users: [],
  products: [],
  todaysTransactions: [],
  setAdmin: (admin, token) => {
    localStorage.setItem('dairyToken', token)
    set({ admin, token })
  },
  updateAdmin: (admin) => set({ admin }),
  fetchAdmins: async () => {
    try {
      const res = await API.get('/auth/admins')
      set({ allAdmins: res.data.admins })
    } catch (e) {
      console.error(e)
    }
  },
  logout: () => {
    localStorage.removeItem('dairyToken')
    set({ admin: null, token: null, allAdmins: [] })
  },
  fetchUsers: async () => {
    try {
      const res = await API.get('/user/all')
      set({ users: res.data.users })
    } catch (e) {
      console.error(e)
    }
  },
  fetchTodayTransactions: async (dateStr) => {
    try {
      const targetDate = dateStr || new Date().toISOString().split('T')[0]
      const res = await API.get(`/transaction/date/${targetDate}`)
      set({ todaysTransactions: res.data.transactions })
    } catch (e) {
      console.error(e)
    }
  },
  fetchProducts: async () => {
    try {
      const res = await API.get('/product/all')
      set({ products: res.data.products })
    } catch (e) {
      console.error(e)
    }
  },
  addUser: (user) => set(state => ({ users: [...state.users, user] })),
  updateUser: (user) => set(state => ({ users: state.users.map(u => u._id === user._id ? user : u) })),
  removeUser: (id) => set(state => ({ users: state.users.filter(u => u._id !== id) })),
  addProduct: (product) => set(state => ({ products: [...state.products, product] })),
  updateProduct: (product) => set(state => ({ products: state.products.map(p => p._id === product._id ? product : p) })),
  removeProduct: (id) => set(state => ({ products: state.products.filter(p => p._id !== id) }))
}))
