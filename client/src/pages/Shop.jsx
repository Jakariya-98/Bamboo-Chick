import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { SEARCH_CATEGORIES, PRODUCT_GROUPS, TONES, readSearchParams, searchURL, findResults, priceForSize, catalogueFinishes } from '../../../shared/search.mjs';
import { productGroup } from '../../../shared/options.mjs';
import { CURTAIN_SIZES, ITEM_SIZES } from '../../../shared/sizes.mjs';
import useCatalogue from '../utils/useCatalogue.js';
import { useSettings } from '../context/SettingsContext.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Loading from '../components/Loading.jsx';
export default function Shop(){
  const [params,setParams]=useSearchParams();
  const [filtersOpen,setFiltersOpen]=useState(false);
  const f=readSearchParams(params), {settings}=useSettings();
  const catalogue=useCatalogue();
  const result=findResults(catalogue.entries,f,settings.sizes);
  const finishes=catalogue.loading||catalogue.errors.length?TONES:catalogueFinishes(catalogue.entries,f.category);
  const group=productGroup(f.category);
  const sizeOptions=!group?settings.sizes:group===PRODUCT_GROUPS[0]?CURTAIN_SIZES:ITEM_SIZES;
  const update=(patch,replace=false)=>{
    const next={...f,...patch};
    if (Object.hasOwn(patch,'category') && next.tone && !catalogue.loading && !catalogue.errors.length && !catalogueFinishes(catalogue.entries,next.category).includes(next.tone)) next.tone='';
    if (Object.hasOwn(patch,'category') && next.category && next.size && !(productGroup(next.category)===PRODUCT_GROUPS[0]?CURTAIN_SIZES:ITEM_SIZES).some(s=>s.key===next.size)) next.size='';
    const query=searchURL(next).split('?')[1]||'';setParams(query,{replace});
  };
  const invalidRange=f.min!=null&&f.max!=null&&f.min>f.max;
  return <div className="search-page">
    <div className="search-page-title"><div><span className="search-eyebrow">THE BAMBOO CHICK COLLECTION</span><h1>{f.q?'Search results':'Our Products'}</h1><p className="muted">{f.q?`Results for “${f.q}”`:'Discover bamboo curtains, lamps, crafts and decorations.'}</p></div></div>
    <div className="search-page-layout">
      <aside className={`search-filters${filtersOpen?' is-expanded':''}`} aria-label="Product categories and filters">
        <nav className="shop-category-nav" aria-label="Product categories">
          {[...PRODUCT_GROUPS,''].map(c=><button key={c} type="button" aria-pressed={group===c} className={group===c?'active':''} onClick={()=>update({category:c})}>{c||'Our Products'}</button>)}
        </nav>
        <div className="spread search-filter-heading"><h3>Filter Best for Home</h3><button type="button" className="search-filter-toggle btn ghost sm" aria-expanded={filtersOpen} aria-controls="shop-filter-fields" onClick={()=>setFiltersOpen(v=>!v)}>{filtersOpen?'Hide filters':'Show filters'}</button><button type="button" className="search-reset" onClick={()=>setParams({})}>Reset all</button></div>
        <div id="shop-filter-fields" className="search-filter-fields">
        <label>Keyword<input type="search" value={f.q} maxLength={150} placeholder="Name, style, keyword" onChange={e=>update({q:e.target.value},true)}/></label>
          <label>Category<select value={f.category} onChange={e=>update({category:e.target.value})}><option value="">All products</option>{SEARCH_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Colour / finish<select value={f.tone} onChange={e=>update({tone:e.target.value})}><option value="">All finishes</option>{f.tone&&!finishes.includes(f.tone)&&<option value={f.tone} disabled>{f.tone} (no matching products)</option>}{finishes.map(t=><option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}</select></label>
          <label>Size<select value={f.size} onChange={e=>update({size:e.target.value})}><option value="">Any size</option>{f.size&&!sizeOptions.some(s=>s.key===f.size)&&<option value={f.size} disabled>Unavailable size</option>}{sizeOptions.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
          <p className="muted small">Compare prices for the selected size; non-curtain items have a seller-listed size.</p>
          <fieldset><legend>Budget — unit price (৳, before VAT)</legend><div className="search-price-range"><label>Min<input type="number" min="0" value={f.min??''} placeholder="0" onChange={e=>update({min:e.target.value===''?null:Math.max(0,Number(e.target.value))},true)}/></label><label>Max<input type="number" min="0" value={f.max??''} placeholder="Any" onChange={e=>update({max:e.target.value===''?null:Math.max(0,Number(e.target.value))},true)}/></label></div></fieldset>
          {invalidRange&&<p role="alert" className="search-warning">Minimum price must not exceed maximum.</p>}
          <label>Availability<select value={f.availability} onChange={e=>update({availability:e.target.value})}><option value="">Any availability</option><option value="in">In stock</option><option value="out">Out of stock</option></select></label>
        </div>
      </aside>
      <section className="search-results" aria-label="Product results">
        <div className="search-results-toolbar"><div role="status" aria-live="polite">{catalogue.loading?'Loading results…':`${invalidRange?0:result.total} result${result.total===1&&!invalidRange?'':'s'}`}{result.fuzzy&&!invalidRange&&<span className="search-similar">Similar spellings</span>}</div><label>Sort by <select value={f.sort} onChange={e=>update({sort:e.target.value})}><option value="relevance">Relevance</option><option value="name">Name A–Z</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label></div>
        {catalogue.errors.map(error=><p key={error} role="alert" className="search-warning">Could not load {error}</p>)}
        {result.fuzzy&&!invalidRange&&<p className="note">No exact matches. Showing results with similar spellings.</p>}
        {catalogue.loading?<Loading/>:invalidRange||!result.items.length?<div className="card pad search-empty"><h3>No matching results</h3><p>Try a different keyword or clear some filters.</p><button className="btn ghost" onClick={()=>setParams({})}>Reset filters</button></div>:<>
          <h3>Products</h3><div className="grid search-product-grid">{result.items.map(e=><ProductCard key={e.id} product={e.data} sizeKey={f.size} sizePrice={f.size?priceForSize(e.data,f.size,settings.sizes):undefined} sizeLabel={settings.sizes.find(s=>s.key===f.size)?.label}/>)}</div>
        </>}
      </section>
    </div>
  </div>;
}
