import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { visibleSlides, slideIndex } from '../../../shared/homepage.mjs';
import { tk } from '../utils/format.js';
import MediaImage from './MediaImage.jsx';

export default function HomeSlider({ entries, products, loading, error, retry }) {
  const slides = visibleSlides(entries, products);
  const [index, setIndex] = useState(0);
  const [paused,setPaused]=useState(()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false);
  useEffect(()=>{
    if(paused||slides.length<2)return;
    const timer=setInterval(()=>setIndex(i=>slideIndex(i+1,slides.length)),5000);
    return ()=>clearInterval(timer);
  },[paused,slides.length]);
  const current = slideIndex(index, slides.length);
  const slide = slides[current];
  const move = delta => setIndex(i => slideIndex(i + delta, slides.length));
  return <section id="journal" className="block" aria-label="Featured products">
    <div className="container">
      <div className="block-head"><div><p className="eyebrow dark">04 — Featured products</p><h2 className="display">Discover our products</h2></div><Link to="/shop" className="underlined">All products</Link></div>
      {loading ? <p role="status">Loading featured products…</p> : error ? <div className="card pad"><p role="alert">Featured products are temporarily unavailable.</p><button type="button" className="btn ghost" onClick={retry}>Retry</button></div> : slide ? <>
        <div className="home-slide" role="group" aria-roledescription="slide" aria-label={`${current + 1} of ${slides.length}`}>
          <Link to={`/product/${slide.product._id}`} className="home-slide-photo"><MediaImage key={slide.image} value={slide.image} alt={slide.product.name} loading="lazy" /></Link>
          <div className="home-slide-copy"><p className="eyebrow dark">{slide.product.category}</p><h3>{slide.product.name}</h3><p>{tk(slide.product.discountPrice ?? slide.product.basePrice)}</p><Link to={`/product/${slide.product._id}`} className="btn">View product</Link></div>
        </div>
        <div className="row home-slide-controls"><button type="button" className="btn ghost" aria-label="Previous product" disabled={slides.length < 2} onClick={() => move(-1)}>← Previous</button>{slides.length>1&&<button className="btn ghost" onClick={()=>setPaused(!paused)}>{paused?"Play slideshow":"Pause slideshow"}</button>}<span aria-live={paused?"polite":"off"}>{current + 1} / {slides.length}</span><button type="button" className="btn ghost" aria-label="Next product" disabled={slides.length < 2} onClick={() => move(1)}>Next →</button></div>
      </> : <p className="journal-empty">Featured products will appear here when the seller adds them.</p>}
    </div>
  </section>;
}
