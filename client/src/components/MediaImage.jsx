import { useState } from 'react';
import { mediaUrl } from '../utils/media.js';
export default function MediaImage({ value, alt = '', className = '', fallback, onError, ...props }) {
  const src = mediaUrl(value);
  const [failed, setFailed] = useState('');
  if (!src || failed === src) return fallback !== undefined ? fallback : <div className={`media-empty ${className}`} role="img" aria-label={alt ? `${alt}: photo unavailable` : 'Photo unavailable'}>Photo not available</div>;
  return <img {...props} className={className} src={src} alt={alt} onError={event => { setFailed(src); onError?.(event); }} />;
}
