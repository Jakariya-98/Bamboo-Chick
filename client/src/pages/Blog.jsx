import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { mediaUrl } from '../utils/media.js';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import BlogCard from '../components/BlogCard.jsx';
import Loading, { ErrorBox } from '../components/Loading.jsx';

export default function Blog() {
  const { data, error, loading } = useFetch(() => api.blogs(), []);
  const legacy = useFetch(() => api.manufacturer(), []);
  const {hash}=useLocation();
  useEffect(()=>{if(hash&&legacy.data){const node=document.getElementById(hash.slice(1));node?.scrollIntoView({block:'center'});}},[hash,legacy.data]);
  return (
    <>
      <h1>Blog</h1>
      <p className="muted">Tips and product stories from the Bamboo Chick team.</p>
      <ErrorBox error={error} />
      {loading ? <Loading /> : <div className="grid g3">{(data || []).map((b) => <BlogCard key={b._id} blog={b} />)}</div>}
      {!!legacy.data?.media?.length && <section className="section"><h2>Workshop pictures and videos</h2><div className="grid g3">{legacy.data.media.map(item=><article className="card pad" key={item._id} id={`media-${item._id}`}>{item.type==='video'?<video className="blog-video" src={mediaUrl(item.url)} controls preload="metadata"/>:<img src={mediaUrl(item.url)} alt={item.title||'Workshop'} style={{width:'100%'}}/>}<p>{item.title}</p></article>)}</div></section>}
    </>
  );
}
