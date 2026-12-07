import {CourierConfirmation} from '../../components/OrderSupport.jsx';
import { useRef, useState } from 'react';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { tk } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import Loading, { ErrorBox } from '../../components/Loading.jsx';

/** "Receive order cancellation requests" user story */
export default function SellerCancellations() {
  const { data, error, loading, reload } = useFetch(async () => (await api.allOrders()).filter(o=>['Awaiting courier confirmation','Cancellation requested'].includes(o.status)), []);
  const toast = useToast();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);

  const decide = async (o, approve) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      await api.decideCancel(o._id, approve);
      toast(approve ? 'Order cancelled, stock restored' : 'Request rejected');
      reload();
    } catch (e) {
      toast(e.message);
    } finally { lock.current = false; setBusy(false); }
  };

  return (
    <div className="card pad">
      <h3>Cancellation requests</h3>
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : data?.length ? (
        data.map((o) => (
          <div className="rev spread" key={o._id}>
            <div>
              <b>{o.orderNo}</b> · {o.customer?.name} · {tk(o.pricing?.grandTotal ?? o.pricing?.total ?? 0)}
              <div className="muted small">Reason: {o.cancelReason || '—'}</div>
            </div>
            {o.status==="Awaiting courier confirmation"?<CourierConfirmation order={o} reload={reload}/>:<div className="row">
              <button className="btn red sm" type="button" disabled={busy} onClick={() => decide(o, true)}>
                Approve
              </button>
              <button className="btn ghost sm" type="button" disabled={busy} onClick={() => decide(o, false)}>
                Reject
              </button>
            </div>}
          </div>
        ))
      ) : (
        <p className="muted">No pending requests.</p>
      )}
    </div>
  );
}
