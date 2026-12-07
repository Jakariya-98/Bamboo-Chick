import UseAnimations from 'react-useanimations';
import arrowRight from 'react-useanimations/lib/arrowRight';

/** Shared compact checkout action; hover and keyboard focus animate the arrow. */
export default function CheckoutAction({ children, onClick, disabled = false }) {
  return (
    <UseAnimations
      animation={arrowRight}
      size={32}
      strokeColor="#ffffff"
      render={(eventProps, animationProps) => (
        <button {...eventProps} type="button" className="btn checkout-action" onClick={onClick} disabled={disabled}>
          <span className="checkout-action-label">{children}</span>
          <span {...animationProps} className="checkout-action-arrow" aria-hidden="true" />
          <svg className="checkout-action-static-arrow" aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none"><path d="M6 16h20m-8-8 8 8-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      )}
    />
  );
}
