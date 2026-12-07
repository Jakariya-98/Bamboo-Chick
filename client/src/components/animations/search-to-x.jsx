/** Local, dependency-free controlled search-to-X animation; reduced motion is handled in CSS. */
export function AnimatedSearchToX({size=24, active=false}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" className={`search-to-x${active?' is-active':''}`}>
    <circle className="search-ring" cx="10" cy="10" r="6"/><path className="search-handle" d="m14.5 14.5 5.5 5.5"/><path className="search-cross" d="m6 6 12 12M18 6 6 18"/>
  </svg>;
}
