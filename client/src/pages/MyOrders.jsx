import { useAuth } from '../context/AuthContext.jsx';
import { Link } from 'react-router';
import { BUYER_CANCEL } from './Enquiries.jsx';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import { tk, date } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Loading, { ErrorBox } from '../components/Loading.jsx';

/** Buyer's orders + "Cancel order" user story */
export default function MyOrders() {
  const {user}=useAuth();
  const guest=user?.role!=="buyer";
  const { data, error, loading, reload } = useFetch(() => guest ? api.guestOrders() : api.myOrders(), [guest]);
  const toast = useToast();
  const custom = useFetch(() => api.myEnquiries(), []);

  const cancel = async (o) => {
    const reason = window.prompt('Reason for cancellation (optional):', 'Changed my mind');
    if (reason === null) return;
    try {
      const result=await (guest ? api.guestCancel(o._id, reason) : api.requestCancel(o._id, reason));
      toast(result.status==='Cancelled'?'Order canceled':result.status==='Cancellation requested'?'Cancellation requested — waiting for the seller to approve':'Awaiting courier confirmation');
      reload();
    } catch (e) {
      toast(e.message);
    }
  };

  const cancelCustom = async (e) => {
    const reason = window.prompt('Reason for cancellation (optional):', 'Changed my mind');
    if (reason === null) return;
    try {
      await api.cancelEnquiry(e._id, reason);
      toast('Custom order cancelled');
      custom.reload();
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <>
      <h1>My orders</h1>
      <p className="muted">{guest?'View receipts for orders placed in this browser and cancel them before they are picked up by the courier. For a lost receipt, contact the seller with the order number, saved phone number and delivery address.':'Track orders, view your slip, or request a cancellation before it ships.'}</p>
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : data?.length ? (
        <div className="card pad tablewrap" tabIndex={0} role="region" aria-label="Scrollable table">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Delivery</th>
                <th>Total</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((o) => (
                <tr key={o._id}>
                  <td>
                    <b>{o.orderNo}</b>
                  </td>
                  <td>{date(o.createdAt)}</td>
                  <td>{date(o.deliveryDate)}</td>
                  <td>{tk(o.pricing?.grandTotal ?? o.pricing?.total ?? 0)}</td>
                  <td>
                    <StatusPill status={o.status} />
                  </td>
                  <td>
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <Link className="btn ghost sm" to={`/orders/${o._id}`}>
                        Slip
                      </Link>
                      {['Pending','Packed','Shipped'].includes(o.status) && (
                        <button className="btn red sm" onClick={() => cancel(o)}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card pad empty">
          <p className="muted">No orders yet.</p>
          <Link className="btn" to="/shop">
            Start shopping
          </Link>
        </div>
      )}

      <section id="custom" style={{ marginTop: 32 }}>
        <div className="spread">
          <h2>Custom orders</h2>
          <button className="btn ghost sm" onClick={custom.reload}>Refresh</button>
        </div>
        <p className="muted">Customization requests placed in this browser. Open the slip to see your quotation, accept it, print it or cancel before production starts.</p>
        <ErrorBox error={custom.error} />
        {custom.loading ? (
          <Loading />
        ) : custom.data?.length ? (
          <div className="card pad tablewrap" tabIndex={0} role="region" aria-label="Scrollable custom orders table">
            <table>
              <thead>
                <tr><th>Order</th><th>Design</th><th>Placed</th><th>Amount</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {custom.data.map((e) => (
                  <tr key={e._id}>
                    <td><b>{e.reference}</b></td>
                    <td>{e.productName}</td>
                    <td>{date(e.createdAt)}</td>
                    <td>{tk(e.quote?.number ? e.quote.total : e.estimate)}{e.quote?.number ? '' : ' (est.)'}</td>
                    <td><StatusPill status={e.status} /></td>
                    <td>
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <Link className="btn ghost sm" to={`/orders/custom/${e._id}`}>Slip</Link>
                        {BUYER_CANCEL.includes(e.status) && <button className="btn red sm" onClick={() => cancelCustom(e)}>Cancel</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          !custom.error && <div className="card pad empty"><p className="muted">No custom orders yet.</p><Link className="btn" to="/shop">Customize a blind</Link></div>
        )}
      </section>
    </>
  );
}
