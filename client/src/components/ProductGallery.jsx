import { useState } from 'react';
import { mediaUrl } from '../utils/media.js';
import { swatchBg } from '../utils/swatch.js';

function ProductPhoto({ src, name, index, primary }) {
  const [failed, setFailed] = useState(false);
  function zoom(e) {
    if (e.pointerType === 'touch' && !e.buttons) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width,
      y = (e.clientY - box.top) / box.height;
    e.currentTarget.style.setProperty(
      '--origin',
      x * 100 + '% ' + y * 100 + '%',
    );
    e.currentTarget.style.setProperty(
      '--zoom',
      1 + Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.5) * 1.42) * 0.85,
    );
  }
  const reset = (e) => e.currentTarget.style.removeProperty('--zoom');
  return (
    <figure
      onPointerMove={zoom}
      onPointerDown={zoom}
      onPointerLeave={reset}
      onPointerCancel={reset}
      onPointerUp={reset}
      className={`product-photo${primary ? ' primary' : ''}`}
    >
      {failed ? (
        <div
          className="product-photo-missing"
          role="img"
          aria-label={`${name}: photo unavailable`}
        >
          Photo unavailable
        </div>
      ) : (
        <img
          src={src}
          alt={`${name} — photo ${index + 1}`}
          loading={primary ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
        />
      )}
    </figure>
  );
}

export default function ProductGallery({ product }) {
  const images = [
    ...new Set(
      (product?.images || []).filter(Boolean).map(mediaUrl).filter(Boolean),
    ),
  ];
  const name = product?.name || 'Bamboo product';
  if (!images.length)
    return (
      <div
        className="product-photo-empty"
        style={{ background: swatchBg({ ...product, images: [] }) }}
      >
        <span>No product photos available</span>
      </div>
    );
  return (
    <section className="product-photos" aria-label="Product photographs">
      <ProductPhoto
        key={images[0]}
        src={images[0]}
        name={name}
        index={0}
        primary
      />
    </section>
  );
}
