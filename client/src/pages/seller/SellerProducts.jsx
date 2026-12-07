import { useState } from 'react';
import { CURTAIN_CATEGORIES, PRODUCT_GROUPS, isCurtain, matchesCategory, TONES } from '../../../../shared/options.mjs';
import { ITEM_SIZES } from '../../../../shared/sizes.mjs';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { swatchBg } from '../../utils/swatch.js';
import { useToast } from '../../context/ToastContext.jsx';
import Loading, { ErrorBox } from '../../components/Loading.jsx';

const EMPTY = {
  name: '',
  category: 'Roll-Up',
  sizeKey: '',
  tone: 'natural',
  basePrice: '',
  discountPrice: '',
  stock: '',
  description: '',
  tags: '',
  images: '',
};

/** "Change price rate" + "Update stock" user stories (+ add a new product) */
export default function SellerProducts() {
  const { data, error, loading, reload } = useFetch(() => api.products(), []);
  const [categoryFilter,setCategoryFilter]=useState('');
  const [edits, setEdits] = useState({});
  const [form, setForm] = useState(EMPTY);
  const [imageFiles, setImageFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);
  const toast = useToast();

  const val = (p, k) => edits[p._id]?.[k] ?? p[k];
  const edit = (p, k, v) => setEdits((e) => ({ ...e, [p._id]: { ...e[p._id], [k]: v } }));

  const save = async (p) => {
    try {
      const row = edits[p._id] || {};
      const patch = {};
      for (const field of ['basePrice','stock']) {
        if (Object.hasOwn(row,field)) {
          const value=Number(row[field]);
          if (row[field]==='' || !Number.isFinite(value) || value<0 || (field==='stock'&&!Number.isInteger(value))) throw new Error(`Enter a valid ${field==='stock'?'stock quantity':'base price'}`);
          patch[field]=value;
        }
      }
      if (Object.hasOwn(row,'discountPrice')) {
        const raw=row.discountPrice;
        patch.discountPrice=raw===''||raw==null?null:Number(raw);
        if(patch.discountPrice!==null&&(!Number.isFinite(patch.discountPrice)||patch.discountPrice<0)) throw new Error('Enter a valid discount price');
      }
      if (!isCurtain(p.category) && Object.hasOwn(row,'sizeKey')) patch.sizeKey=row.sizeKey;
      if (typeof row.imageNames==='string') patch.images=row.imageNames.split(',').map(s=>s.trim()).filter(Boolean);
      if (!Object.keys(patch).length) return;
      await api.updateProduct(p._id, patch);

      setEdits((current) => {
        const next = { ...current };
        const row = { ...(next[p._id] || {}) };
        delete row.basePrice;
        delete row.discountPrice;
        delete row.stock;
        delete row.sizeKey;
        delete row.imageNames;
        next[p._id] = Object.keys(row).length ? row : undefined;
        return next;
      });
      toast('Product details saved');
      reload();
    } catch (e) {
      toast(e.message);
    }
  };

  const updateImages = async (p) => {
    const files = edits[p._id]?.imageFiles || [];
    if (!files.length) return toast('Choose one or more images for this product first.');
    setUploadingId(p._id);
    try {
      const uploaded = await Promise.all(files.map(async (file) => (await api.uploadProductImage(file)).url));
      await api.updateProduct(p._id, { images: [...uploaded, ...(p.images || []).filter(Boolean)] });
      setEdits((current) => {
        const next = { ...current };
        if (next[p._id]) {
          next[p._id] = { ...next[p._id], imageFiles: undefined };
          if (!Object.keys(next[p._id]).some((key) => key !== 'imageFiles' && next[p._id][key] !== undefined)) next[p._id] = undefined;
        }
        return next;
      });
      toast(uploaded.length === 1 ? 'Product cover image updated' : 'Product images updated');
      reload();
    } catch (err) {
      toast(err.message);
    } finally {
      setUploadingId(null);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const images = [...await Promise.all(imageFiles.map(async (file) => (await api.uploadProductImage(file)).url)), ...form.images.split(',').map(s=>s.trim()).filter(Boolean)];
      await api.createProduct({
        ...form,
        sizeKey: isCurtain(form.category) ? null : form.sizeKey,
        basePrice: Number(form.basePrice),
        discountPrice: form.discountPrice === '' ? null : Number(form.discountPrice),
        stock: Number(form.stock),
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        images,
      });

      setForm(EMPTY);
      setImageFiles([]);
      e.target.reset();
      toast('New product added to the store');
      reload();
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}" from the store? It will be hidden from shoppers, while existing orders remain intact.`)) return;
    try {
      await api.deleteProduct(p._id);
      toast('Product deleted from the store');
      reload();
    } catch (err) {
      toast(err.message);
    }
  };

  const set = (k) => (e) => setForm(current=>({ ...current, [k]: e.target.value, ...(k==='category'?{sizeKey:''}:{}) }));
  const hasDetailEdits = (p) => ['basePrice', 'discountPrice', 'stock', 'imageNames','sizeKey'].some((key) => edits[p._id]?.[key] !== undefined);

  return (
    <>
      <div className="card pad tablewrap" tabIndex={0} role="region" aria-label="Scrollable table">
        <h3>Change price rate &amp; update stock</h3>
        <label className="field">Product category<select value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">All products</option>{PRODUCT_GROUPS.map(c=><option key={c}>{c}</option>)}</select></label>
        <ErrorBox error={error} />
        {loading ? <Loading /> : (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Base price (৳)</th>
                <th>Discount price (৳)</th>
                <th>Stock</th>
                <th>Images</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data||[]).filter(p=>matchesCategory(p.category,categoryFilter)).map((p) => (
                <tr key={p._id}>
                  <td><div className="row" style={{ flexWrap: 'nowrap' }}><span className="swatch-sm" style={{ background: swatchBg(p) }} />{p.name}</div><small>{p.category}</small>{!isCurtain(p.category)&&<select aria-label={`Size for ${p.name}`} value={val(p,'sizeKey')} onChange={e=>edit(p,'sizeKey',e.target.value)}>{ITEM_SIZES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>}</td>
                  <td><input className="mini" type="number" min="0" step="any" value={val(p, 'basePrice')} onChange={(e) => edit(p, 'basePrice', e.target.value)} /></td>
                  <td><input className="mini" type="number" min="0" step="any" placeholder="—" value={val(p, 'discountPrice') ?? ''} onChange={(e) => edit(p, 'discountPrice', e.target.value)} /></td>
                  <td><input className="mini" type="number" min="0" value={val(p, 'stock')} onChange={(e) => edit(p, 'stock', e.target.value)} /></td>
                  <td>
                    <input aria-label={`Image filenames for ${p.name}`} className="mini" placeholder="IMG_9773.JPG, …" value={edits[p._id]?.imageNames ?? (p.images || []).join(', ')} onChange={e=>edit(p,'imageNames',e.target.value)} />
                    <label className="product-file-picker">
                      <span>{edits[p._id]?.imageFiles?.length ? `${edits[p._id].imageFiles.length} selected` : 'Choose files'}</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(e) => { edit(p, 'imageFiles', Array.from(e.target.files || [])); e.target.value = ''; }} />
                    </label>
                  </td>
                  <td><div className="product-actions"><button className="btn sm" disabled={!hasDetailEdits(p)} onClick={() => save(p)}>Save</button><button className="btn ghost sm" disabled={!edits[p._id]?.imageFiles?.length || uploadingId === p._id} onClick={() => updateImages(p)}>{uploadingId === p._id ? 'Uploading…' : 'Update photo'}</button><button className="btn red sm" onClick={() => remove(p)}>Delete</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">To change an existing product photo, choose files in that product’s row and click Update photo on that row. Existing image filenames and URLs can be edited with Save. New photos become the product cover only, not the homepage hero. Curtain size prices use the original multipliers (4×6 ft = 1.55×, 5×7 ft = 2.2×). Other products are priced per item at their listed size.</p>
      </div>

      <form className="card pad" style={{ marginTop: 18 }} onSubmit={create}>
        <h3>Add a product</h3>
        <div className="grid g2">
          <div className="field"><label>Name</label><input value={form.name} onChange={set('name')} required /></div>
          <div className="field"><label>Category</label>
            <select value={form.category} onChange={set('category')}><optgroup label="Bamboo Curtains">{CURTAIN_CATEGORIES.map(c=><option key={c}>{c}</option>)}</optgroup>{PRODUCT_GROUPS.slice(1).map(c=><option key={c}>{c}</option>)}</select>
          </div>
          {!isCurtain(form.category)&&<label className="field">Product size<select required value={form.sizeKey} onChange={set('sizeKey')}><option value="">Choose size</option>{ITEM_SIZES.map(s=><option value={s.key} key={s.key}>{s.label}</option>)}</select></label>}
          <div className="field"><label>Colour tone</label>
            <select value={form.tone} onChange={set('tone')}>{TONES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          <div className="field"><label>Base price (৳, {isCurtain(form.category)?'3×5 ft':'per item'})</label><input type="number" min="0" step="any" value={form.basePrice} onChange={set('basePrice')} required /></div>
          <div className="field"><label>Discount price (৳, optional)</label><input type="number" min="0" step="any" value={form.discountPrice} onChange={set('discountPrice')} /></div>
          <div className="field"><label>Stock</label><input type="number" min="0" value={form.stock} onChange={set('stock')} required /></div>
          <div className="field"><label>Tags (for recommendations)</label><input placeholder="living, privacy, mid" value={form.tags} onChange={set('tags')} /></div>
        </div>
        <div className="field"><label>Description</label><textarea rows={2} value={form.description} onChange={set('description')} /></div>
        <div className="field">
          <label htmlFor="product-images">Product images</label>
          <input aria-label="Existing product image filenames" placeholder="IMG_9773.JPG, IMG_9775.JPG" value={form.images} onChange={set('images')} />
          <input id="product-images" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(e) => setImageFiles(Array.from(e.target.files || []))} />
          <small>This creates a separate product listing; it does not change an existing product. Choose one or more JPG, PNG, WEBP, or GIF images. {imageFiles.length ? `${imageFiles.length} file${imageFiles.length === 1 ? '' : 's'} selected.` : 'Images are optional.'}</small>
        </div>
        <button className="btn" disabled={busy}>{busy ? 'Uploading…' : 'Add product'}</button>
      </form>
    </>
  );
}
