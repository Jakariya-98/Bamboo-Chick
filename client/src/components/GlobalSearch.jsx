import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AnimatedSearchToX } from '@/components/animations/search-to-x';
import { SEARCH_CATEGORIES, readSearchParams, searchURL, findResults, entryURL, priceForSize, headerFilters, catalogueFinishes } from '../../../shared/search.mjs';
import { useSettings } from '../context/SettingsContext.jsx';
import useCatalogue from '../utils/useCatalogue.js';
import { mediaUrl } from '../utils/media.js';
import { tk } from '../utils/format.js';
import { slats } from '../utils/swatch.js';
const scopeChoice = f => f.category || 'all';
export default function GlobalSearch(){
  const location=useLocation(), navigate=useNavigate();
  const initial=()=>location.pathname==='/shop'?readSearchParams(new URLSearchParams(location.search)):{q:'',category:''};
  const [q,setQ]=useState(()=>initial().q),[choice,setChoice]=useState(()=>scopeChoice(initial()));
  const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
  const root=useRef(null), input=useRef(null), id=useId();
  const {settings}=useSettings();
  const filters=headerFilters(new URLSearchParams(location.pathname==='/shop'?location.search:''),q,choice);
  const invalidRange=filters.min!=null&&filters.max!=null&&filters.min>filters.max;
  const hasShopFilters=Boolean(filters.tone||filters.size||filters.availability||filters.min!=null||filters.max!=null);
  const data=useCatalogue(open);
  const originalCategory=initial().category;
  if(choice!==(originalCategory||'all') && filters.tone && (data.loading || data.errors.length || !catalogueFinishes(data.entries,filters.category).includes(filters.tone))) filters.tone='';
  const result=findResults(data.entries,filters,settings.sizes,{limit:6});
  const items=!data.loading&&!invalidRange?result.items:[];
  useEffect(()=>{const f=initial();setQ(f.q);setChoice(scopeChoice(f));setOpen(false);setActive(-1)},[location.pathname,location.search]);
  useEffect(()=>{setActive(-1)},[q,choice,data.entries]);
  useEffect(()=>{if(!open)return;const close=e=>{if(!root.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[open]);
  const go=path=>{setOpen(false);setActive(-1);navigate(path)};
  const submit=e=>{e.preventDefault();go(searchURL({...filters,q:q.trim()}))};
  const keys=e=>{
    if(e.key==='Enter'&&open&&active>=0&&items[active]){e.preventDefault();go(entryURL(items[active],filters.size));return;}
    if(e.key==='Escape'&&open){e.preventDefault();setOpen(false);setActive(-1);return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);if(items.length)setActive(i=>e.key==='ArrowDown'?(i+1)%items.length:(i<=0?items.length-1:i-1));}
  };
  return <div className="catalog-search" ref={root} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <form className="catalog-search-form" role="search" onSubmit={submit}>
      <select aria-label="Search category" value={choice} onChange={e=>{setChoice(e.target.value);setOpen(true)}}>
        <option value="all">Our Products</option>{SEARCH_CATEGORIES.map(c=><option key={c}>{c}</option>)}
      </select>
      <input ref={input} type="search" role="combobox" aria-label="Search Bamboo Chick" aria-autocomplete="list" aria-expanded={open&&items.length>0} aria-controls={open&&items.length?`${id}-options`:undefined} aria-activedescendant={open&&active>=0&&items[active]?`${id}-${active}`:undefined} value={q} maxLength={150} placeholder="Search products…" onFocus={()=>setOpen(true)} onChange={e=>{setQ(e.target.value);setOpen(true)}} onKeyDown={keys}/>
      {q&&<button className="catalog-clear" type="button" aria-label="Clear search" onClick={()=>{setQ('');setActive(-1);setOpen(true);input.current?.focus()}}>×</button>}
      <button type="submit" className="catalog-submit" aria-label="Submit search" onMouseDown={e=>e.preventDefault()}>Search</button>
      <button type="button" className="catalog-toggle" aria-label={open?'Close suggestions':'Open search suggestions'} aria-expanded={open} onClick={()=>{if(open){setOpen(false);setActive(-1)}else{setOpen(true);input.current?.focus()}}}><AnimatedSearchToX size={24} active={open}/></button>
    </form>
    {open&&<div className="catalog-popover">
      <div className="catalog-popover-head">{q.trim()?'Matching products':choice==='all'?'Explore products':choice}<span>{!data.loading&&!invalidRange?`${result.total} found`:''}</span></div>
      {hasShopFilters&&<p className="catalog-hint">Using current shop filters</p>}
      {data.loading&&<p role="status">Loading suggestions…</p>}
      {invalidRange&&<p role="alert">Minimum price must not exceed maximum.</p>}
      {data.errors.length>0&&<p role="alert">Product search is unavailable. {data.errors.join('; ')}</p>}
      {result.fuzzy&&q.trim()&&<p className="catalog-hint">Showing similar spellings</p>}
      <ul id={`${id}-options`} role="listbox" aria-label="Product suggestions" hidden={!items.length}>
        {items.map((entry,i)=><li key={`${entry.kind}-${entry.id}`} id={`${id}-${i}`} role="option" aria-selected={active===i} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setActive(i)} onClick={()=>go(entryURL(entry,filters.size))}>
          <span className="catalog-thumb" style={{background:slats(entry.data.tone)}}>{entry.image&&<img src={mediaUrl(entry.image)} alt="" onError={e=>e.currentTarget.style.display='none'}/>}</span><span className="catalog-suggestion-text"><strong>{entry.title}</strong><small>{entry.data.category}</small></span><b>{tk(priceForSize(entry.data,filters.size,settings.sizes))}</b>
        </li>)}
      </ul>
      {!invalidRange&&!data.loading&&!data.errors.length&&!items.length&&<p>No matching products. Try another word, category or filter.</p>}
      <button type="button" className="catalog-view-all" onClick={()=>go(searchURL({...filters,q:q.trim()}))}>View matching products →</button>
    </div>}
  </div>;
}
