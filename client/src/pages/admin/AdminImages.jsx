import { useRef, useState } from 'react';
import { api } from '../../api/client.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { mediaUrl } from '../../utils/media.js';
import { DEFAULT_IMAGES } from '../../../../shared/rules.mjs';
import { ErrorBox } from '../../components/Loading.jsx';
function ImageEditor({ field, label }) {
  const { settings, setSettings } = useSettings();
  const [draft,setDraft] = useState(null); const [busy,setBusy] = useState(false); const [error,setError] = useState(null);
  const saving = useRef(false);
  const value = draft ?? settings[field] ?? '';
  const save = async (url, file) => { if (saving.current) return; saving.current = true; setBusy(true); setError(null); try { if (file) url = (await api.uploadSiteImage(file)).url; const updated = await api.updateImages({ [field]: url }); setSettings(previous => ({ ...previous, [field]: updated[field] })); setDraft(null); } catch(e) { setError(e); } finally { saving.current = false; setBusy(false); } };
  return <section className="card pad"><h3>{label}</h3><ErrorBox error={error} />{settings[field] && <img alt={label} src={mediaUrl(settings[field])} style={{width:'100%',maxHeight:200,objectFit:'cover'}} />}
    <div className="field"><label>{label} image URL</label><input value={value} onChange={e=>setDraft(e.target.value)} /></div>
    <div className="row"><button className="btn" disabled={busy} onClick={()=>save(value)}>Save URL</button><button className="btn ghost" disabled={busy} onClick={()=>save('')}>Remove image</button><button className="btn ghost" disabled={busy} onClick={()=>save(DEFAULT_IMAGES[field])}>Restore default</button></div>
    <div className="field"><label>Upload replacement image (10 MB max)</label><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e=>{const file=e.target.files?.[0]; if(file) save('',file); e.target.value='';}} /></div>
  </section>;
}
export default function AdminImages(){ return <><h2>Site images</h2><p className="muted">Only administrators can change these independent site images. Product uploads never change either image. Remove leaves a solid green background; Restore default uses the supplied local photo.</p><div className="grid g2"><ImageEditor field="homeImage" label="Homepage hero"/><ImageEditor field="loginImage" label="Login page"/></div></>; }
