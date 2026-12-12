import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import logoUrl from './logo.jpg';
import signatureUrl from './signature.png';

const today = () => new Date().toISOString().slice(0, 10);
const blank = () => ({
  id: null,
  number: null,
  companyName: 'Hirushan Aluminium Fabricators',
  companyAddress: '116/1, Katuwana Road, Middeniya - 0776405120 / 0712893518',
  customerName: '',
  customerAddress: '',
  date: today(),
  validUntil: '',
  currency: 'LKR',
  taxRate: 0,
  discount: 0,
  notes: '',
  items: [],
});
const blankItem = { code: '', description: '', qty: 1, unitPrice: '' };
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const money = (n, currency) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(n) || 0);

function lineAmount(item) {
  const isGlass = /\bglass\b/i.test(item.description || '');
  const dimensions = isGlass
    ? `${item.code || ''} ${item.description || ''}`.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
    : null;
  const qty = Number(item.qty) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const units = dimensions ? (Number(dimensions[1]) * Number(dimensions[2])) / 144 : 1;
  return units * qty * unitPrice;
}

function totals(q) {
  const subtotal = q.items.reduce((s, r) => s + lineAmount(r), 0);
  const taxable = Math.max(0, subtotal - (Number(q.discount) || 0));
  const tax = (taxable * (Number(q.taxRate) || 0)) / 100;
  return { subtotal, tax, total: taxable + tax };
}

function reorderItems(items, draggedId, targetId, position) {
  const sourceIndex = items.findIndex((item) => item.id === draggedId);
  if (sourceIndex < 0 || !items.some((item) => item.id === targetId) || draggedId === targetId) return items;

  const reordered = [...items];
  const [draggedItem] = reordered.splice(sourceIndex, 1);
  const targetIndex = reordered.findIndex((item) => item.id === targetId);
  reordered.splice(targetIndex + (position === 'after' ? 1 : 0), 0, draggedItem);
  return reordered;
}

