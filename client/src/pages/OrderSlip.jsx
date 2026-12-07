import {useEffect} from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import { tk, date, AREA_LABEL } from '../utils/format.js';
import StatusPill from '../components/StatusPill.jsx';
import Loading, { ErrorBox } from '../components/Loading.jsx';

/** "Receive generated order slip with a delivery date" — buyer and seller both use this page. */
export default function OrderSlip() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: o, error, loading, setData } = useFetch(async () => {
    try {return await api.order(id);} catch(err){
      // Old guest receipts predate browser ownership tokens.
      if(err.status===404){
        try{const saved=JSON.parse(sessionStorage.getItem('bc_receipt_'+id));if(saved?._id===id&&!saved.checkoutKey&&!saved.checkoutVersion)return saved;}catch{}
      }
      throw err;
    }
  }, [id]);

  useEffect(()=>{
    let active=true,sequence=0;
    const refresh=async()=>{
      if(document.hidden)return;
      const request=++sequence;
      try{const next=await api.order(id);if(active&&request===sequence)setData(next);}catch{}
    };
    const timer=setInterval(refresh,15000);
    window.addEventListener('focus',refresh);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[id,setData]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const t = o.pricing;

  return (
    <div className="slip">
      <div className="hd">
        <div>
          <div className="logo" style={{ fontSize: '1.25rem' }}><i />Bamboo Chick</div>
          <div className="muted small">Order slip</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <b>{o.orderNo}</b>
          <div className="muted small">Placed {date(o.createdAt)}</div>
          <StatusPill status={o.status} />
          {o.status==='Awaiting courier confirmation'&&<p>Cancellation requested — awaiting courier confirmation.</p>}
          {o.status==='Picked up'&&<p>Picked up — cancellation unavailable.</p>}
        </div>
      </div>

      <div className="grid g2" style={{ fontSize: '0.875rem', marginBottom: 12 }}>
        <div>
          <label>Deliver to</label>
          {o.customer.name}<br />{o.customer.phone}<br />{o.customer.address}
        </div>
        <div>
          <label>Estimated delivery</label>
          <div style={{ fontSize: '1.375rem', fontWeight: 700, color: 'var(--green)' }}>{date(o.deliveryDate)}</div>
          <span className="muted">{AREA_LABEL[o.customer.area]}</span>
        </div>
      </div>

      <div className="tablewrap" tabIndex={0} role="region" aria-label="Scrollable table">
        <table>
          <thead><tr><th>Item</th><th>Size</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>
            {o.items.map((i, k) => (
              <tr key={k}><td>{i.name}</td><td>{i.sizeLabel}</td><td>{i.qty}</td><td style={{ textAlign: 'right' }}>{tk(i.unitPrice * i.qty)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sum" style={{ marginTop: 10, fontSize: '0.875rem' }}>
        <div><span>Subtotal</span><span>{tk(t.subtotal)}</span></div>
        {t.discount > 0 && <div><span>Discount ({t.discountPct}%)</span><span>−{tk(t.discount)}</span></div>}
        <div><span>VAT ({t.vatRate}%)</span><span>{tk(t.vat)}</span></div>
        {t.installation > 0 && <div><span>Installation + VAT</span><span>{tk(t.installation + t.installationVat)}</span></div>}
        <div><span>Delivery</span><span>{tk(t.delivery)}</span></div>
        <div className="tot"><span>Total (cash on delivery)</span><span>{tk(t.total)}</span></div>
      </div>
      {o.cancelReason && <p className="muted small">Cancellation reason: {o.cancelReason}</p>}

      <div className="row noprint" style={{ marginTop: 16 }}>
        <button className="btn sm" onClick={() => window.print()}>Print / save PDF</button>
        <button className="btn ghost sm" onClick={() => navigate(-1)}>Back</button>
      </div>
    </div>
  );
}
