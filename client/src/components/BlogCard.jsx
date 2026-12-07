import { Link } from 'react-router';
import { slats } from '../utils/swatch.js';
import { date } from '../utils/format.js';
import { mediaUrl } from '../utils/media.js';
import { excerpt } from '../../../shared/rules.mjs';
export default function BlogCard({blog,onEdit,onDelete}){return <article className="card blogcard">{blog.coverImage?<img className="blog-cover" src={mediaUrl(blog.coverImage)} alt={blog.title} loading="lazy"/>:<div className="sw" style={{background:slats(blog.tone)}}/>}<div className="pad"><div className="spread"><span className="muted small">{date(blog.createdAt)}</span><div className="row">{onEdit&&<button className="btn ghost sm" onClick={()=>onEdit(blog)}>Edit</button>}{onDelete&&<button className="btn ghost sm" onClick={()=>onDelete(blog)}>Delete</button>}</div></div><h3>{blog.title}</h3><p className="muted" style={{whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{excerpt(blog.body||'')}</p>{blog.video&&<span className="pill">Video</span>}<div><Link className="btn ghost sm" to={`/blog/${blog._id}`}>See more</Link></div></div></article>}
