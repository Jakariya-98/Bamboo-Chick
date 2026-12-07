import { useState } from 'react';
import { Link, Navigate, useSearchParams, useNavigate } from 'react-router';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import { tk } from '../utils/format.js';
import { isCurtain } from '../../../shared/options.mjs';
import Loading, { ErrorBox } from '../components/Loading.jsx';

const groups = { finish: 'Colour / finish', border: 'Border', background: 'Background', rolling: 'Rolling system with pulley' };
const blank = () => ({ width: 3, length: 5, qty: 1, finish: 'Natural', border: 'None', background: 'None', rolling: 'Nylon Rope', custom: '' });
const fields = { name: 'Customer name', phone: 'Mobile', email: 'Email', address: 'Full address', house: 'House no.', floor: 'Floor', road: 'Road', block: 'Block', station: 'Police station', postOffice: 'Post office', district: 'District' };
const required = ['name', 'phone', 'email', 'address', 'district'];

export default function Configure() {
  const [params] = useSearchParams();
  const productId = params.get('product');
  return productId ? <SelectedConfiguration key={productId} productId={productId} /> : <Navigate to="/shop" replace />;
}

function SelectedConfiguration({ productId }) {
  const navigate = useNavigate();
  const product = useFetch(() => api.product(productId), [productId]);
  const options = useFetch(() => api.enquiryOptions(), []);
  const [sizeMode, setMode] = useState('custom');
  const [row, setRow] = useState(blank());
  const [delivery, setDelivery] = useState('Courier');
  const [customer, setCustomer] = useState({});
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const pieces = [row];
  const payload = { productId, sizeMode, pieces, delivery, customer, notes };
  // An estimate is only valid for the exact specification it was calculated for.
  const signature = JSON.stringify({ productId, sizeMode, pieces, delivery });
  const validQuote = quote?.signature === signature;
  const p = product.data;
  const change = (k, v) => setRow((old) => ({ ...old, [k]: v }));

  const action = async (submit) => {
    setBusy(true);
    setError(null);
    try {
      if (submit) {
        const e = await api.createEnquiry(payload);
        navigate('/enquiries', { state: { reference: e.reference } });
      } else {
        setQuote({ ...(await api.estimateEnquiry(payload)), signature });
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  if (product.loading || options.loading) return <Loading />;
  if (product.error || options.error || !p) {
    return <><ErrorBox error={product.error || options.error || new Error('Product not found')} /><Link to="/shop">Back to collection</Link></>;
  }
  if (!isCurtain(p.category)) return <Navigate to={`/product/${productId}`} replace />;

  return (
    <div className="config-page">
      <div className="config-intro">
        <Link to={`/product/${productId}`}>← Back to {p.name}</Link>
        <p className="eyebrow">CUSTOMIZATION · BAMBOO CHICK</p>
        <h1>Customize your bamboo blind</h1>
        <p className="selected-design">{p.name}</p>
        <p>Enter your measurements and options for this product. No account required.</p>
        <Link to="/enquiries">View my quotations →</Link>
      </div>
      <ErrorBox error={error} />
      <form className="config-grid" onSubmit={(e) => { e.preventDefault(); if (validQuote) action(true); }}>
        <div className="config-fields">
          <section className="card pad">
            <h2>01 · Size type</h2>
            <label>Size type
              <select value={sizeMode} onChange={(e) => { setMode(e.target.value); setRow(blank()); }}>
                <option value="standard">Standard size</option>
                <option value="custom">Custom measurements</option>
              </select>
            </label>
          </section>

          <section className="card pad">
            <h2>02 · Curtain specifications</h2>
            <fieldset className="config-piece">
              <legend>Configuration</legend>
              <div className="config-inputs">
                <label>Quantity
                  <input required type="number" min="1" max="10000" step="1" value={row.qty} onChange={(e) => change('qty', e.target.value)} />
                </label>
                {sizeMode === 'standard' ? (
                  <label>Width × length (ft)
                    <select value={`${row.width}x${row.length}`} onChange={(e) => { const [width, length] = e.target.value.split('x').map(Number); setRow((old) => ({ ...old, width, length })); }}>
                      {['3x5', '5x5', '4x6', '5x7', '6x7'].map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                ) : (
                  <>
                    <label>Width (ft)
                      <input required type="number" step="0.01" min="0.01" value={row.width} onChange={(e) => change('width', e.target.value)} />
                    </label>
                    <label>Length (ft)
                      <input required type="number" step="0.01" min="0.01" value={row.length} onChange={(e) => change('length', e.target.value)} />
                    </label>
                  </>
                )}
                {Object.entries(groups).map(([k, label]) => (
                  <label key={k}>{label}
                    <select value={row[k]} onChange={(e) => change(k, e.target.value)}>
                      {(options.data?.[k] || []).map((v) => <option key={v}>{v}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              {Object.keys(groups).some((k) => row[k] === 'Custom') && (
                <label>Custom option details
                  <textarea required maxLength={1000} value={row.custom} onChange={(e) => change('custom', e.target.value)} />
                </label>
              )}
              <small>Recommended minimum area: 5–6 sq ft per curtain.</small>
            </fieldset>
            <label>Delivery
              <select value={delivery} onChange={(e) => setDelivery(e.target.value)}>
                <option>Courier</option>
                <option>Installation</option>
              </select>
            </label>
          </section>

          <section className="card pad">
            <h2>03 · Contact &amp; delivery</h2>
            <div className="config-inputs">
              {Object.entries(fields).map(([k, label]) => (
                <label key={k}>{label}{required.includes(k) ? ' *' : ''}
                  <input
                    required={required.includes(k)}
                    type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}
                    maxLength={300}
                    value={customer[k] || ''}
                    onChange={(e) => setCustomer({ ...customer, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <label>Notes / special requirements
              <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
          </section>
        </div>

        <aside className="card pad config-summary">
          <span className="eyebrow">YOUR ESTIMATE</span>
          <h2>Indicative budget</h2>
          <p>{Number(row.qty || 0)} curtain(s) · {delivery}</p>
          {validQuote
            ? <h2>{tk(quote.estimate)}{quote.estimateHigh !== quote.estimate ? ` – ${tk(quote.estimateHigh)}` : ''}</h2>
            : <p>Calculate after choosing your specifications.</p>}
          <p className="muted small">Excludes courier and unconfirmed custom charges. Final price, tax and delivery are confirmed by the manager.</p>
          <button type="button" className="btn ghost block" disabled={busy} onClick={() => action(false)}>Calculate estimate</button>
          <button className="btn block" disabled={busy || !validQuote}>Submit quotation request</button>
          <p className="muted small">Keep this browser data to receive and accept your quotation.</p>
        </aside>
      </form>
    </div>
  );
}
