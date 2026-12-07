import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { catalogueEntries } from '../../../shared/search.mjs';
/** Product search never requests editorial or video endpoints. */
export default function useCatalogue(enabled = true) {
  const [state,setState]=useState({entries:[],errors:[],loading:true});
  useEffect(()=>{
    if(!enabled) return;
    let active=true;
    setState({entries:[],errors:[],loading:true});
    Promise.resolve().then(()=>api.products()).then(products=>{
      if(active)setState({entries:catalogueEntries(products||[]),errors:[],loading:false});
    }).catch(error=>{
      if(active)setState({entries:[],errors:[`products: ${error?.message||'Request failed'}`],loading:false});
    });
    return()=>{active=false};
  },[enabled]);
  return state;
}
