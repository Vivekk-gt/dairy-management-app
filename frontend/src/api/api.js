import axios from "axios";

const API = axios.create({
  // Use IP for capacitor so it works on phone if connected to same local network. 
  // Let's fallback to localhost for browser dev.
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000",
});

API.interceptors.request.use((req) => {
  const token = localStorage.getItem('dairyToken');
  if (token) {
    req.headers.Authorization = `Bearer ${token}`
  }
  return req;
})

export default API;
