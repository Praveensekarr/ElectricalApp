// One function per backend endpoint. Components never build URLs or headers themselves.
import { request, tokenStore, API_BASE_URL, ApiError } from './client';

export { describeError, ApiError, tokenStore, AUTH_EXPIRED_EVENT, API_BASE_URL } from './client';

// ---------------------------------------------------------------- public
export const getStoreStatus = (signal) => request('/api/store/status', { signal });

/** params: { category, brand, q, maxPrice, inStockOnly, sort } - all optional. */
export const getProducts = (params, signal) => request('/api/products', { params, signal });
export const getProduct = (id, signal) => request(`/api/products/${encodeURIComponent(id)}`, { signal });
export const getCategories = (signal) => request('/api/products/categories', { signal });
export const getBrands = (signal) => request('/api/products/brands', { signal });

/** items: [{ productId, qty }]. The server returns every price, discount and tax figure. */
export const quoteCart = ({ items, couponCode, buyerGstin }, signal) =>
  request('/api/orders/quote', {
    method: 'POST',
    body: { items, couponCode: couponCode || null, buyerGstin: buyerGstin || null },
    signal
  });

/** payload: { customer: {name, phone, address, gstin}, items, couponCode, fulfillment, clientRequestId, whatsappOptIn, whatsappPhone, paymentMethod } */
export const placeOrder = (payload) => request('/api/orders', { method: 'POST', body: payload });

export const getOrder = (id, token, signal) =>
  request(`/api/orders/${encodeURIComponent(id)}`, { params: { t: token }, signal });

export const getOrderPaymentStatus = (id, token, signal) =>
  request(`/api/orders/${encodeURIComponent(id)}/payment-status`, { params: { t: token }, signal });

export const reportOrderPayment = (id, token, upiReference) =>
  request(`/api/orders/${encodeURIComponent(id)}/report-payment`, {
    method: 'POST',
    params: { t: token },
    body: { upiReference }
  });

export const cancelOrder = (id, token) =>
  request(`/api/orders/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    params: { t: token }
  });

/** PDF invoice download URL (requires private order token ?t=) */
export const getInvoicePdfUrl = (id, token) =>
  `${API_BASE_URL}/api/orders/${encodeURIComponent(id)}/invoice-pdf?t=${encodeURIComponent(token || '')}`;

/** Electrician Booking */
export const createBooking = (payload) => request('/api/bookings', { method: 'POST', body: payload });
export const adminListBookings = (params, signal) => request('/api/admin/bookings', { params, auth: true, signal });
export const adminUpdateBooking = (id, status) =>
  request(`/api/admin/bookings/${id}`, { method: 'PATCH', body: { status }, auth: true });

// ------------------------------------------------------------------ auth
export async function login(username, password) {
  const result = await request('/api/auth/login', { method: 'POST', body: { username, password } });
  tokenStore.set(result.accessToken);
  return result;
}
export const getMe = () => request('/api/auth/me', { auth: true });
export const logout = () => tokenStore.clear();

// ----------------------------------------------------------------- admin
export const adminListProducts = () => request('/api/admin/products', { auth: true });
export const adminCreateProduct = (body) => request('/api/admin/products', { method: 'POST', body, auth: true });
export const adminUpdateProduct = (id, body) =>
  request(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'PUT', body, auth: true });
/** body: { delta: -3 } or { stock: 40 } */
export const adminSetStock = (id, body) =>
  request(`/api/admin/products/${encodeURIComponent(id)}/stock`, { method: 'PATCH', body, auth: true });
export const adminDeactivateProduct = (id) =>
  request(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });

export const adminListOrders = (params, signal) => request('/api/admin/orders', { params, auth: true, signal });
export const adminGetOrder = (id) => request(`/api/admin/orders/${id}`, { auth: true });
/** body: { status?, paymentStatus?, estimatedDeliveryTime?, receivedAmount?, refundReference? } */
export const adminUpdateOrder = (id, body) =>
  request(`/api/admin/orders/${id}`, { method: 'PATCH', body, auth: true });

export const adminResendWhatsApp = (id) =>
  request(`/api/admin/orders/${id}/resend-whatsapp`, { method: 'POST', auth: true });

/** Fetch admin PDF using JWT auth and trigger browser download */
export async function adminDownloadInvoicePdf(id, docLabel) {
  const token = tokenStore.get();
  const res = await fetch(`${API_BASE_URL}/api/admin/orders/${encodeURIComponent(id)}/invoice-pdf`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    throw new ApiError({
      status: res.status,
      code: (data && data.code) || `HTTP_${res.status}`,
      message: (data && data.message) || `Request failed (${res.status})`
    });
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Invoice_${String(docLabel || id).replace(/\//g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// PUT /api/admin/products/{id} REPLACES all catalogue details, so an edit must send the whole product.
// Stock is not part of it: the server ignores it on update and changes it only through the stock endpoint.
const DETAIL_FIELDS = [
  'name', 'brand', 'category', 'price', 'mrp', 'bulkPrice', 'bulkMinQty', 'rating', 'reviews', 'badge',
  'isiCode', 'voltageGrade', 'warranty', 'specs', 'description', 'application', 'image', 'active'
];
export const productToUpdateBody = (product, overrides = {}) => {
  const body = {};
  DETAIL_FIELDS.forEach((key) => {
    body[key] = product[key] ?? null;
  });
  return { ...body, ...overrides };
};
