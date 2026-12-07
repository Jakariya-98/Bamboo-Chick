import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.js';
import { mediaUrl } from '../utils/media.js';
import defaultContent from '../data/aboutDefaults.js';
import '../styles/about.css';

function Photo({ src, alt, className = '', priority = false }) {
  if (!src) return <div className={`about-image-placeholder ${className}`} aria-label={alt || 'Image available soon'} />;
  return <img className={className} src={mediaUrl(src)} alt={alt || ''} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" />;
}

function SectionHeading({ eyebrow, title, aside }) {
  return <div className="about-section-heading">
    <div><span className="about-kicker">{eyebrow}</span><h2>{title}</h2></div>
    {aside && <p>{aside}</p>}
  </div>;
}

function HeroVisual({ hero }) {
  const scene = useRef(null);
  const move = (event) => {
    if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = scene.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width - .5);
    const y = ((event.clientY - rect.top) / rect.height - .5);
    scene.current.style.setProperty('--scene-y', `${x * 8}deg`);
    scene.current.style.setProperty('--scene-x', `${-y * 7}deg`);
  };
  const reset = () => {
    if (scene.current) {
      scene.current.style.setProperty('--scene-x', '0deg');
      scene.current.style.setProperty('--scene-y', '0deg');
    }
  };
  return <div className="about-hero-scene" ref={scene} onPointerMove={move} onPointerLeave={reset} aria-label="Layered view of bamboo blinds and Bamboo Chick identity">
    <div className="about-hero-ring" aria-hidden="true" />
    <div className="about-hero-photo about-depth">
      <Photo src={hero.image} priority alt="Bamboo curtains in a finished Bamboo Chick interior" />
      <div className="about-photo-stamp"><span>{hero.photoStampTop}</span><span>{hero.photoStampBottom}</span></div>
    </div>
    <div className="about-hero-inset about-depth"><Photo src={hero.secondaryImage} alt="A warm room decorated with natural bamboo blinds" /></div>
    <div className="about-logo-tile about-depth" aria-label="Bamboo Chick logo with raised three-dimensional styling">
      <span className="about-logo-glint" aria-hidden="true" />
      <Photo src={hero.logoImage} alt="Bamboo Chick" />
    </div>
    <div className="about-hero-date about-depth"><b>’{hero.yearShort}</b><span>{hero.yearLabel}</span></div>
    <span className="about-hero-leaf leaf-one" aria-hidden="true" />
    <span className="about-hero-leaf leaf-two" aria-hidden="true" />
  </div>;
}

