import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { mediaUrl } from '../../utils/media.js';
import Loading, { ErrorBox } from '../../components/Loading.jsx';
import '../../styles/admin-about.css';
import { findClientLogos } from '../../../../shared/logoSearch.mjs';

const tabs = [
  ['story', 'Story & hero'],
  ['values', 'Values & services'],
  ['projects', 'Projects'],
  ['clients', 'Clients & friends'],
  ['contact', 'Contact']
];

function TextField({ label, value = '', onChange, multi = false, rows = 3, hint }) {
  const id = useId();
  return <div className="admin-about-field">
    <label htmlFor={id}>{label}</label>
    {multi ? <textarea id={id} rows={rows} value={value} onChange={e => onChange(e.target.value)} /> :
      <input id={id} type="text" value={value} onChange={e => onChange(e.target.value)} />}
    {hint && <small>{hint}</small>}
  </div>;
}

function ImageField({ title, url, onChange, toast }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) return setError('Choose a JPG, PNG, WebP, or GIF image.');
    setError(''); setUploading(true);
    try {
      const uploaded = await api.uploadAboutImage(file);
      onChange(uploaded.url);
      toast('Image uploaded. Select Save changes to publish it.');
    } catch (err) { setError(err.message); }
    finally { setUploading(false); }
  };
  return <div className="admin-about-image-field">
    <label>{title}</label>
    <div className="admin-about-image-row">
      <div className="admin-about-thumb">{url ? <img src={mediaUrl(url)} alt={`Current ${title.toLowerCase()}`} loading="lazy" /> : <span>No image</span>}</div>
      <div className="admin-about-image-controls">
        <label className="admin-about-file"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} disabled={uploading} /><span>{uploading ? 'Uploading…' : url ? 'Replace image' : 'Upload image'}</span></label>
        <input type="text" value={url || ''} aria-label={`${title} image URL`} onChange={e => onChange(e.target.value)} placeholder="/uploads/your-image.jpg or https://…" />
        {url && <button className="admin-about-mini" type="button" onClick={() => onChange('')}>Clear image</button>}
      </div>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
  </div>;
}

function GalleryEditor({ items, onChange, fields, createItem, imageLabel, toast, limit, addLabel, paginated = false }) {
  // Edit long collections in small batches. Keep the entire unfiltered array in
  // the draft so saving a page never accidentally deletes logos on other pages.
  const [search, setSearch] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const pageSize = paginated ? 18 : Math.max(1, items.length);
  const matches = paginated ? findClientLogos(items,search) : items.map((item,index)=>({item,index}));
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const visiblePage = Math.min(pageIndex, pageCount - 1);
  const visible = matches.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize);
  const setItem = (index, key, value) => onChange(items.map((item, i) => i === index ? { ...item, [key]: value } : item));
  const move = (index, direction) => {
    const next = index + direction;
    if (next < 0 || next >= items.length) return;
    const copy = [...items];
    [copy[index], copy[next]] = [copy[next], copy[index]];
    onChange(copy);
  };
  return <>
    <div className="admin-about-gallery-tools"><span>{items.length} / {limit} entries</span><button type="button" className="btn sm" disabled={items.length >= limit} onClick={() => { onChange([...items, structuredClone(createItem)]); setSearch(''); setPageIndex(Math.floor(items.length / pageSize)); }}>+ {addLabel}</button></div>
    {paginated && <div className="admin-about-search-row"><label htmlFor="admin-about-client-search">Find a logo to edit</label><input id="admin-about-client-search" type="search" value={search} placeholder="Search name, file, or logo number…" onChange={event => { setSearch(event.target.value); setPageIndex(0); }} /><span role="status">{matches.length} matching logos</span></div>}
    {paginated && !matches.length && <p role="status" className="muted">No matching client logos. Try a name, filename or exact logo number.</p>}
    {visible.map(({item, index:i}) => <article className="admin-about-gallery-card" key={i}>
      <div className="admin-about-item-top"><strong>Item {i + 1}</strong><div className="admin-about-item-actions">
        <button type="button" aria-label={`Move item ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
        <button type="button" aria-label={`Move item ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
        <button type="button" className="admin-about-danger" onClick={() => onChange(items.filter((_, j) => i !== j))}>Remove</button>
      </div></div>
      <div className="admin-about-gallery-fields">
        <ImageField title={`${imageLabel} ${i + 1}`} url={item.image} onChange={url => setItem(i, 'image', url)} toast={toast} />
        <div>{fields.map(({ key, label, multi }) => <TextField key={key} label={`${label} — ${i + 1}`} multi={multi} value={item[key] || ''} onChange={v => setItem(i, key, v)} />)}</div>
      </div>
    </article>)}
    {paginated && <nav className="admin-about-pagination" aria-label="Client logo editor pages"><button type="button" disabled={visiblePage === 0} onClick={() => setPageIndex(v => Math.max(0,v - 1))}>← Previous</button><span>Page {visiblePage + 1} of {pageCount} · {items.length} total</span><button type="button" disabled={visiblePage >= pageCount - 1} onClick={() => setPageIndex(v => Math.min(pageCount - 1,v + 1))}>Next →</button></nav>}
  </>;
}

