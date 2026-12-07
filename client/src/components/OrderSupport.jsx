import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.js';

export default function OrderSupport({ reload }) {
  const [details, setDetails] = useState({
    orderNo: '',
    phone: '',
    address: '',
  });
  const [verified, setVerified] = useState(null),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      if (e.nativeEvent.submitter?.value === 'cancel') {
        const order = await api.verifiedCancel(details);
        setMessage(
          order.status === 'Awaiting courier confirmation'
            ? 'Cancellation requested — awaiting courier confirmation.'
            : 'Order canceled.',
        );
        reload();
      } else {
        const order = await api.verifyReceipt(details);
        setVerified(order);
        setMessage(
          'Verified. Save the receipt as a PDF and attach it to a message to the saved phone number.',
        );
      }
    } catch (err) {
      setVerified(null);
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  const digits = verified?.customer.phone.replace(/\D/g, '') || '';
  const destination = /^01\d{9}$/.test(digits) ? '88' + digits : digits;
  return (
    <section className="card pad">
      <h3>Lost receipt or cancellation</h3>
      <form onSubmit={submit}>
        {Object.entries({
          orderNo: 'Order number',
          phone: 'Phone on order',
          address: 'Delivery address',
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              required
              value={details[key]}
              onChange={(e) => {
                setVerified(null);
                setMessage('');
                setDetails({ ...details, [key]: e.target.value });
              }}
            />
          </label>
        ))}
        <button className="btn" disabled={busy}>
          Verify for receipt
        </button>{' '}
        <button value="cancel" className="btn ghost" disabled={busy}>
          Verify and request cancellation
        </button>
      </form>
      <p role="status">{message}</p>
      {verified && (
        <div className="row">
          <Link to={'/orders/' + verified._id}>Open printable receipt</Link>
          <a
            target="_blank"
            rel="noreferrer"
            href={'https://wa.me/' + destination}
          >
            Open WhatsApp for {verified.customer.phone}
          </a>
        </div>
      )}
    </section>
  );
}
export function CourierConfirmation({ order, reload }) {
  const [reference, setReference] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.courierOutcome(order._id, {
        reference,
        pickedUp: e.nativeEvent.submitter?.value === 'yes',
      });
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Record courier confirmation</summary>
      <form onSubmit={submit}>
        <label>
          Courier confirmation reference
          <input
            required
            minLength={3}
            maxLength={200}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </label>
        <button value="yes" disabled={busy}>
          Courier confirmed pickup
        </button>
        {order.status === 'Awaiting courier confirmation' && (
          <button value="no" disabled={busy}>
            Courier confirmed no pickup
          </button>
        )}
      </form>
      <p role="alert">{error}</p>
    </details>
  );
}
