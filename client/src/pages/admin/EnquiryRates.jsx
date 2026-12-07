import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { ErrorBox } from '../../components/Loading.jsx';

/** Admin-only editor for the custom-blind estimator rates (ported from v10). */
export default function EnquiryRates() {
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.enquiryRates().then((d) => setText(JSON.stringify(d, null, 2))).catch(setError); }, []);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null); setMessage('');
    try {
      const data = await api.saveEnquiryRates(JSON.parse(text));
      setText(JSON.stringify(data, null, 2));
      setMessage('Rates saved');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="card pad" onSubmit={save}>
      <h2>Custom estimator rates</h2>
      <p>All amounts are BDT per square foot. Edit option names and rates below; every group must keep a "Custom" option. Installation estimate remains 300–500 BDT per piece.</p>
      <ErrorBox error={error} />
      <label>Rate and option configuration
        <textarea rows={24} value={text} onChange={(e) => setText(e.target.value)} style={{ fontFamily: 'monospace' }} required />
      </label>
      <button className="btn" disabled={busy || !text}>Save rates</button>
      <p role="status">{message}</p>
    </form>
  );
}
