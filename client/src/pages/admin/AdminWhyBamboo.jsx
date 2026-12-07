import { useRef, useState } from 'react';
import { api } from '../../api/client.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { DEFAULT_WHY, whyContent } from '../../../../shared/homepage.mjs';
import { ErrorBox } from '../../components/Loading.jsx';

export default function AdminWhyBamboo() {
  const { settings, setSettings, settingsReady = true, settingsError, reload } = useSettings();
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const value = draft ?? whyContent(settings.whyBamboo);
  const change = next => { setDraft(next); setMessage(''); setError(null); };
  const save = async e => {
    e.preventDefault(); if (lock.current || !settingsReady) return;
    lock.current = true; setBusy(true); setError(null); setMessage('');
    try {
      const result = await api.updateWhyBamboo(value);
      setSettings(old => ({ ...old, whyBamboo: result.whyBamboo }));
      setDraft(null); setMessage('Why Bamboo content saved.');
    } catch(e) { setError(e); } finally { lock.current = false; setBusy(false); }
  };
  return <><h2>Why Bamboo content</h2><p className="muted">Edit the section immediately below the homepage hero. Use verified figures only.</p><ErrorBox error={error || settingsError} />{settingsError && <button type="button" className="btn ghost" onClick={reload}>Retry loading content</button>}{message && <p role="status">{message}</p>}
    <form className="card pad" onSubmit={save}>
      <div className="field"><label htmlFor="why-eyebrow">Section label</label><input id="why-eyebrow" required maxLength={80} disabled={busy || !settingsReady} value={value.eyebrow} onChange={e => change({...value,eyebrow:e.target.value})}/></div>
      <div className="field"><label htmlFor="why-title">Heading</label><textarea id="why-title" rows={2} required maxLength={140} disabled={busy || !settingsReady} value={value.title} onChange={e => change({...value,title:e.target.value})}/></div>
      <div className="field"><label htmlFor="why-description">Description</label><textarea id="why-description" rows={4} required maxLength={600} disabled={busy || !settingsReady} value={value.description} onChange={e => change({...value,description:e.target.value})}/></div>
      {value.stats.map((item,index) => <fieldset className="card pad why-edit-stat" key={index}><legend>Statistic box {index+1}</legend><div className="field"><label htmlFor={`why-value-${index}`}>Value</label><input id={`why-value-${index}`} required maxLength={24} disabled={busy || !settingsReady} value={item.value} onChange={e => change({...value,stats:value.stats.map((s,i)=>i===index?{...s,value:e.target.value}:s)})}/></div><div className="field"><label htmlFor={`why-label-${index}`}>Caption</label><textarea id={`why-label-${index}`} required maxLength={120} disabled={busy || !settingsReady} value={item.label} onChange={e => change({...value,stats:value.stats.map((s,i)=>i===index?{...s,label:e.target.value}:s)})}/></div></fieldset>)}
      <div className="row"><button className="btn" type="submit" disabled={busy || !settingsReady || draft === null}>{busy ? 'Saving…' : 'Save homepage content'}</button><button type="button" className="btn ghost" disabled={busy || !settingsReady} onClick={() => change(structuredClone(DEFAULT_WHY))}>Restore default text</button><button type="button" className="btn ghost" disabled={busy || !settingsReady || draft === null} onClick={() => { setDraft(null);setError(null);setMessage(''); }}>Discard changes</button></div>
    </form></>;
}
