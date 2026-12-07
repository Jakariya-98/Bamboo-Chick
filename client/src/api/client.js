/**
 * Tiny wrapper around fetch. Every API call in the app goes through here.
 * Adds the login token and turns error responses into thrown Errors.
 */
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const TOKEN_KEY = 'bc_token';
// Store the login in *tab-scoped* sessionStorage instead of deleting the
// token on every page reload. Closing the tab still ends the session.
let memoryToken = null;
try {
  memoryToken = sessionStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY); // discard older persistent logins
} catch { /* privacy modes may disable web storage */ }

export const tokenStore = {
  // Persist only in this tab so the admin editor survives refreshes.
  get: () => memoryToken,
  set: (t) => { memoryToken = t; try { sessionStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ } },
  clear: () => { memoryToken = null; try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }
};

let guestToken;
function browserToken() {
  if(guestToken)return guestToken;
  try {guestToken=localStorage.getItem('bc_guest');} catch {}
  if(!/^[a-f0-9]{64}$/.test(guestToken||'')){
    guestToken=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    try {localStorage.setItem('bc_guest',guestToken);} catch {}
  }
  return guestToken;
}
async function request(path, { method = 'GET', body, query, quoteToken } = {}) {
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '')) : '';
  const headers = { 'Content-Type': 'application/json', 'X-Guest-Token':browserToken() };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (quoteToken) headers['X-Quote-Token'] = quoteToken;

  let res;
  try {
    res = await fetch(BASE + path + qs, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function uploadRequest(path, file, fields = {}) {
  const form = new FormData();
  form.append('file', file);
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try { res = await fetch(BASE + path, { method: 'POST', headers, body: form }); }
  catch { throw new Error('Cannot reach the server. Is the API running?'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Upload failed (${res.status})`);
  return data;
}

export const api = {
  // auth
  login: (email, password, role) => request('/auth/login', { method: 'POST', body: { email, password, role } }),
  me: () => request('/auth/me'),
  availability:()=>request('/auth/availability'),
  startCode:body=>request('/auth/otp',{method:'POST',body}),
  verifyCode:(id,body)=>request('/auth/otp/'+id+'/verify',{method:'POST',body}),
  resendCode:id=>request('/auth/otp/'+id+'/resend',{method:'POST'}),
  sendRequest:(id,message,choices)=>request('/products/'+id+'/requests',{method:'POST',body:{message,choices}}),
  requests:()=>request('/seller/requests'),
  reply:(id,message)=>request('/seller/requests/'+id,{method:'PATCH',body:{message}}),
  // buyer customization quotations
  enquiryOptions: () => request('/enquiries/options'),
  estimateEnquiry: (body) => request('/enquiries/estimate', { method: 'POST', body }),
  createEnquiry: (body) => request('/enquiries', { method: 'POST', body }),
  myEnquiries: () => request('/enquiries/my'),
  viewEnquiry: (id, quoteToken) => request(`/enquiries/${id}/view`, { quoteToken }),
  acceptEnquiry: (id, number, quoteToken) => request(`/enquiries/${id}/accept`, { method: 'PATCH', body: { number }, quoteToken }),
  cancelEnquiry: (id, reason, quoteToken) => request(`/enquiries/${id}/cancel`, { method: 'PATCH', body: { reason }, quoteToken }),
  // staff (seller + admin): review, approve (quote), reject and progress customization orders
  allEnquiries: () => request('/enquiries'),
  staffEnquiry: (id) => request(`/enquiries/${id}/staff`),
  sendEnquiryQuote: (id, body) => request(`/enquiries/${id}/quote`, { method: 'PATCH', body }),
  rejectEnquiry: (id, reason) => request(`/enquiries/${id}/reject`, { method: 'PATCH', body: { reason } }),
  setEnquiryStatus: (id, status, cost, reason) => request(`/enquiries/${id}/status`, { method: 'PATCH', body: { status, cost, reason } }),
  enquiryRates: () => request('/enquiries/rates'),
  saveEnquiryRates: (body) => request('/enquiries/rates', { method: 'PUT', body }),
  guestOrders:()=>request('/guest/orders'),
  guestInbox:()=>request('/guest/notifications'),
  readGuest:id=>request('/guest/notifications/'+(id?id+'/read':'read-all'),{method:'PATCH'}),
  decideStaff: (id, decision) => request(`/auth/staff/${id}/decision`, { method: 'PATCH', body: { decision } }),

  // notifications
  notifications: () => request('/notifications'),
  readNotification: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  readAllNotifications: () => request('/notifications/read-all', { method: 'PATCH' }),

  // products
  products: (query) => request('/products', { query }),
  product: (id) => request(`/products/${id}`),
  uploadProductImage: (file) => uploadRequest('/products/images/upload', file),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: data }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  recommend: (answers) => request('/products/recommendations', { method: 'POST', body: answers }),

  // reviews
  productReviews: (productId) => request(`/reviews/product/${productId}`),
  addReview: (productId, data) => request(`/reviews/product/${productId}`, { method: 'POST', body: data }),
  allReviews: () => request('/reviews'),
  setReviewHidden: (id, hidden) => request(`/reviews/${id}/visibility`, { method: 'PATCH', body: { hidden } }),

  // orders
  quote: (data) => request('/orders/quote', { method: 'POST', body: data }),
  placeOrder: (data) => request('/orders', { method: 'POST', body: data }),
  verifyReceipt:body=>request('/orders/verify-receipt',{method:'POST',body}),
  verifiedCancel:body=>request('/orders/verified-cancellation',{method:'POST',body}),
  courierOutcome:(id,body)=>request('/orders/'+id+'/courier-outcome',{method:'PATCH',body}),
  myOrders: () => request('/orders/my'),
  order: (id) => request(`/orders/${id}`),
  guestCancel: (id, reason) => request(`/orders/${id}/guest-cancel`, { method: 'PATCH', body: { reason } }),
  requestCancel: (id, reason) => request(`/orders/${id}/cancel-request`, { method: 'PATCH', body: { reason } }),
  allOrders: (status) => request('/orders', { query: { status } }),
  setOrderStatus: (id, status) => request(`/orders/${id}/status`, { method: 'PATCH', body: { status } }),
  decideCancel: (id, approve) => request(`/orders/${id}/cancel-decision`, { method: 'PATCH', body: { approve } }),

  // About Us public CMS (editable only by administrators)
  about: () => request('/about'),
  updateAbout: (data) => request('/about', { method: 'PUT', body: data }),
  uploadAboutImage: (file) => uploadRequest('/about/upload', file),

  // legacy workshop media and product uploads
  manufacturer: () => request('/manufacturer'),
  deleteManufacturerMedia: (id) => request(`/manufacturer/media/${id}`, { method: 'DELETE' }),
  uploadFile: (file) => uploadRequest('/uploads', file),

  // blogs
  blog: (id) => request(`/blogs/${id}`),
  updateBlog: (id, data) => request(`/blogs/${id}`, { method: 'PUT', body: data }),
  uploadBlogImage: (file) => uploadRequest('/blogs/image', file),
  uploadBlogVideo: (file) => uploadRequest('/blogs/video', file),
  blogs: () => request('/blogs'),
  createBlog: (data) => request('/blogs', { method: 'POST', body: data }),
  deleteBlog: (id) => request(`/blogs/${id}`, { method: 'DELETE' }),

  // settings
  updateHomeSlides: (slides) => request('/settings/home-slider', { method: 'PUT', body: { slides } }),
  updateWhyBamboo: (whyBamboo) => request('/settings/why-bamboo', { method: 'PUT', body: { whyBamboo } }),
  updateImages: (data) => request('/settings/images', { method: 'PUT', body: data }),
  uploadSiteImage: (file) => uploadRequest('/settings/images/upload', file),
  settings: () => request('/settings'),
  updateSettings: (data) => request('/settings', { method: 'PUT', body: data }),

  // reports
  monthlyReport: (month) => request('/reports/monthly', { query: { month } }),
  overview: () => request('/reports/overview'),
  users: () => request('/reports/users')
};
