import { useEffect, useState } from 'react';
import UseAnimations from 'react-useanimations';
import checkmark from 'react-useanimations/lib/checkmark';

/** A decorative selection indicator. Accessible state belongs to the parent control. */
export default function CheckoutCheck({ selected = true }) {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = (event) => setReducedMotion(event.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return (
    <span className="checkout-check" aria-hidden="true">
      {selected && (reducedMotion
        ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="m5 12 5 5 9-10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        : <UseAnimations animation={checkmark} size={32} active={true} strokeColor="#203128" />)}
    </span>
  );
}
