/** Public catalogue search. Pure functions shared by UI and product API. */
import { CATEGORIES, TONES, SEARCH_CATEGORIES, matchesCategory, productGroup, PRODUCT_GROUPS } from './options.mjs';
export { CATEGORIES, TONES, SEARCH_CATEGORIES, PRODUCT_GROUPS } from './options.mjs';
export const SORTS = ['relevance', 'price-asc', 'price-desc', 'name'];
import { SIZE_KEYS, supportsSize, validProductSize, isItemSize } from './sizes.mjs';
export { SIZE_KEYS } from './sizes.mjs';
const norm = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = value => norm(value).split(/\s+/).filter(Boolean);
const choose = (value, values, fallback) => values.includes(value) ? value : fallback;
const amount = value => value !== '' && value != null && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
export function readSearchParams(params) {
  const get = key => params.get(key) || '';
  const filters = { q: get('q').slice(0, 150), scope: 'products', category: choose(get('category'), SEARCH_CATEGORIES, ''), tone: choose(get('tone'), TONES, ''), size: choose(get('size'), SIZE_KEYS, ''), availability: choose(get('availability'), ['in','out'], ''), min: amount(get('min')), max: amount(get('max')), sort: choose(get('sort'), SORTS, 'relevance') };
  return filters;
}
export function searchURL(filters) {
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value !== '' && value != null && key !== 'scope' && !(key === 'sort' && value === 'relevance')) p.set(key, String(value));
  return '/shop' + (p.size ? `?${p}` : '');
}
export const effectivePrice = p => p.discountPrice != null && Number(p.discountPrice) >= 0 ? Number(p.discountPrice) : Number(p.basePrice);
export function priceForSize(product, key, sizes) {
  const size = sizes.find(s => s.key === key);
  return Math.round(effectivePrice(product) * (size?.multiplier ?? 1));
}
export function productURL(product, size) {
  const id = encodeURIComponent(String(product._id));
  return `/product/${id}${supportsSize(product,size) ? `?size=${size}` : ''}`;
}
// Adjacent transpositions count as one edit; long words allow two edits only.
export function editDistance(a, b) {
  const d = Array.from({length:a.length+1}, (_,i)=>[i]);
  for(let j=0;j<=b.length;j++) d[0][j]=j;
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) {
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]?1:0));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
function score(entry, tokens, fuzzy) {
  const title=norm(entry.title), main=words(entry.title), text=norm(entry.text), pool=words(entry.text);
  let total=0;
  for(const t of tokens) {
    if(main.includes(t)) total+=12;
    else if(title.includes(t)) total+=8;
    else if(text.includes(t)) total+=3;
    else if(fuzzy && t.length>=4 && [...main,...pool].some(w=>w.length>=3 && Math.abs(w.length-t.length)<= (t.length>=7?2:1) && editDistance(t,w)<= (t.length>=7?2:1))) total+=1;
    else return -1;
  }
  return total;
}
/** Only valid active product records can enter the public search index. */
export function isCatalogueProduct(p) {
  return !!p && p.isActive !== false && p._id != null && typeof p.name === 'string' && p.name.trim().length > 0 && CATEGORIES.includes(p.category) && validProductSize(p.category,p.sizeKey) && Number.isFinite(Number(p.basePrice)) && p.basePrice != null && Number(p.basePrice) >= 0;
}
export function catalogueEntries(products=[]) {
  return (Array.isArray(products) ? products : []).filter(isCatalogueProduct).map(p=>({kind:'product',id:String(p._id),title:p.name,text:[p.name,p.category,productGroup(p.category),p.description,p.tone,...(Array.isArray(p.tags)?p.tags:[])].join(' '),image:p.images?.[0],data:p}));
}
export function entryURL(entry, size) {
  return entry.kind==='product' ? productURL(entry.data,size) : '/shop';
}
/** Related product/finish options are derived from the same catalogue as results. */
export function catalogueFinishes(entries, category = '') {
  const present = new Set(entries.filter(e=>e.kind==='product'&&isCatalogueProduct(e.data)&&matchesCategory(e.data.category,category)).map(e=>e.data.tone));
  return TONES.filter(t=>present.has(t));
}
export function headerFilters(params, q, category) {
  const f={...readSearchParams(params), q: String(q ?? '').slice(0,150), category: choose(category,SEARCH_CATEGORIES,'')};
  if(f.category && f.size && (productGroup(f.category)===PRODUCT_GROUPS[0])===isItemSize(f.size)) f.size='';
  return f;
}
export function findResults(entries, filters, sizes=[], {limit=Infinity}={}) {
  const f=filters, tokens=words(f.q).slice(0,12);
  const eligible=entries.filter(e=>{
    const p=e.data;
    if(e.kind!=='product'||!isCatalogueProduct(p)) return false;
    const price=priceForSize(p,f.size,sizes);
    return matchesCategory(p.category,f.category)&&(!f.tone||p.tone===f.tone)&&(!f.size||(sizes.some(s=>s.key===f.size)&&supportsSize(p,f.size)))&&(!f.availability||(f.availability==='in'?p.stock>0:p.stock<=0))&&(f.min==null||price>=f.min)&&(f.max==null||price<=f.max);
  });
  let ranked=eligible.map(e=>({e,s:score(e,tokens,false)})).filter(x=>x.s>=0);
  const corrected=tokens.length>0&&ranked.length===0;
  if(corrected) ranked=eligible.map(e=>({e,s:score(e,tokens,true)})).filter(x=>x.s>=0);
  ranked.sort((a,b)=>{
    if(f.sort==='name') return a.e.title.localeCompare(b.e.title);
    if(f.sort==='price-asc'||f.sort==='price-desc') {
      return (priceForSize(a.e.data,f.size,sizes)-priceForSize(b.e.data,f.size,sizes))*(f.sort==='price-asc'?1:-1)||b.s-a.s;
    }
    return b.s-a.s;
  });
  return {items:ranked.slice(0,limit).map(x=>x.e),fuzzy:corrected&&ranked.length>0,total:ranked.length};
}
