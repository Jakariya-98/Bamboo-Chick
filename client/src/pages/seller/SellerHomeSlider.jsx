import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import useFetch from '../../utils/useFetch.js';
import MediaImage from '../../components/MediaImage.jsx';
import { ErrorBox } from '../../components/Loading.jsx';
import { moveSlide, productPhoto, SLIDE_LIMIT } from '../../../../shared/homepage.mjs';

export default function SellerHomeSlider() {
  const { settings, setSettings, reload, settingsReady = true, settingsError } = useSettings();
  const catalogue = useFetch(() => api.products(), []);
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const entries = draft ?? settings.homeSlides ?? [];
  const products = catalogue.data || [];
  const byId = new Map(products.map(p => [String(p._id), p]));
  const change = value => { setDraft(value); setMessage(''); setError(null); };
  const add = () => {
    if (lock.current || entries.length >= SLIDE_LIMIT || !byId.has(selected) || entries.some(e => e.productId === selected)) return;
    change([...entries, { productId: selected, image: '' }]); setSelected('');
  };
  const upload = async (productId, file) => {
    if (lock.current || !file) return;
    lock.current = true; setBusy(true); setError(null); setMessage('');
    try {
      const { url } = await api.uploadProductImage(file);
      setDraft(entries.map(e => e.productId === productId ? { ...e, image: url } : e));
    } catch(e) { setError(e); } finally { lock.current = false; setBusy(false); }
  };
  const save = async () => {
    if (lock.current || !settingsReady) return;
    lock.current = true; setBusy(true); setError(null); setMessage('');
    try {
      const result = await api.updateHomeSlides(entries);
      setSettings(old => ({ ...old, homeSlides: result.homeSlides }));
      setDraft(null); setMessage('Homepage slider saved.');
    } catch(e) { setError(e); } finally { lock.current = false; setBusy(false); }
  };
  const missing = entries.some(e => !byId.has(e.productId) || !(e.image || productPhoto(byId.get(e.productId))));
  return <><h2>Homepage slider</h2><p className="muted">Choose up to 25 different catalogue products. Upload a separate slider photo or reuse the existing product photo. Save to publish; stock and prices stay unchanged.</p>
    <p><Link to="/seller/products" className="underlined">Add or edit products in Price &amp; stock</Link></p>
    <ErrorBox error={error || catalogue.error || settingsError} />{message && <p role="status">{message}</p>}
    <div className="card pad"><div className="spread"><strong>{entries.length} / {SLIDE_LIMIT} products selected</strong><button type="button" className="btn ghost" disabled={busy || catalogue.loading} onClick={() => { catalogue.reload(); reload?.(); }}>Refresh catalogue</button></div>
    <div className="field"><label htmlFor="slider-product">Choose a product</label><select id="slider-product" value={selected} disabled={busy || !settingsReady || catalogue.loading || entries.length >= SLIDE_LIMIT} onChange={e => setSelected(e.target.value)}><option value="">Select a product</option>{products.filter(p => !entries.some(e => e.productId === String(p._id))).map(p => <option key={p._id} value={String(p._id)}>{p.name} — {p.category}</option>)}</select></div>
    <button type="button" className="btn" disabled={busy || !settingsReady || catalogue.loading || !selected || entries.length >= SLIDE_LIMIT} onClick={add}>Add product to slider</button></div>
    <div className="slider-edit-list">{entries.map((entry, index) => {
      const p = byId.get(entry.productId); const image = entry.image || productPhoto(p);
      return <article className="card pad slider-edit-row" key={entry.productId}><MediaImage key={image} value={image} alt={p?.name || 'Slider product'} className="slider-edit-preview" /><div><h3>{index + 1}. {p?.name || 'Unavailable product'}</h3>{!image && <p role="status">A photo is required.</p>}<div className="field"><label htmlFor={`slide-file-${index}`}>Upload slider image (JPG, PNG, WebP or GIF, 10 MB max)</label><input id={`slide-file-${index}`} type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy || !p} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; return upload(entry.productId, file); }} /></div><div className="row"><button type="button" className="btn ghost sm" disabled={busy || !productPhoto(p) || !entry.image} onClick={() => change(entries.map(e => e.productId === entry.productId ? { ...e, image: '' } : e))}>Use product photo</button><button type="button" className="btn ghost sm" aria-label={`Move product ${index + 1} up`} disabled={busy || index === 0} onClick={() => change(moveSlide(entries,index,-1))}>↑</button><button type="button" className="btn ghost sm" aria-label={`Move product ${index + 1} down`} disabled={busy || index === entries.length - 1} onClick={() => change(moveSlide(entries,index,1))}>↓</button><button type="button" className="btn ghost sm" aria-label={`Remove product ${index + 1}`} disabled={busy} onClick={() => change(entries.filter(e => e.productId !== entry.productId))}>Remove</button></div></div></article>;
    })}</div>
    <div className="row"><button type="button" className="btn" disabled={busy || !settingsReady || catalogue.loading || !!catalogue.error || missing || draft === null} onClick={save}>{busy ? 'Working…' : 'Save homepage slider'}</button><button type="button" className="btn ghost" disabled={busy || draft === null} onClick={() => { setDraft(null); setError(null); setMessage(''); }}>Discard changes</button></div>
  </>;
}
