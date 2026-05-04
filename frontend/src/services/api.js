import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

API.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const login = (username, password) => API.post('/login', { username, password });
export const register = (data) => API.post('/register', data);
export const getMe = () => API.get('/me');

export const getCategories = () => API.get('/categories');
export const getProducts = (params) => API.get('/products', { params });
export const getProduct = (id) => API.get(`/products/${id}`);
export const getCampaigns = () => API.get('/campaigns');
export const getBundles = () => API.get('/bundles');

export const addToCart = (data) => API.post('/cart/add', data);
export const viewCart = () => API.get('/cart');
export const removeFromCart = (itemId) => API.delete(`/cart/remove/${itemId}`);
export const clearCart = () => API.delete('/cart/clear');
export const applyDiscount = (code) => API.post('/apply-discount', { code });

export const checkAvailability = (data) => API.post('/check-availability', data);
export const creditCheck = (data) => API.post('/credit-check', data);
export const createOrder = (data) => API.post('/create-order', data);
export const getContractSummary = (orderId) => API.get('/contract/summary', { params: { order_id: orderId } });
export const signContract = (orderId) => API.post('/contract/sign', { order_id: orderId });
export const getOrders = () => API.get('/orders');

export const askAI = (query) => API.post('/ai/ask', { query });
export const aiChat = (payload) => API.post('/ai/chat', payload);
export const getAIConfig = () => API.get('/ai/config');

export default API;