export default function AdminAbout() {
  const page = useFetch(() => api.about(), []);
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState('story');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => { if (page.data) { setDraft(structuredClone(page.data)); setDirty(false); } }, [page.data]);

  const setGroup = (group, field, value) => {
    setDraft(current => ({ ...current, [group]: { ...current[group], [field]: value } }));
    setDirty(true);
  };
  const setArray = (group, value) => { setDraft(current => ({ ...current, [group]: value })); setDirty(true); };
  const setItem = (group, index, field, value) => setArray(group, draft[group].map((item, i) => i === index ? { ...item, [field]: value } : item));
  const groupField = (group, field, title, multi = false) => <TextField key={`${group}.${field}`} label={title} value={draft[group]?.[field] ?? ''} multi={multi} rows={multi ? 5 : undefined} onChange={value => setGroup(group, field, value)} />;
  const groupImage = (group, field, title) => <ImageField key={`${group}.${field}`} title={title} url={draft[group]?.[field]} onChange={url => setGroup(group, field, url)} toast={toast} />;

  const save = async () => {
    setBusy(true);
    try { await api.updateAbout(draft); await page.reload(); setDirty(false); toast('About Us page saved successfully.'); }
    catch (err) { toast(err.message); }
    finally { setBusy(false); }
  };
  const reset = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setDraft(structuredClone(page.data)); setDirty(false);
  };
  if (page.loading && !draft) return <Loading />;
  if (page.error && !draft) return <ErrorBox error={page.error} />;
  if (!draft) return <p className="muted">About Us content is not available.</p>;

  return <div className="admin-about">
    <div className="admin-about-header"><div><p className="admin-about-overline">PUBLIC WEBSITE / CONTENT MANAGEMENT</p><h2>About Us page</h2><p>Update words, project photos, founder images, and client logos—no code edits needed.</p></div><Link to="/about" target="_blank" rel="noreferrer" className="btn ghost sm">Preview page ↗</Link></div>
    <div className="admin-about-tip">Images are uploaded immediately, but their placement and captions appear on the public page only after you select <strong>Save changes</strong>. Changes are visible to everyone after saving.</div>
    <nav className="admin-about-tabs" aria-label="About page content sections">
      {tabs.map(([key, label]) => <button key={key} type="button" className={tab === key ? 'selected' : ''} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
    </nav>
    <div className="admin-about-panel">
      {tab === 'story' && <>
        <h3>Hero section</h3><div className="admin-about-form-grid">
          {groupField('hero', 'eyebrow', 'Small heading')}{groupField('hero', 'title', 'Main headline')}
        </div>{groupField('hero', 'description', 'Introduction', true)}<div className="admin-about-form-grid">{groupField('hero','ctaText','Hero button text')}{groupField('hero','tagline','Handwritten subheading')}{groupField('hero','photoStampTop','Photo label — first line')}{groupField('hero','photoStampBottom','Photo label — second line')}{groupField('hero','yearShort','Floating year (short, e.g. 79)')}{groupField('hero','yearLabel','Floating year caption')}{groupField('hero','footerLeft','Hero lower left caption')}{groupField('hero','footerRight','Hero lower right caption')}</div>
        <div className="admin-about-form-grid">{groupImage('hero', 'image', 'Main hero photo')}{groupImage('hero', 'secondaryImage', 'Floating second photo')}{groupImage('hero', 'logoImage', '3D logo mark')}</div>
        <hr /><h3>Our story</h3><div className="admin-about-form-grid">{groupField('intro','eyebrow','Small heading')}{groupField('intro','title','Section headline')}</div>
        {groupField('intro','body','Story paragraphs',true)}{groupField('intro','signoff','Story sign-off')}<p className="admin-about-help">Separate paragraphs with an empty line.</p>
        <hr /><h3>Founder & heritage</h3><div className="admin-about-form-grid">{groupField('story','eyebrow','Small heading')}{groupField('story','title','Founder section headline')}{groupField('story','founderName','Founder name')}{groupField('story','founderRole','Founder role')}{groupField('story','foundedYear','Founding year')}</div>
        {groupField('story','body','Founder story paragraphs',true)}{groupField('story','founderQuote','Company values statement (from profile)',true)}{groupImage('story','founderImage','Founder portrait')}
        <hr /><div className="admin-about-gallery-tools"><h3>Statistics / milestones</h3><button type="button" className="btn ghost sm" onClick={() => setArray('stats',[...draft.stats, {value:'',label:''}])} disabled={draft.stats.length >= 6}>+ Add milestone</button></div>
        {draft.stats.map((stat,i) => <div className="admin-about-stat-row" key={i}><TextField label={`Milestone ${i+1}`} value={stat.value} onChange={v => setItem('stats',i,'value',v)} /><TextField label={`Description ${i+1}`} value={stat.label} onChange={v => setItem('stats',i,'label',v)} /><button className="admin-about-danger" type="button" onClick={() => setArray('stats',draft.stats.filter((_,j)=>i!==j))}>Remove</button></div>)}
      </>}
      {tab === 'values' && <>
        <h3>Our values</h3><div className="admin-about-form-grid">{groupField('sectionTitles','valuesEyebrow','Small heading')}{groupField('sectionTitles','valuesTitle','Main heading')}</div>{groupField('sectionTitles','valuesDescription','Section description',true)}
        <div className="admin-about-gallery-tools"><span>{draft.values.length} values</span><button type="button" className="btn sm" disabled={draft.values.length >= 12} onClick={() => setArray('values',[...draft.values,{title:'',description:'',symbol:'✳'}])}>+ Add value</button></div>
        <div className="admin-about-repeat-grid">{draft.values.map((item,i) => <div className="admin-about-repeat" key={i}>
          <div className="spread"><strong>Value {i+1}</strong><button type="button" className="admin-about-danger" onClick={() => setArray('values',draft.values.filter((_,j)=>i!==j))}>Remove</button></div>
          <TextField label={`Value name ${i+1}`} value={item.title} onChange={v=>setItem('values',i,'title',v)} />
          <TextField label={`Description ${i+1}`} value={item.description} multi onChange={v=>setItem('values',i,'description',v)} />
          <TextField label={`Symbol ${i+1}`} value={item.symbol} onChange={v=>setItem('values',i,'symbol',v)} hint="Use a simple text symbol or emoji." />
        </div>)}</div>
        <hr /><h3>Specialties & services</h3><div className="admin-about-form-grid">{groupField('sectionTitles','servicesEyebrow','Small heading')}{groupField('sectionTitles','servicesTitle','Main heading')}</div>{groupField('sectionTitles','servicesDescription','Section description',true)}
        <div className="admin-about-gallery-tools"><span>{draft.specialties.length} specialties</span><button type="button" className="btn sm" disabled={draft.specialties.length >= 12} onClick={()=>setArray('specialties',[...draft.specialties,{title:'',description:'',number:String(draft.specialties.length+1).padStart(2,'0')}])}>+ Add specialty</button></div>
        <div className="admin-about-repeat-grid">{draft.specialties.map((item,i) => <div className="admin-about-repeat" key={i}>
          <div className="spread"><strong>Specialty {i+1}</strong><button type="button" className="admin-about-danger" onClick={()=>setArray('specialties',draft.specialties.filter((_,j)=>i!==j))}>Remove</button></div>
          <TextField label={`Service number ${i+1}`} value={item.number} onChange={v=>setItem('specialties',i,'number',v)} />
          <TextField label={`Title ${i+1}`} value={item.title} onChange={v=>setItem('specialties',i,'title',v)} />
          <TextField label={`Description ${i+1}`} value={item.description} multi onChange={v=>setItem('specialties',i,'description',v)} />
        </div>)}</div>
      </>}
      {tab === 'projects' && <>
        <h3>Completed projects gallery</h3><p className="admin-about-help">Replace the photographs provided in the company profile, add new projects, change descriptions, or reorder images.</p>
        <div className="admin-about-form-grid">{groupField('sectionTitles','projectsEyebrow','Small heading')}{groupField('sectionTitles','projectsTitle','Main heading')}</div>{groupField('sectionTitles','projectsDescription','Section description',true)}
        <GalleryEditor items={draft.projects} onChange={v=>setArray('projects',v)} fields={[{key:'title',label:'Project title'},{key:'category',label:'Category'},{key:'alt',label:'Image description (accessibility)'}]} createItem={{title:'',category:'',image:'',alt:''}} imageLabel="Project image" toast={toast} limit={30} addLabel="Add project" />
      </>}
      {tab === 'clients' && <>
        <h3>Clients & friends — shown at the bottom of About Us</h3><p className="admin-about-help">All 201 logos extracted from company profile pages 8–11 are included. Search or page through the collection, replace any logo with the image picker, edit its name, or add more. Your changes on one editor page will not remove logos on other pages.</p>
        <div className="admin-about-form-grid">{groupField('sectionTitles','clientsEyebrow','Small heading')}{groupField('sectionTitles','clientsTitle','Main heading')}</div>
        {groupField('sectionTitles','clientsDescription','Intro / contextual note',true)}<div className="admin-about-form-grid">{groupField('sectionTitles','clientsFooterLabel','Footer line')}{groupField('sectionTitles','clientsFooterLink','Collection link text')}</div>
        <GalleryEditor items={draft.clients} onChange={v=>setArray('clients',v)} fields={[{key:'name',label:'Organization name'}]} createItem={{name:'',image:''}} imageLabel="Client logo" toast={toast} limit={400} paginated addLabel="Add client or friend" />
      </>}
      {tab === 'contact' && <>
        <h3>Contact call-to-action</h3><div className="admin-about-form-grid">{groupField('contact','eyebrow','Small heading')}{groupField('contact','title','Main heading')}{groupField('contact','buttonText','Button text')}{groupField('contact','email','Email address')}{groupField('contact','phone','Phone')}{groupField('contact','addressLabel','Address label')}{groupField('contact','address','Studio address')}</div>
        {groupField('contact','description','Short contact message',true)}
        <p className="admin-about-help">The button opens a prefilled email. The telephone number is displayed as a click-to-call link on mobile.</p>
      </>}
    </div>
    <div className="admin-about-save-bar" role="status"><span>{dirty ? 'You have unsaved edits.' : 'All changes saved.'}</span><div><button type="button" className="btn ghost" onClick={reset} disabled={!dirty || busy}>Discard</button><button type="button" className="btn" onClick={save} disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save changes'}</button></div></div>
  </div>;
}
