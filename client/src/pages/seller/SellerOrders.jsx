import OrderSupport,{CourierConfirmation} from '../../components/OrderSupport.jsx';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { tk, date } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import StatusPill from '../../components/StatusPill.jsx';
import Loading, { ErrorBox } from '../../components/Loading.jsx';

import { ORDER_STATUS } from '../../../../shared/options.mjs';

const FILTERS = ['', ...ORDER_STATUS];

/** "Receive auto-generated order slips" user story */
export default function SellerOrders() {
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useFetch(() => api.allOrders(status), [status]);
  const toast = useToast();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const visibleOrders = (data || []).filter(o => !status || o.status === status);

  const move = async (o, next) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      await api.setOrderStatus(o._id, next);
      toast(`${o.orderNo} → ${next}`);
      reload();
    } catch (e) {
      toast(e.message);
    } finally { lock.current = false; setBusy(false); }
  };

  return (
    <><OrderSupport reload={reload}/><div className="card pad tablewrap" tabIndex={0} role="region" aria-label="Scrollable table">
      <div className="spread">
        <h3>Order slips</h3>
        <select aria-label="Filter orders by status" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
          {FILTERS.map((f) => <option key={f} value={f}>{f || 'All statuses'}</option>)}
        </select>
      </div>
      <ErrorBox error={error} />
      {loading ? <Loading /> : visibleOrders.length ? (
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Placed</th>
              <th>Delivery</th>
              <th>Total</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visibleOrders.map((o) => (
              <tr key={o._id}>
                <td><b>{o.orderNo}</b></td>
                <td>{o.customer?.name ?? '—'}</td>
                <td>{date(o.createdAt)}</td>
                <td>{date(o.deliveryDate)}</td>
                <td>{tk(o.pricing?.grandTotal ?? o.pricing?.total ?? 0)}</td>
                <td><StatusPill status={o.status} /></td>
                <td>
                  <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                    <Link className="btn ghost sm" to={`/orders/${o._id}`}>Slip</Link>
                    {o.status === 'Pending' && <button className="btn sm" type="button" disabled={busy} onClick={() => move(o, 'Packed')}>Mark packed</button>}
                    {['Packed','Shipped','Awaiting courier confirmation'].includes(o.status)&&<CourierConfirmation order={o} reload={reload}/>}
                    {o.status === 'Picked up' && <button className="btn sm" type="button" disabled={busy} onClick={() => move(o, 'Delivered')}>Mark delivered</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted" style={{ marginTop: '15px' }}>No orders found.</p>
      )}
    </div></>
  );
}