export default function App() {
  const [quote, setQuote] = useState(blank());
  const [draft, setDraft] = useState(blankItem);
  const [saved, setSaved] = useState([]);
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const draggedItemRef = useRef(null);
  const dropTargetRef = useRef(null);

  // const refresh = () => api.list().then(setSaved).catch(() => setErrors(['Cannot reach the server. Is it running on port 4000?']));
  // useEffect(() => { refresh(); }, []);

  const t = useMemo(() => totals(quote), [quote]);
  const setField = (k, v) => setQuote((q) => ({ ...q, [k]: v }));

  const onItemDragStart = (e, id) => {
    draggedItemRef.current = id;
    setDraggedItemId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };
  const onItemDragOver = (e, id) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const bounds = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
    const nextTarget = { id, position };
    dropTargetRef.current = nextTarget;
    setDropTarget((current) =>
      current?.id === id && current?.position === position ? current : nextTarget
    );
  };
  const onItemDrop = (e, targetId) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('text/plain') || draggedItemRef.current;
    const position = dropTargetRef.current?.id === targetId ? dropTargetRef.current.position : 'before';
    if (draggedId) {
      setQuote((q) => ({ ...q, items: reorderItems(q.items, draggedId, targetId, position) }));
    }
    onItemDragEnd();
  };
  const onItemDragEnd = () => {
    draggedItemRef.current = null;
    dropTargetRef.current = null;
    setDraggedItemId(null);
    setDropTarget(null);
  };

  const addItem = () => {
    const price = Number(draft.unitPrice);
    if (!draft.description.trim() || !(Number(draft.qty) > 0) || draft.unitPrice === '' || price < 0) {
      setErrors(['To add an item, fill in the description, quantity and a unit price of 0 or more.']);
      return;
    }
    setErrors([]);
    setQuote((q) => ({ ...q, items: [...q.items, { ...draft, id: uid() }] }));
    setDraft(blankItem);
    document.getElementById('draft-code')?.focus();
  };

  const editItem = (id, k, v) =>
    setQuote((q) => ({ ...q, items: q.items.map((r) => (r.id === id ? { ...r, [k]: v } : r)) }));
  const removeItem = (id) => setQuote((q) => ({ ...q, items: q.items.filter((r) => r.id !== id) }));

  const onDraftKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } };

  const save = async () => {
    setBusy(true); setErrors([]); setNotice('');
    try {
      const result = quote.id ? await api.update(quote.id, quote) : await api.create(quote);
      setQuote(result);
      setNotice(`Saved ${result.number}`);
      refresh();
    } catch (e) { setErrors(e.errors); }
    setBusy(false);
  };

  const open = (q) => { setQuote(q); setErrors([]); setNotice(''); window.scrollTo({ top: 0 }); };
  const startNew = () => { setQuote(blank()); setDraft(blankItem); setErrors([]); setNotice(''); };
  const remove = async (q) => {
    if (!window.confirm(`Delete ${q.number}?`)) return;
    await api.remove(q.id);
    if (quote.id === q.id) startNew();
    refresh();
  };

  return (
    <div className="app">
      <header className="topbar no-print">
        <h1>Quotation maker</h1>
        <div className="actions">
          <button className="ghost" onClick={startNew}>New quotation</button>
          <button className="ghost" onClick={() => window.print()}>Print / save as PDF</button>
          <button onClick={save} disabled={true}>{quote.id ? 'Save changes' : 'Save quotation'}</button>
        </div>
      </header>

      <main className="layout">
        <section className="editor no-print">
          {errors.length > 0 && (
            <div className="alert error" role="alert">
              {errors.map((e, i) => <div key={i}>{e}</div>)}
            </div>
          )}
          {notice && <div className="alert ok" role="status">{notice}</div>}

          <fieldset>
            <legend>From</legend>
            <label>Company name
              <input value={quote.companyName} onChange={(e) => setField('companyName', e.target.value)} placeholder="Your company" />
            </label>
            <label>Company address
              <textarea rows="2" value={quote.companyAddress} onChange={(e) => setField('companyAddress', e.target.value)} />
            </label>
          </fieldset>

          <fieldset>
            <legend>Customer</legend>
            <label>Customer name
              <input value={quote.customerName} onChange={(e) => setField('customerName', e.target.value)} />
            </label>
            <label>Customer address
              <textarea rows="2" value={quote.customerAddress} onChange={(e) => setField('customerAddress', e.target.value)} />
            </label>
            <div className="grid3">
              <label>Date
                <input type="date" value={quote.date} onChange={(e) => setField('date', e.target.value)} />
              </label>
              <label>Valid until
                <input type="date" value={quote.validUntil} onChange={(e) => setField('validUntil', e.target.value)} />
              </label>
              <label>Currency
                <select value={quote.currency} onChange={(e) => setField('currency', e.target.value)}>
                  {['USD', 'LKR', 'EUR', 'GBP', 'INR', 'AUD'].map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend>Items</legend>
            <p className="item-help">Drag rows in either list to reorder them. For glass, enter dimensions in inches as <strong>53x144</strong> in the item code. Unit price is per sq ft; item code is optional.</p>
            <div className="item-row head">
              <span>Item code</span><span>Description</span><span>Qty</span><span>Unit price</span><span />
            </div>
            {quote.items.map((r) => (
              <div
                className={`item-row draggable-item${draggedItemId === r.id ? ' is-dragging' : ''}${dropTarget?.id === r.id ? ` drop-${dropTarget.position}` : ''}`}
                key={r.id}
                draggable
                onDragStart={(e) => onItemDragStart(e, r.id)}
                onDragOver={(e) => onItemDragOver(e, r.id)}
                onDrop={(e) => onItemDrop(e, r.id)}
                onDragEnd={onItemDragEnd}
              >
                <input aria-label="Item code" value={r.code} onChange={(e) => editItem(r.id, 'code', e.target.value)} />
                <input aria-label="Description" value={r.description} onChange={(e) => editItem(r.id, 'description', e.target.value)} />
                <input aria-label="Quantity" type="number" min="0" step="any" value={r.qty} onChange={(e) => editItem(r.id, 'qty', e.target.value)} />
                <input aria-label="Unit price" type="number" min="0" step="any" value={r.unitPrice} onChange={(e) => editItem(r.id, 'unitPrice', e.target.value)} />
                <button className="icon" onClick={() => removeItem(r.id)} aria-label={`Remove ${r.code || 'item'}`}>Remove</button>
              </div>
            ))}
            {quote.items.length === 0 && <p className="empty">No items yet. Fill in the row below and press Add item.</p>}

            <div className="item-row draft" onKeyDown={onDraftKey}>
              <input id="draft-code" aria-label="New item code or dimensions" placeholder="Optional / 53x144" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
              <input aria-label="New item description" placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              <input aria-label="New item quantity" type="number" min="0" step="any" value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} />
              <input aria-label="New item unit price" type="number" min="0" step="any" placeholder="0.00" value={draft.unitPrice} onChange={(e) => setDraft({ ...draft, unitPrice: e.target.value })} />
              <button onClick={addItem}>Add item</button>
            </div>
          </fieldset>

          <fieldset>
            <legend>Totals and notes</legend>
            <div className="grid3">
              <label>Discount ({quote.currency})
                <input type="number" min="0" step="any" value={quote.discount} onChange={(e) => setField('discount', e.target.value)} />
              </label>
              <label>Tax rate (%)
                <input type="number" min="0" step="any" value={quote.taxRate} onChange={(e) => setField('taxRate', e.target.value)} />
              </label>
            </div>
            <label>Notes and terms
              <textarea rows="3" value={quote.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="Payment terms, delivery, warranty..." />
            </label>
          </fieldset>

          <section className="saved">
            <h2>Saved quotations</h2>
            {saved.length === 0 && <p className="empty">Nothing saved yet.</p>}
            {saved.map((q) => (
              <div className="saved-row" key={q.id}>
                <button className="link" onClick={() => open(q)}>
                  <strong>{q.number}</strong> {q.customerName}
                </button>
                <span>{money(q.total, q.currency)}</span>
                <button className="icon" onClick={() => remove(q)}>Delete</button>
              </div>
            ))}
          </section>
        </section>

        <section className="preview">
          <Quotation
            q={quote}
            t={t}
            draggedItemId={draggedItemId}
            dropTarget={dropTarget}
            onItemDragStart={onItemDragStart}
            onItemDragOver={onItemDragOver}
            onItemDrop={onItemDrop}
            onItemDragEnd={onItemDragEnd}
          />
        </section>
      </main>
    </div>
  );
}

