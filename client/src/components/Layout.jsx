import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { api } from '../api/client.js';
import { mediaUrl } from '../utils/media.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import GlobalSearch from './GlobalSearch.jsx';

/** Announcement bar, header, footer and the phone tab bar — links change by role. */
export default function Layout() {
  const { user, logout } = useAuth();
  const { count, removedCount, dismissRemoved } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const role = user?.role;
  const isHome = pathname === '/';
  const isWidePage = isHome || pathname === '/about';
  const [logoMark, setLogoMark] = useState('/about/bamboo-chick-mark.png');
  useEffect(() => {
    let alive = true;
    api.about().then(content => {
      if (alive && content?.hero?.logoImage) setLogoMark(mediaUrl(content.hero.logoImage));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Phone tab bar (icons) — unchanged behaviour
  let links;
  if (role === 'seller') links = [['/seller', 'Dashboard', '▤'], ['/', 'Store', '⌂'], ['/blog', 'Blog', '✎']];
  else if (role === 'admin') links = [['/admin', 'Admin', '⚙'], ['/', 'Store', '⌂'], ['/about', 'About', '✿'], ['/admin/about', 'Edit About', '✎']];
  else {
    links = [['/', 'Home', '⌂'], ['/shop', 'Shop', '▦'], ['/about', 'About', '✿'], ['/blog', 'Blog', '✎']];
    if (role === 'buyer') links.push(['/orders', 'My orders', '☰']);
    links.push(['/cart', 'Cart', '🛒']);
  }

  // Desktop header links (same destinations, labelled as in the design)
  let navLinks;
  if (role === 'seller') navLinks = [['/seller', 'Dashboard'], ['/', 'Store'], ['/blog', 'Journal']];
  else if (role === 'admin') navLinks = [['/admin', 'Admin'], ['/', 'Store'], ['/about', 'Our story'], ['/shop', 'Collection'], ['/blog', 'Journal']];
  else {
    navLinks = [['/', 'Home'], ['/shop', 'Collection'], ['/about', 'Our story'], ['/blog', 'Journal'], ['/orders', 'My orders & receipts']];
  }
  const showBag = role !== 'seller' && role !== 'admin';

  const portal = role === 'seller' ? ['/seller', 'Dashboard'] : role === 'admin' ? ['/admin', 'Admin'] : null;

  const doLogout = () => { logout(); navigate('/'); };

  return (
    <>
      <div className={`site-top${isHome ? ' home' : ''}`}>
      <div className="announce">Complimentary material samples with every design consultation</div>

      <header className="top bc-store-header">
        <div className="wrap bc-primary-nav">
          <Link to="/" className="logo logo-with-mark"><img src={logoMark} alt="" className="logo-3d-mark" onError={e=>{if(!e.currentTarget.src.endsWith('/about/bamboo-chick-mark.png'))e.currentTarget.src='/about/bamboo-chick-mark.png';}} />Bamboo Chick</Link>
          <GlobalSearch />
          <div className="head-actions">
            <NotificationBell key={user?._id || "guest"} guest={!user} buyer={role==="buyer"}/>
            {user && <button className="linkish" onClick={doLogout} title={user.email}>Log out</button>}
            {showBag && (
              <NavLink to="/cart" className="bag">
                <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 4h2l2.4 11h11.8L22 7H6"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>Cart{count > 0 && <span className="badge">{count}</span>}
              </NavLink>
            )}
          </div>
        </div>
        <nav className="bc-secondary-nav" aria-label="Main navigation"><div className="bc-secondary-inner">
          <NavLink to="/shop" end><span aria-hidden="true">☰</span> Our Products</NavLink>
          {navLinks.filter(([to])=>to!=='/shop').map(([to,label])=><NavLink key={to} to={to} end={to==='/'}>{label}</NavLink>)}
        </div></nav>
      </header>
      </div>

      {removedCount > 0 && <div className="wrap cart-update-notice" role="status"><span>Some saved cart items are no longer available or exceeded quantity limits. Please review your cart and select an available standard size.</span><button type="button" className="btn ghost sm" onClick={dismissRemoved}>Dismiss</button></div>}
      <main className={isWidePage ? 'home' : ''}>
        {isWidePage ? <Outlet /> : <div className="wrap"><Outlet /></div>}
      </main>

      <footer>
        <div className="container foot-grid">
          <div>
            <p className="foot-logo">Bamboo Chick</p>
            <p className="foot-copy">Natural window treatments for thoughtful homes.</p>
          </div>
          <div className="foot-links">
            <div>
              <Link to="/shop">Collection</Link>
              <Link to="/about">About us</Link>
              <Link to="/blog">Journal</Link>
            </div>
            <div>
              <Link to="/">Home</Link>
              {showBag && <Link to="/orders">My orders &amp; receipts</Link>}
              {portal && <Link to={portal[0]}>{portal[1]}</Link>}
            </div>
          </div>
          <div>
            <p className="foot-head">Trade &amp; care</p>
            <p className="foot-copy">Plot-14, Road-3, Mohammadpur Future Town, Basila Road (40 Feet), Mohammadpur, Dhaka-1207</p><p className="foot-copy"><a href="tel:+8801711028816">01711028816</a> · <a href="tel:+8801686318146">01686318146</a><br/><a href="mailto:bamboochickbd@gmail.com">bamboochickbd@gmail.com</a></p>
          </div>
        </div>
        <div className="container foot-base">
          <span>© {new Date().getFullYear()} Bamboo Chick</span>
          <span>{user ? `Signed in as ${user.name} (${user.role})` : 'Crafted naturally'}</span>
        </div>
      </footer>

      <nav className="tabbar">
        {links.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <b>{icon}</b>{label}{to === '/cart' && count > 0 ? ` (${count})` : ''}
          </NavLink>
        ))}
        {user && <button onClick={doLogout}><b>⎋</b>Log out</button>}
      </nav>
    </>
  );
}
