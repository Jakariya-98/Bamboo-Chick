import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { api } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { tk, AREA_LABEL } from '../utils/format.js';
import PriceSummary from '../components/PriceSummary.jsx';
import CheckoutAction from '../components/CheckoutAction.jsx';
import CheckoutCheck from '../components/CheckoutCheck.jsx';
import { ErrorBox } from '../components/Loading.jsx';

export default function Checkout() {
  const cart = useCart();
  const { user } = useAuth();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', address: user?.address || '', area: 'dhaka' });
  const [installation, setInstallation] = useState(false);
  const [quoteState, setQuote] = useState(null);
  const placingLock=useRef(false);
  const [error, setError] = useState(null);
  const [placing, setPlacing] = useState(false);

  const attemptRef=useRef(null);
  const key = JSON.stringify([cart.forApi(), form.area, installation]);
  const quote = quoteState?.key === key ? quoteState.data : null;
  useEffect(() => {
    if (!cart.items.length) return;
    let live=true; setQuote(null);setError(null);
    api.quote({ items: cart.forApi(), area: form.area, installation })
      .then((d) => { if(live){setQuote({key,data:d});setError(null);} })
      .catch(e=>{if(live)setError(e)});
    return ()=>{live=false};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!cart.items.length && !placingLock.current) return <Navigate to="/cart" replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const place = async () => {
    if (placingLock.current || !quote) return;
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) return toast('Please fill name, phone and address');
    placingLock.current=true;
    setError(null);
    setPlacing(true);
    try {
      const signature=JSON.stringify([cart.forApi(),form,installation]);
      if(!attemptRef.current){try{attemptRef.current=JSON.parse(sessionStorage.getItem('bc_checkout_attempt'));}catch{}}
      if(attemptRef.current?.signature!==signature){
        attemptRef.current={signature,id:crypto.randomUUID()};
        try{sessionStorage.setItem('bc_checkout_attempt',JSON.stringify(attemptRef.current));}catch{}
      }
      const order = await api.placeOrder({ items: cart.forApi(), customer: form, installation, version:quote.version,attempt:attemptRef.current.id });
      try{sessionStorage.removeItem('bc_checkout_attempt');}catch{}
      if (!order?._id) throw new Error('The order response is missing its receipt number.');
      if (!user || user.role !== 'buyer') { try { sessionStorage.setItem(`bc_receipt_${order._id}`, JSON.stringify(order)); } catch {} }

      toast('Order placed — slip generated');
      navigate(`/orders/${order._id}`, { replace:true, state: { receipt: order } });
      cart.clear();
    } catch (e) {
      if(e.status===409 && e.message.startsWith('Prices changed')){
        try{
          const updated=await api.quote({items:cart.forApi(),area:form.area,installation});
          setQuote({key,data:updated});
          setError(new Error('Previous total '+tk(quote.totals.total)+'. Updated total '+tk(updated.totals.total)+'. Review and click Place order to confirm.'));
        }catch(err){setQuote(null);setError(err);}
      }else setError(e);
      placingLock.current=false;
      setPlacing(false);
    }
  };

  return (
    <>
      <Link className="muted" to="/cart">← Back to cart</Link>
      <h1 style={{ marginTop: 10 }}>Checkout</h1>
      <ErrorBox error={error} />
      <div className="cartgrid checkout-grid">
        <div className="card pad checkout-panel">
          <div className="grid g2">
            <div className="field"><label htmlFor="n">Full name</label><input id="n" value={form.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="ph">Phone</label><input id="ph" value={form.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" /></div>
          </div>
          <div className="field"><label htmlFor="ad">Delivery address</label><textarea id="ad" rows={2} value={form.address} onChange={set('address')} /></div>

          <div className="field">
            <label id="checkout-area-label">Delivery area</label>
            <div className="checkout-options" role="group" aria-labelledby="checkout-area-label">
              {Object.keys(settings.delivery || {}).map((a) => (
                <button key={a} type="button" className="checkout-choice" aria-pressed={form.area === a} onClick={() => setForm({ ...form, area: a })}>
                  <span>{AREA_LABEL[a] || a} ({tk(settings.delivery[a])})</span><CheckoutCheck selected={form.area === a} />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label id="checkout-install-label">Installation service</label>
            <div className="checkout-options" role="group" aria-labelledby="checkout-install-label">
              <button type="button" className="checkout-choice" aria-pressed={!installation} onClick={() => setInstallation(false)}><span>I&apos;ll install myself</span><CheckoutCheck selected={!installation} /></button>
              <button type="button" className="checkout-choice" aria-pressed={installation} onClick={() => setInstallation(true)}><span>Install for me ({tk(settings.installRate)}/item)</span><CheckoutCheck selected={installation} /></button>
            </div>
          </div>

          <div className="field">
            <label>Payment</label>
            {/* TODO: bKash / card payment in a later sprint */}
            <div className="checkout-choice checkout-payment"><span>Cash on delivery <small>Selected payment method</small></span><CheckoutCheck /></div>
          </div>
        </div>

        <div className="card pad checkout-panel checkout-summary">
          <h3>Order summary</h3>
          {quote ? <PriceSummary t={quote.totals} area={form.area} /> : <p className="muted">Calculating…</p>}
          {quote && <p className="muted small">Estimated delivery: <b>{new Date(quote.deliveryDate).toDateString()}</b></p>}
          <CheckoutAction onClick={place} disabled={placing || !quote}>
            {placing ? 'Placing order…' : 'Place order'}
          </CheckoutAction>
        </div>
      </div>
    </>
  );
}