function Quotation({ q, t, draggedItemId, dropTarget, onItemDragStart, onItemDragOver, onItemDrop, onItemDragEnd }) {
  const fmt = (n) => money(n, q.currency);
  const date = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  return (
    <article className="sheet">
      <header className="sheet-head">
        <div className="brand-block">
          <img className="brand-logo" src={logoUrl} alt={`${q.companyName || 'Company'} logo`} />
          <div className="brand-copy">
            <h2>{q.companyName || 'Your company'}</h2>
            <p className="pre">{q.companyAddress}</p>
          </div>
        </div>
        <div className={`title-card${q.number ? ' is-saved' : ' is-draft'}`}>
          <span className="title-kicker">Document</span>
          <h1>Quotation</h1>
          <p className="title-reference">
            <span className="title-state">{q.number ? 'Saved' : 'Draft'}</span>
            <span>{q.number || 'Not yet issued'}</span>
          </p>
        </div>
      </header>

      <div className="meta">
        <div>
          <h3>Prepared for</h3>
          <p><strong>{q.customerName || 'Customer name'}</strong></p>
          <p className="pre">{q.customerAddress}</p>
        </div>
        <div className="dates">
          <p>{date(q.date)}</p>
          {q.validUntil && <p><span>Valid until</span>{date(q.validUntil)}</p>}
        </div>
      </div>

      <table>
        <thead>
          <tr><th>Code</th><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr>
        </thead>
        <tbody>
          {q.items.length === 0 && <tr><td colSpan="5" className="empty">Items you add will appear here.</td></tr>}
          {q.items.map((r) => (
            <tr
              className={`draggable-item${draggedItemId === r.id ? ' is-dragging' : ''}${dropTarget?.id === r.id ? ` drop-${dropTarget.position}` : ''}`}
              key={r.id}
              draggable
              onDragStart={(e) => onItemDragStart(e, r.id)}
              onDragOver={(e) => onItemDragOver(e, r.id)}
              onDrop={(e) => onItemDrop(e, r.id)}
              onDragEnd={onItemDragEnd}
            >
              <td className="code">{r.code}</td>
              <td className="item-description">{r.description}</td>
              <td className="num item-qty">{r.qty}</td>
              <td className="num item-unit-price">{fmt(r.unitPrice)}</td>
              <td className="num item-amount">{fmt(lineAmount(r))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="totals">
        <div><dt>Subtotal</dt><dd>{fmt(t.subtotal)}</dd></div>
        {Number(q.discount) > 0 && <div><dt>Discount</dt><dd>-{fmt(q.discount)}</dd></div>}
        {Number(q.taxRate) > 0 && <div><dt>Tax ({q.taxRate}%)</dt><dd>{fmt(t.tax)}</dd></div>}
        <div className="grand"><dt>Total</dt><dd>{fmt(t.total)}</dd></div>
      </dl>

      <section className="signature-block" aria-label="Authorized signature">
        <div className="signature-image-frame">
          <img src={signatureUrl} alt="Authorized signatory signature" />
        </div>
        <div className="signature-line" />
        <p>Authorized Signatory</p>
      </section>
    </article>
  );
}
