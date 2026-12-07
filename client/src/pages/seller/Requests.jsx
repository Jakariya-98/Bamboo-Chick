import { useState } from 'react';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import Loading, { ErrorBox } from '../../components/Loading.jsx';
import { Entry } from '../Enquiries.jsx';
function Row({ item, reload }) {
  const [text, setText] = useState(item.reply || ''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.reply(item._id, text);
      reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="card pad">
      <h3>{item.productName}</h3>
      <p>{item.request}</p>
      {Object.entries(item.choices || {}).map(([label, value]) => (
        <p key={label}>
          {label}: {value}
        </p>
      ))}
      <form onSubmit={submit}>
        <label>
          Your reply
          <textarea
            required
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button disabled={busy} className="btn">
          {item.reply ? 'Update reply' : 'Send reply'}
        </button>
      </form>
      <ErrorBox error={error} />
    </article>
  );
}
const FILTERS = ['', 'New Enquiry', 'Under Review', 'Quote Sent', 'Customer Accepted', 'In Production', 'Ready', 'Dispatched', 'Installed', 'Completed', 'Rejected', 'Cancelled'];

/** Customization orders submitted from the buyer's Customize page (seller approves or rejects here). */
function CustomOrders({ role }) {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, loading, reload } = useFetch(api.allEnquiries, []);
  const term = search.trim().toLowerCase();
  const rows = (data || []).filter((e) => (!status || e.status === status)
    && (!term || [e.reference, e.productName, e.customer?.name, e.customer?.phone].some((v) => String(v || '').toLowerCase().includes(term))));
  return (
    <>
      <div className="spread">
        <div>
          <h2>Customization requests</h2>
          <p className="muted">Review each request, then approve it with a quotation or reject it with a reason. The buyer is notified either way.</p>
        </div>
        <button className="btn ghost sm" onClick={reload}>Refresh</button>
      </div>
      <div className="config-inputs noprint">
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {FILTERS.map((f) => <option key={f} value={f}>{f || 'All statuses'}</option>)}
          </select>
        </label>
        <label>Search
          <input placeholder="Reference, customer or product" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>
      <ErrorBox error={error} />
      {loading ? <Loading /> : rows.length
        ? rows.map((e) => <Entry key={`${e._id}:${e.updatedAt}`} e={e} staff={role} reload={reload} />)
        : !error && <p className="muted">No customization requests{status || term ? ' match these filters' : ' yet'}.</p>}
    </>
  );
}

export function AdminCustomOrders() {
  return <CustomOrders role="admin" />;
}

export default function Requests() {
  const { data, error, loading, reload } = useFetch(api.requests, []);
  return (
    <>
      <CustomOrders role="seller" />
      {(loading || error || data?.length > 0) && (
        <>
          <h2 style={{ marginTop: 32 }}>Customer messages</h2>
          <button onClick={reload}>Refresh</button>
          <ErrorBox error={error} />
          {loading ? <Loading /> : data.map((item) => <Row key={item._id} item={item} reload={reload} />)}
        </>
      )}
    </>
  );
}
