import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://dairy-management-app.onrender.com/",
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Attach Token
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('dairyToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response Interceptor: User-friendly errors
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.error || error.response?.data?.message || "Something went wrong. Please try again.";
    console.error("API Error:", message);
    return Promise.reject(new Error(message));
  }
);

export default API;