export default function About() {
  const [page, setPage] = useState(defaultContent);
  useEffect(() => {
    let mounted = true;
    api.about().then(data => { if (mounted && data?.hero) setPage({ ...defaultContent, ...data }); }).catch(() => {
      // Public page remains viewable with bundled company-profile content if API is offline.
    });
    return () => { mounted = false; };
  }, []);

  const { hero, intro, story, stats, sectionTitles, values, specialties, projects, clients, contact } = page;
  return <div className="about-page">
    <section className="about-hero" aria-labelledby="about-hero-title">
      <div className="about-hero-grain" aria-hidden="true" />
      <div className="about-inner about-hero-grid">
        <div className="about-hero-copy">
          <div className="about-hero-topline"><span className="about-orbit-dot" />{hero.eyebrow}</div>
          <h1 id="about-hero-title">{hero.title}</h1>
          <p>{hero.description}</p>
          <div className="about-hero-actions">
            <a className="about-cta about-cta-light" href="#our-story">{hero.ctaText} <span aria-hidden="true">↗</span></a>
            <span className="about-hand-drawn">{hero.tagline}</span>
          </div>
        </div>
        <HeroVisual hero={hero} />
      </div>
      <div className="about-hero-bottom about-inner"><span>{hero.footerLeft}</span><span>{hero.footerRight} <span aria-hidden="true">↓</span></span></div>
    </section>

    {stats?.length > 0 && <section className="about-stats" aria-label="Our story in brief"><div className="about-inner about-stats-grid">
      {stats.map((stat, i) => <div className="about-stat" key={`${stat.label}-${i}`}><strong>{stat.value}</strong><span>{stat.label}</span></div>)}
    </div></section>}

    <section className="about-intro about-inner" id="our-story">
      <div className="about-intro-lead"><span className="about-kicker">{intro.eyebrow}</span><h2>{intro.title}</h2><div className="about-leaf-drawing" aria-hidden="true">✳</div></div>
      <div className="about-intro-body">{intro.body.split(/\n\s*\n/).filter(Boolean).map((paragraph, i) => <p key={i}>{paragraph}</p>)}<div className="about-intro-signoff"><span className="about-little-line" /> {intro.signoff}</div></div>
    </section>

    <section className="about-founder" aria-labelledby="about-founder-title"><div className="about-inner about-founder-grid">
      <div className="about-founder-visual">
        <div className="about-founder-photo-frame"><Photo src={story.founderImage} alt={`Portrait of ${story.founderName}`} /></div>
        <div className="about-founder-number" aria-hidden="true">{story.foundedYear}</div>
        <div className="about-founder-label"><span>{story.founderName}</span><small>{story.founderRole}</small></div>
      </div>
      <div className="about-founder-copy"><span className="about-kicker">{story.eyebrow}</span><h2 id="about-founder-title">{story.title}</h2>
        {story.body.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
        {story.founderQuote && <blockquote>“{story.founderQuote}”</blockquote>}
      </div>
    </div></section>

    {values?.length > 0 && <section className="about-values about-inner" id="our-values">
      <SectionHeading eyebrow={sectionTitles.valuesEyebrow} title={sectionTitles.valuesTitle} aside={sectionTitles.valuesDescription} />
      <div className="about-value-grid">{values.map((v, i) => <article className="about-value-card" key={`${v.title}-${i}`}>
        <div className="about-value-symbol" aria-hidden="true">{v.symbol || '✳'}</div><div className="about-value-index">0{i + 1} / 0{values.length}</div><h3>{v.title}</h3><p>{v.description}</p>
      </article>)}</div>
    </section>}

    {specialties?.length > 0 && <section className="about-services"><div className="about-inner">
      <SectionHeading eyebrow={sectionTitles.servicesEyebrow} title={sectionTitles.servicesTitle} aside={sectionTitles.servicesDescription} />
      <div className="about-services-grid">
        {specialties.map((item, i) => <article className="about-service-item" key={`${item.title}-${i}`}>
          <span className="about-service-num">{item.number || `0${i+1}`}</span><h3>{item.title}</h3><p>{item.description}</p><span className="about-service-arrow" aria-hidden="true">↗</span>
        </article>)}
      </div>
    </div></section>}

    {projects?.length > 0 && <section className="about-projects about-inner" id="projects">
      <SectionHeading eyebrow={sectionTitles.projectsEyebrow} title={sectionTitles.projectsTitle} aside={sectionTitles.projectsDescription} />
      <div className="about-project-grid">{projects.filter(item => item.image).map((project, i) => <figure className="about-project" key={`${project.image}-${i}`}>
        <div className="about-project-image"><Photo src={project.image} alt={project.alt || project.title} /></div>
        <figcaption><div><span>{project.category}</span><h3>{project.title}</h3></div><span className="about-project-count">0{i + 1}</span></figcaption>
      </figure>)}</div>
    </section>}

    <section className="about-contact"><div className="about-inner about-contact-layout"><div>
      <span className="about-kicker">{contact.eyebrow}</span><h2>{contact.title}</h2><p>{contact.description}</p>
      <a className="about-cta about-cta-dark" href={`mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent('Bamboo Chick design inquiry')}`}>{contact.buttonText}<span aria-hidden="true">↗</span></a>
    </div><div className="about-contact-side"><div className="about-contact-art" aria-hidden="true"><span /><span /><span /><span /></div>
      <span>{contact.addressLabel}</span><p>{contact.address}</p><a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a>
    </div></div></section>

    {/* Clients & friends is the final page section. Every original PDF logo is present,
        and admin-added logos appear here automatically. Keep the gallery fully visible. */}
    <section className="about-clients" id="clients-and-friends" aria-labelledby="about-clients-title">
      <div className="about-clients-head">
        <div className="about-inner about-clients-head-layout">
          <div>
            <span className="about-clients-eyebrow"><span aria-hidden="true" className="about-orbit-dot" />{sectionTitles.clientsEyebrow}</span>
            <h2 id="about-clients-title">{sectionTitles.clientsTitle}</h2>
            <p>{sectionTitles.clientsDescription}</p>
            <a className="about-clients-skip" href="#about-logo-wall">Explore the collection <span aria-hidden="true">↘</span></a>
          </div>
          <div className="about-clients-display" aria-label={`${clients?.filter(c => c.image).length || 0} clients and friends represented`}>
            <span className="about-clients-display-label">OUR CIRCLE</span>
            <strong>{String(clients?.filter(c => c.image).length || 0).padStart(3, '0')}</strong>
            <span className="about-clients-display-foot">MARKS & STORIES <span aria-hidden="true">✳</span></span>
          </div>
        </div>
      </div>
      <div className="about-inner about-clients-gallery" id="about-logo-wall">
        <div className="about-clients-overview">
          <div className="about-clients-overview-title"><span aria-hidden="true">✳</span> ALL CLIENTS & FRIENDS <span className="about-clients-total">{clients?.filter(c => c.image).length || 0} LOGOS</span></div>
          <span className="about-clients-source">COMPANY PROFILE · PAGES 8–11 + ADMIN ADDITIONS</span>
        </div>
        {clients?.filter(c => c.image).length ? <div className="about-clients-grid">
          {clients.filter(c => c.image).map((client, i) => <div className="about-client-card" key={`${client.image}-${i}`} title={client.name}>
            <span className="about-client-image"><Photo src={client.image} alt={client.name.startsWith('Client & friend ') ? `Client or friend logo ${i+1} from the Bamboo Chick company profile` : `${client.name} logo`} /></span>
            <span className="about-client-card-bottom"><span>BC / {String(i + 1).padStart(3, '0')}</span><span aria-hidden="true">↗</span></span>
          </div>)}
        </div> : <p className="about-no-clients">Client and friend logos will appear here when added by the administrator.</p>}
        <div className="about-clients-footer"><span>{sectionTitles.clientsFooterLabel}</span><Link to="/shop">{sectionTitles.clientsFooterLink} ↗</Link></div>
      </div>
    </section>
  </div>;
}
