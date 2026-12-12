const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const FILE = path.join(__dirname, 'data.json');
const load = () => {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch { return { seq: 0, quotations: [] }; }
};
const save = (d) => fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
const round = (n) => Math.round(n * 100) / 100;
const lineAmount = (item) => {
  const dimensions = /\bglass\b/i.test(item.description)
    ? `${item.code} ${item.description}`.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
    : null;
  const units = dimensions
    ? (Number(dimensions[1]) * Number(dimensions[2])) / 144
    : 1;
  return units * item.qty * item.unitPrice;
};

// Validate + normalise input, and compute totals on the server (source of truth)
function build(body) {
  const errors = [];
  const items = (Array.isArray(body.items) ? body.items : []).map((it, i) => {
    const row = {
      id: it.id || `${Date.now()}-${i}`,
      code: String(it.code || '').trim(),
      description: String(it.description || '').trim(),
      qty: Number(it.qty),
      unitPrice: Number(it.unitPrice),
    };
    if (!row.description) errors.push(`Item ${i + 1}: description is required`);
    if (!(row.qty > 0)) errors.push(`Item ${i + 1}: quantity must be greater than 0`);
    if (!(row.unitPrice >= 0)) errors.push(`Item ${i + 1}: unit price must be 0 or more`);
    return row;
  });
  if (!String(body.customerName || '').trim()) errors.push('Customer name is required');
  if (items.length === 0) errors.push('Add at least one item');

  const taxRate = Math.max(0, Number(body.taxRate) || 0);
  const discount = Math.max(0, Number(body.discount) || 0);
  const subtotal = round(items.reduce((s, r) => s + lineAmount(r), 0));
  const taxable = Math.max(0, subtotal - discount);
  const tax = round((taxable * taxRate) / 100);
  const total = round(taxable + tax);

  return {
    errors,
    data: {
      companyName: String(body.companyName || '').trim(),
      companyAddress: String(body.companyAddress || '').trim(),
      customerName: String(body.customerName || '').trim(),
      customerAddress: String(body.customerAddress || '').trim(),
      date: body.date || new Date().toISOString().slice(0, 10),
      validUntil: body.validUntil || '',
      currency: body.currency || 'USD',
      notes: String(body.notes || '').trim(),
      items, taxRate, discount, subtotal, tax, total,
    },
  };
}

app.get('/api/quotations', (_req, res) => {
  res.json(load().quotations.slice().reverse());
});

app.get('/api/quotations/:id', (req, res) => {
  const q = load().quotations.find((x) => x.id === req.params.id);
  q ? res.json(q) : res.status(404).json({ error: 'Quotation not found' });
});

app.post('/api/quotations', (req, res) => {
  const { errors, data } = build(req.body);
  if (errors.length) return res.status(400).json({ errors });
  const db = load();
  db.seq += 1;
  const q = {
    id: String(Date.now()),
    number: `Q-${String(db.seq).padStart(4, '0')}`,
    createdAt: new Date().toISOString(),
    ...data,
  };
  db.quotations.push(q);
  save(db);
  res.status(201).json(q);
});

app.put('/api/quotations/:id', (req, res) => {
  const { errors, data } = build(req.body);
  if (errors.length) return res.status(400).json({ errors });
  const db = load();
  const i = db.quotations.findIndex((x) => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'Quotation not found' });
  db.quotations[i] = { ...db.quotations[i], ...data, updatedAt: new Date().toISOString() };
  save(db);
  res.json(db.quotations[i]);
});

app.delete('/api/quotations/:id', (req, res) => {
  const db = load();
  const before = db.quotations.length;
  db.quotations = db.quotations.filter((x) => x.id !== req.params.id);
  if (db.quotations.length === before) return res.status(404).json({ error: 'Quotation not found' });
  save(db);
  res.status(204).end();
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Quotation API running on http://localhost:${PORT}`));
