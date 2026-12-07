import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { mediaUrl } from '../utils/media.js';
export default function StaffCode({
  challenge,
  setChallenge,
  details,
  onDone,
  onBack,
}) {
  const [code, setCode] = useState(''),
    [now, setNow] = useState(Date.now()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [ended,setEnded]=useState(false);
  const [logo, setLogo] = useState('/about/bamboo-chick-mark.png');
  useEffect(() => {
    let live = true;
    api
      .about()
      .then((a) => {
        if (live && a?.hero?.logoImage) setLogo(mediaUrl(a.hero.logoImage));
      })
      .catch(() => {});
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  const seconds = Math.max(
    0,
    Math.ceil((Date.parse(challenge.expires) - now) / 1000),
  );
  async function act(resend) {
    setBusy(true);
    setError('');
    try {
      if (resend) {
        setChallenge(await api.resendCode(challenge.id));
        setCode('');
        setNow(Date.now());
      } else {
        const r = await api.verifyCode(challenge.id, { ...details, code });
        onDone(r.message);
      }
    } catch (e) {
      setError(e.message);
      if(/five incorrect|exhausted|restart the verification/i.test(e.message))setEnded(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card pad staff-code">
      <img src={logo} alt="Bamboo Chick" width="88" className="logo-3d-mark" />
      <h1>Verify your staff account</h1>
      <p>
        We sent a five-digit code to the email address you entered. Enter it
        below. If it does not arrive, check your spam folder.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          act(false);
        }}
      >
        <label>
          Five-digit code
          <input
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{5}"
            maxLength={5}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <p>
          {seconds ? 'Expires in ' + seconds + ' seconds.' : 'Code expired.'}
        </p>
        <button className="btn" disabled={busy || ended || !seconds}>
          Verify code
        </button>
      </form>
      <button
        className="btn ghost"
        disabled={busy || ended || !challenge.resendsLeft}
        onClick={() => act(true)}
      >
        Resend ({challenge.resendsLeft} left)
      </button>
      <button className="btn ghost" disabled={busy} onClick={onBack}>
        Start again
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
