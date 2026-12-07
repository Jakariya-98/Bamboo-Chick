import { Link,useParams } from 'react-router';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import Loading,{ErrorBox} from '../components/Loading.jsx';
import { mediaUrl } from '../utils/media.js';
import { date } from '../utils/format.js';
import { slats } from '../utils/swatch.js';
export default function BlogDetail(){const {id}=useParams();const {data:b,error,loading}=useFetch(()=>api.blog(id),[id]);if(loading)return <Loading/>;return <><Link to="/blog">← Back to blogs</Link><ErrorBox error={error}/>{b&&!error&&<article className="card pad"><h1>{b.title}</h1><p className="muted small">Published {date(b.createdAt)}</p>{b.coverImage?<img src={mediaUrl(b.coverImage)} alt={b.title} style={{width:'100%',maxHeight:420,objectFit:'cover'}}/>:<div className="sw" style={{height:220,background:slats(b.tone)}}/>}<p style={{whiteSpace:'pre-wrap',lineHeight:1.8,overflowWrap:'anywhere'}}>{b.body}</p>{b.video&&<video className="blog-video" src={mediaUrl(b.video)} controls preload="metadata"/>}{b.product?._id&&<p><Link to={`/product/${b.product._id}`}>Related product: {b.product.name}</Link></p>}</article>}</>}
