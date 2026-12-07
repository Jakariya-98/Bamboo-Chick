import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import { tk, date } from '../utils/format.js';
import StatusPill from '../components/StatusPill.jsx';
import Loading, { ErrorBox } from '../components/Loading.jsx';

const quoteLines = ['goods', 'delivery', 'installation', 'customisation', 'total'];
// Buyer may cancel online until production starts (mirrors the server rule).
export const BUYER_CANCEL = ['New Enquiry', 'Under Review', 'Quote Sent', 'Customer Accepted'];
export const STAFF_OPEN = ['New Enquiry', 'Under Review', 'Quote Sent'];
const NEXT = { 'New Enquiry': ['Under Review'], 'Customer Accepted': ['In Production'], 'In Production': ['Ready'], Ready: ['Dispatched'], Dispatched: ['Installed', 'Completed'], Installed: ['Completed'] };
const CAN_STAFF_CANCEL = ['New Enquiry', 'Under Review', 'Quote Sent', 'Customer Accepted', 'In Production', 'Ready'];

export const fullAddress = (c = {}) => [c.address, c.house, c.floor, c.road, c.block, c.station, c.postOffice, c.district].filter(Boolean).join(', ');

/** One customization order: specification, quotation, and the actions allowed for this viewer. */
export function Entry({ e, reload, quoteToken, staff = false, slip = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState({
    goods: e.quote?.goods ?? e.estimate ?? 0, delivery: e.quote?.delivery ?? 0,
    installation: e.quote?.installation ?? 0, customisation: e.quote?.customisation ?? 0, terms: e.quote?.terms || '',
  });
  const run = async (fn) => {
    setBusy(true); setError(null);
    try { await fn(); reload?.(); } catch (err) { setError(err); } finally { setBusy(false); }
  };
  const accept = () => { if (confirm('Accept this quotation?')) run(() => api.acceptEnquiry(e._id, e.quote.number, quoteToken)); };
  const cancelOrder = () => {
    const why = window.prompt('Reason for cancellation (optional):', 'Changed my mind');
    if (why === null) return;
    run(() => api.cancelEnquiry(e._id, why, quoteToken));
  };
  const total = e.quote?.number ? e.quote.total : e.estimate;
  return (
    <article className="card pad enquiry-entry">
      <div className="spread">
        <div>
          <small>{e.reference} · {date(e.createdAt)}</small>
          <h2>{e.productName}</h2>
          <StatusPill status={e.status} />
        </div>
        <b>{tk(total)}{e.quote?.number ? ' quoted' : ' indicative'}</b>
      </div>
      <p>{e.sizeMode} · {e.delivery}</p>
      <div className="tablewrap">
        <table>
          <thead><tr>{['Qty', 'Width × length (ft)', 'Finish', 'Border', 'Background', 'Rolling', 'Custom notes'].map((x) => <th key={x}>{x}</th>)}</tr></thead>
          <tbody>
            {e.pieces.map((p, i) => (
              <tr key={i}><td>{p.qty}</td><td>{p.width} × {p.length}</td><td>{p.finish}</td><td>{p.border}</td><td>{p.background}</td><td>{p.rolling}</td><td>{p.custom}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{e.customer.name} · {e.customer.phone} · {e.customer.email}</p>
      <p>{fullAddress(e.customer)}</p>
      {e.notes && <p>{e.notes}</p>}
      {e.status === 'Rejected' && <p className="note" role="status">Rejected: {e.decisionNote}</p>}
      {e.status === 'Cancelled' && <p className="note" role="status">Cancelled{e.cancelledBy ? ` by ${e.cancelledBy}` : ''}{e.cancelReason ? `: ${e.cancelReason}` : ''}</p>}
      <ErrorBox error={error} />

      {e.quote?.number && (
        <section className="quote-box">
          <h3>Quotation {e.quote.number}</h3>
          <p>Issued {date(e.quote.issued)} · Valid until {date(e.quote.expires)}</p>
          {quoteLines.map((k) => <div className="spread" key={k}><span>{k}</span><b>{tk(e.quote[k])}</b></div>)}
          <p>{e.quote.terms}</p>
          {!staff && e.status === 'Quote Sent' && (
            <button className="btn noprint" disabled={busy || new Date(e.quote.expires) <= new Date()} onClick={accept}>Accept quotation</button>
          )}
        </section>
      )}

      {slip && e.history?.length > 0 && (
        <section>
          <h3>Progress</h3>
          <ul>{e.history.map((h, i) => <li key={i}>{h.status} · {date(h.at)}{h.note ? ` · ${h.note}` : ''}</li>)}</ul>
        </section>
      )}

      {!staff && (
        <div className="row noprint">
          {!slip && e._id && <Link className="btn ghost sm" to={`/orders/custom/${e._id}`}>Order slip</Link>}
          {BUYER_CANCEL.includes(e.status) && <button className="btn red sm" disabled={busy} onClick={cancelOrder}>Cancel order</button>}
          {e.status === 'In Production' && <span className="muted small">In production — to cancel, please contact the seller.</span>}
        </div>
      )}

      {staff && STAFF_OPEN.includes(e.status) && (
        <form className="noprint" onSubmit={(ev) => { ev.preventDefault(); run(async () => {
          const r = await api.sendEnquiryQuote(e._id, amount);
          alert(r.emailSent ? 'Approved. Quotation published and email sent.' : 'Approved. Quotation published on the website. Email was not sent; check email configuration.');
        }); }}>
          <h3>{e.quote?.number ? 'Revise quotation' : 'Approve — prepare formal quotation'}</h3>
          <div className="config-inputs">
            {['goods', 'delivery', 'installation', 'customisation'].map((k) => (
              <label key={k}>{k} (BDT)
                <input type="number" min="0" step="0.01" required value={amount[k]} onChange={(ev) => setAmount({ ...amount, [k]: ev.target.value })} />
              </label>
            ))}
          </div>
          <label>Terms<textarea maxLength={3000} value={amount.terms} onChange={(ev) => setAmount({ ...amount, terms: ev.target.value })} /></label>
          <button className="btn" disabled={busy}>{e.quote?.number ? 'Publish revised quotation' : 'Approve & send quotation'}</button>
        </form>
      )}
      {staff && STAFF_OPEN.includes(e.status) && (
        <form className="noprint" onSubmit={(ev) => { ev.preventDefault(); if (!confirm('Reject this request?')) return; run(() => api.rejectEnquiry(e._id, reason)); }}>
          <label>Reason for rejecting (shown to the customer)
            <input required maxLength={500} value={reason} onChange={(ev) => setReason(ev.target.value)} />
          </label>
          <button className="btn red" disabled={busy}>Reject request</button>
        </form>
      )}
      {staff && (
        <div className="row noprint">
          {(NEXT[e.status] || []).map((s) => (
            <button key={s} className="btn ghost sm" disabled={busy} onClick={() => {
              if (!confirm(`Change to ${s}?`)) return;
              let cost;
              if (s === 'Completed') {
                const raw = prompt('Total product cost in BDT (leave blank if unknown)', '');
                if (raw === null) return;
                if (raw.trim()) cost = Number(raw);
              }
              run(() => api.setEnquiryStatus(e._id, s, cost));
            }}>{s}</button>
          ))}
          {CAN_STAFF_CANCEL.includes(e.status) && (
            <button className="btn red sm" disabled={busy} onClick={() => {
              const why = window.prompt('Reason for cancelling this order:', '');
              if (why === null) return;
              run(() => api.setEnquiryStatus(e._id, 'Cancelled', undefined, why));
            }}>Cancel order</button>
          )}
          {!slip && <Link className="btn ghost sm" to={`${staff === 'admin' ? '/admin/enquiries' : '/seller/requests'}/${e._id}`}>Slip</Link>}
        </div>
      )}
    </article>
  );
}

/** Buyer's private list of customization orders (this browser only). */
export default function Enquiries() {
  const { state } = useLocation();
  const { data, error, loading, reload } = useFetch(() => api.myEnquiries(), []);
  return (
    <>
      <div className="spread">
        <h1>My quotations</h1>
        <button className="btn ghost sm" onClick={reload}>Refresh</button>
      </div>
      <p>Private to this browser. Keep your browser data. Your custom orders and slips are also listed under <Link to="/orders">My orders</Link>.</p>
      <Link to="/shop">New quotation request</Link>
      {state?.reference && <div className="note">Enquiry received: {state.reference}</div>}
      <ErrorBox error={error} />
      {loading ? <Loading /> : data?.length
        ? data.map((e) => <Entry key={`${e._id}:${e.updatedAt}`} e={e} reload={reload} />)
        : !error && <p>No enquiries yet.</p>}
    </>
  );
}

/** Private quotation link from the manager's email (token stays in the URL fragment). */
export function QuotationLink() {
  const { id } = useParams();
  const { hash } = useLocation();
  const token = hash.slice(1);
  const { data, error, loading, reload } = useFetch(() => api.viewEnquiry(id, token), [id, token]);
  return (
    <>
      <h1>Your private quotation</h1>
      <p>Keep this link private.</p>
      <ErrorBox error={error} />
      {loading ? <Loading /> : data && <Entry key={`${data._id}:${data.updatedAt}`} e={data} reload={reload} quoteToken={token} />}
    </>
  );
}

/** Printable custom-order slip. `staff` is false for the buyer or the role ('seller' | 'admin'). */
export function CustomSlip({ staff = false }) {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch(() => (staff ? api.staffEnquiry(id) : api.viewEnquiry(id)), [id, staff]);
  const back = staff ? (staff === 'admin' ? '/admin/enquiries' : '/seller/requests') : '/orders';
  return (
    <div className="staff-custom-slip">
      <div className="spread noprint">
        <Link className="btn ghost sm" to={back}>← {staff ? 'Customization requests' : 'My orders'}</Link>
        <button className="btn ghost sm" onClick={() => window.print()} disabled={loading || !!error || !data}>Print / save PDF</button>
      </div>
      <ErrorBox error={error} />
      {loading ? <Loading /> : !error && data && <Entry key={`${data._id}:${data.updatedAt}`} e={data} staff={staff} slip reload={reload} />}
    </div>
  );
}
