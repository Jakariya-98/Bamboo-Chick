import StaffCode from "../components/StaffCode.jsx";
import { useEffect, useRef, useState } from 'react';
import UseAnimations from 'react-useanimations';
import visibility from 'react-useanimations/lib/visibility';
import { passwordValid, siteImageValue } from '../../../shared/rules.mjs';
import MediaImage from '../components/MediaImage.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBox } from '../components/Loading.jsx';
import '../styles/login.css';

const HOME_BY_ROLE = { seller: '/seller', admin: '/admin' };

const ROLES = [
  { value: 'seller', label: 'Seller', hint: 'Manage your storefront', icon: '↗' },
  { value: 'admin', label: 'Admin', hint: 'Access platform controls', icon: '◆' }
];

/** Staff-only login; visitors can shop as guests. */
export default function Login({ initialRole = 'seller' } = {}) {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const loginImage = siteImageValue('loginImage', settings.loginImage);
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);
  const [role, setRole] = useState(initialRole === 'admin' ? 'admin' : 'seller');
  const [showPw, setShowPw] = useState(false);
  const [creating, setCreating] = useState(false);
  const [registration, setRegistration] = useState({ name: '', confirm: '' });
  const [notice, setNotice] = useState('');
  const [reset,setReset]=useState(false);
  const [challenge,setChallenge]=useState(null);
  useEffect(()=>{let live=true;api.availability().then(s=>{if(live && s.empty)setCreating(true);}).catch(e=>{if(live)setError(e);});return()=>{live=false;};},[]);
  const changeMode = () => {
    setReset(false);setCreating(v => !v); setError(null); setNotice(''); setShowPw(false);
    setForm(v => ({ ...v, password: '' }));
    setRegistration({ name: '', confirm: '' });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    setError(null);
    setNotice('');
    if (creating && form.password !== registration.confirm) { setError(new Error('Passwords do not match.')); return; }
    if ((creating || reset) && !passwordValid(role, form.password)) { setError(new Error(`Use at least ${role === 'admin' ? 15 : 12} characters, uppercase, lowercase, number and special character (maximum 72 UTF-8 bytes).`)); return; }
    submitLock.current = true;
    setBusy(true);
    try {
      if (creating || reset) {
        setChallenge(await api.startCode({role,email:form.email,purpose:creating?'register':'reset'})); return;
      }
      const user = await login(form.email, form.password, role);
      // The selected account type must match the real role of the account.
      if (user.role !== role) {
        logout();
        const chosen = ROLES.find((r) => r.value === role).label;
        setError(new Error(`This is not a ${chosen} account. Please select the correct account type.`));
        return;
      }
      navigate(HOME_BY_ROLE[user.role], { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  };

  if(challenge) return <StaffCode challenge={challenge} setChallenge={setChallenge} details={{password:form.password,name:registration.name}} onBack={()=>setChallenge(null)} onDone={msg=>{setChallenge(null);setReset(false);setCreating(false);setShowPw(false);setRegistration({name:'',confirm:''});setForm({...form,password:''});setNotice(msg);}}/>;
  return (
    <div className="lg-page">
      <div className="lg-auth-shell">
        <section className="lg-visual-panel" aria-label="Bamboo Chick welcome panel">
          {loginImage && <MediaImage key={loginImage} className="lg-site-photo" value={loginImage} alt="" fetchPriority="high" fallback={null} />}
          <div className="lg-visual-topline">
            <Link className="lg-brand lg-brand-light" to="/" aria-label="Bamboo Chick home">
              <img src="/Bamboo-Chick-logo.png" alt="Bamboo Chick" />
            </Link>
            <Link className="lg-back-link" to="/">Back to website <span aria-hidden="true">→</span></Link>
          </div>

          <div className="lg-visual-copy">
            <p className="lg-eyebrow">Bamboo Chick</p>
            <h1>Capturing Moments,<br /><em>Creating Memories</em></h1>
          </div>
        </section>

        <section className="lg-form-panel">
          <div className="lg-form-wrap">
            <div className="lg-mobile-brand">
              <Link className="lg-brand" to="/" aria-label="Bamboo Chick home"><img src="/Bamboo-Chick-logo.png" alt="Bamboo Chick" /></Link>
            </div>
            <div className="lg-form-heading">
              <p className="lg-eyebrow">{creating ? "Staff registration" : "Welcome back"}</p>
              <h2>{creating ? <>Create your<br /><span>staff account</span></> : <>{reset?"Reset password for":"Sign in to"}<br /><span>your account</span></>}</h2>
              <p className="lg-heading-copy">{creating ? "Create your account with the five-digit code we email to you." : "Choose your account type to continue securely."}</p>
            </div>

            <ErrorBox error={error} />
            {notice && <p className="lg-form-status" role="status">{notice}</p>}
            <form onSubmit={submit}>
              <fieldset className="lg-role-picker" disabled={busy}>
                <legend>Account type</legend>
                {ROLES.map((r) => (
                  <label key={r.value} className={`lg-role-option${role === r.value ? ' lg-selected' : ''}`}>
                    <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} />
                    <span className="lg-role-icon">{r.icon}</span>
                    <span><strong>{r.label}</strong><small>{r.hint}</small></span>
                    <span className="lg-radio-dot" />
                  </label>
                ))}
              </fieldset>

              {creating && <div className="lg-field-group">
                <label htmlFor="staff-name">Full name</label>
                <input id="staff-name" readOnly={busy} autoComplete="name" maxLength={100} value={registration.name} onChange={e => setRegistration(v => ({ ...v, name: e.target.value }))} required />
              </div>}
              <div className="lg-field-group">
                <label htmlFor="em">Email address</label>
                <input id="em" readOnly={busy} type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>

              <div className="lg-field-group">
                <div className="lg-label-row"><label htmlFor="pw">{reset?"New password":"Password"}</label></div>
                <div className="lg-password-field">
                  <input id="pw" readOnly={busy} type={showPw ? 'text' : 'password'} autoComplete={creating || reset ? 'new-password' : 'current-password'} placeholder="Enter your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                  <button className="lg-password-toggle" type="button" aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw((v) => !v)}><span aria-hidden="true" style={{pointerEvents:'none'}}><UseAnimations animation={visibility} size={32} active={showPw} strokeColor="#243d2c" /></span></button>
                </div>
                <small>At least {role === 'admin' ? 15 : 12} characters with uppercase, lowercase, number and special character.</small>
              </div>

              {creating && <>
                <div className="lg-field-group">
                  <label htmlFor="staff-confirm">Confirm password</label>
                  <input id="staff-confirm" readOnly={busy} type={showPw ? 'text' : 'password'} autoComplete="new-password" value={registration.confirm} onChange={e => setRegistration(v => ({ ...v, confirm: e.target.value }))} required />
                </div>
              </>}
              <button className="lg-submit-button" disabled={busy}>{busy ? (creating ? 'Creating account…' : 'Logging in…') : <>{creating ? 'Create account' : 'Continue'} <span aria-hidden="true">→</span></>}</button>
            </form>
            {!creating && <button className="lg-text-button" disabled={busy} onClick={()=>{setReset(!reset);setNotice("");setError(null);setShowPw(false);setForm({...form,password:""});}}>{reset?"Back to sign in":"Forgot password?"}</button>}
            <p className="lg-signup-prompt">{creating ? "Already have an account? " : "New staff member? "}<button type="button" className="lg-text-button" onClick={changeMode} disabled={busy}>{creating ? "Sign in" : "Create staff account"}</button></p>
          </div>
        </section>
      </div>
    </div>
  );
}