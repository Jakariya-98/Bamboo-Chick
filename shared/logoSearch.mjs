/** Search the client/friend logo collection without changing its source indexes. */
export function findClientLogos(items, query) {
  const q = String(query ?? '').trim().toLowerCase();
  const ordinal = /^(?:#|logo\s*#?\s*)?(\d+)$/.exec(q);
  return items.map((item,index)=>({item,index})).filter(({item,index})=>{
    if (!q) return true;
    if (ordinal) return index+1===Number(ordinal[1]);
    const raw=String(item.image||'').split(/[?#]/,1)[0].split('/').pop()||'';
    let filename=raw;try{filename=decodeURIComponent(raw);}catch{}
    return [item.name,filename].some(value=>String(value||'').toLowerCase().includes(q));
  });
}
