async function request(url, options) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    const message = 'Quotation API is unavailable. Saving quotations requires a configured API server.';
    throw Object.assign(new Error(message), { errors: [message] });
  }
  let body;
  try {
    body = await res.json();
  } catch {
    const message = 'Quotation API returned an invalid response.';
    throw Object.assign(new Error(message), { errors: [message] });
  }
  if (!res.ok) {
    const err = new Error(body.error || 'Request failed');
    err.errors = body.errors || [body.error || 'Request failed'];
    throw err;
  }
  return body;
}

export const api = {
  list: () => request('/api/quotations'),
  create: (q) => request('/api/quotations', { method: 'POST', body: JSON.stringify(q) }),
  update: (id, q) => request(`/api/quotations/${id}`, { method: 'PUT', body: JSON.stringify(q) }),
  remove: (id) => request(`/api/quotations/${id}`, { method: 'DELETE' }),
};
