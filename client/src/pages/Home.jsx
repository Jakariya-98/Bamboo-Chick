import { siteImageValue } from '../../../shared/rules.mjs';
import { isCatalogueProduct } from '../../../shared/search.mjs';
import { PRODUCT_GROUPS, matchesCategory } from '../../../shared/options.mjs';
import { useSettings } from '../context/SettingsContext.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.js';
import useFetch from '../utils/useFetch.js';
import { slats } from '../utils/swatch.js';
import { tk } from '../utils/format.js';
import MediaImage from '../components/MediaImage.jsx';
import RecommendationQuiz from '../components/RecommendationQuiz.jsx';
import { whyContent } from '../../../shared/homepage.mjs';
import HomeSlider from '../components/HomeSlider.jsx';
import Loading, { ErrorBox } from '../components/Loading.jsx';

const STEPS = [
  ['01', 'Source', 'Natural bamboo and complementary materials.'],
  ['02', 'Craft', 'Measured, cut, and finished by experienced curtain makers.'],
  ['03', 'Install', 'Delivered with a date and clear installation guidance.']
];

const photoOf = (p) => (p?.images || []).find(value => typeof value === 'string' && value.trim()) || '';
const hasDiscount = (p) => p.discountPrice !== null && p.discountPrice !== undefined && p.discountPrice >= 0;
const percentOff = (p) => (hasDiscount(p) && p.basePrice > 0 ? Math.round((1 - p.discountPrice / p.basePrice) * 100) : 0);

/** Product photo that fills its (positioned) parent, with a bamboo-slat fallback. */
function Photo({ product, className = '' }) {
  return <MediaImage value={photoOf(product)} className={`photo ${className}`} alt={product?.name || 'Bamboo product'} loading="lazy" fallback={<div className={`photo ${className}`} style={{ background: slats(product?.tone) }} role="img" aria-label="Product photo unavailable" />} />;
}

export default function Home() {
  const { settings, settingsReady = true, settingsError, reload } = useSettings();
  const heroImage = siteImageValue('homeImage', settings.homeImage);
  const products = useFetch(() => api.products(), []);
  const why = whyContent(settings.whyBamboo);

  const [category, setCategory] = useState('All');

  const list = (products.data || []).filter(isCatalogueProduct);
  const gallery = list.filter(p => photoOf(p)).slice(0, 10);
  const categories = ['All', ...PRODUCT_GROUPS];
  const visible = (category === 'All' ? list : list.filter((p) => matchesCategory(p.category, category))).slice(0, 6);




  return (
    <>
      {/* ---------- hero ---------- */}
      <section className="hero-full">
        <div className="hero-bg">
          {heroImage && <MediaImage key={heroImage} className="hero-site-photo" value={heroImage} alt="" fetchPriority="high" fallback={null} />}
        </div>
        <div className="container hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">Natural light, thoughtfully framed</p>
            <h1>Woven by nature.<br />Made for home.</h1>
            <div className="hero-actions">
              <a className="cta gold" href="#collection">Explore the collection <span aria-hidden="true">↗</span></a>
              <p>Explore bamboo curtains, lamps, crafts and decorations for your home.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- why bamboo ---------- */}
      <section className="why">
        <div className="why-lead">
          <span className="eyebrow dark">{why.eyebrow}</span>
          <div>
            <p className="why-title">{why.title}</p>
            <p className="why-copy">{why.description}</p>
          </div>
        </div>
        <div className="why-stats">
          {why.stats.map(({value, label}, index) => (
            <div key={index}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- collection ---------- */}
      <section id="collection" className="block">
        <div className="container">
          <div className="block-head">
            <div>
              <p className="eyebrow dark">02 — The collection</p>
              <h2 className="display">Find your shade</h2>
            </div>
            <div className="filters" role="group" aria-label="Filter by category">
              {categories.map((c) => (
                <button key={c} type="button" className={category === c ? 'on' : ''} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>
              ))}
            </div>
          </div>

          <ErrorBox error={products.error} />
          {products.loading ? <Loading /> : visible.length ? (
            <div className="collection">
              {visible.map((p) => (
                <article key={p._id} className="piece">
                  <div className="piece-img">
                    <Link to={`/product/${p._id}`} aria-label={`View ${p.name}`} className="piece-link"><Photo product={p} /></Link>
                    <div className="badges">
                      {percentOff(p) > 0 && <span className="badge-dark">−{percentOff(p)}%</span>}
                    </div>
                    <div className="piece-actions">
                      <Link to={`/product/${p._id}`} className="act light">View details</Link>
                    </div>
                  </div>
                  <div className="piece-meta">
                    <div>
                      <h3>{p.name}</h3>
                      <p>{p.category}</p>
                    </div>
                    <p className="piece-price">{tk(hasDiscount(p) ? p.discountPrice : p.basePrice)}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-block">
              <p className="serif-lg">{list.length ? 'No products in this category yet.' : 'The collection is being curated.'}</p>
              <p>Products added by the seller will appear here.</p>
            </div>
          )}

          <div className="block-foot"><Link className="underlined" to="/shop">View all products</Link></div>
        </div>
      </section>

      {/* ---------- quiz (existing feature) ---------- */}
      <div className="container quiz-wrap"><RecommendationQuiz /></div>

      {/* ---------- craft ---------- */}
      <section id="craft" className="craft">
        <div className="container craft-grid">
          <div>
            <p className="eyebrow dark">03 — Made with care</p>
            <h2 className="display md">From field to<br />finished room.</h2>
          </div>
          <div className="steps">
            {STEPS.map(([n, title, copy]) => (
              <div key={n}>
                <span>{n}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- gallery ---------- */}
      {gallery.length > 1 && (
        <section aria-label="Bamboo Chick materials gallery" className="gallery">
          <div className="marquee-track">
            {[...gallery, ...gallery].map((p, i) => (
              <div key={`${p._id}-${i}`} className="gallery-tile" aria-hidden={i >= gallery.length ? 'true' : undefined}>
                <Photo product={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------- seller-curated homepage product slider ---------- */}
      <HomeSlider entries={settings.homeSlides} products={list} loading={products.loading || (!settingsReady && !settingsError)} error={products.error || settingsError} retry={() => { products.reload?.(); reload?.(); }} />

      {/* ---------- closing call to action ---------- */}
      <section className="closing">
        <p className="eyebrow dark">A room that feels like you</p>
        <h2 className="display">Let&apos;s frame your view.</h2>
        <p>Tell us about your space and receive a tailored material recommendation from a Bamboo Chick design specialist.</p>
        <a className="cta forest" href="#quiz">Find my fit <span aria-hidden="true">↗</span></a>
      </section>
    </>
  );
}
