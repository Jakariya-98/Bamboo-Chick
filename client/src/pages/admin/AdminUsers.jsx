import { useRef, useState } from 'react';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { date } from '../../utils/format.js';
import Loading, { ErrorBox } from '../../components/Loading.jsx';

export default function AdminUsers() {
  const { data, error, loading, reload } = useFetch(() => api.users(), []);
  const [decisionError, setDecisionError] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const decisionLock = useRef(false);
  async function decide(user, decision) {
    if (decisionLock.current) return;
    if (!window.confirm(`${decision === 'approve' ? 'Approve' : 'Reject'} ${user.email} (${user.role})?`)) return;
    decisionLock.current = true; setDecisionError(null); setNotice(''); setBusy(true);
    try {
      const result = await api.decideStaff(user._id, decision);
      setNotice(result.message);
      await reload();
    } catch (err) { setDecisionError(err); }
    finally { decisionLock.current = false; setBusy(false); }
  }
  const pending = (data || []).filter(u => u.staffStatus === 'pending');
  return (
    <>
      <section className="card pad" style={{ marginBottom: 20 }}>
        <h3>Staff account requests ({pending.length})</h3>
        <p className="muted">New staff use a verification code to register. Existing requests awaiting approval appear below.</p>
        <ErrorBox error={decisionError} />
        {notice && <p role="status">{notice}</p>}
        {!loading && !pending.length && <p className="muted">No pending requests.</p>}
      </section>
      <div className="card pad tablewrap" tabIndex={0} role="region" aria-label="Scrollable table">
        <h3>Users</h3>
        <ErrorBox error={error} />
        {loading ? <Loading /> : (
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Last sign-in</th><th>Actions</th></tr></thead>
            <tbody>
              {(data || []).map(u => (
                <tr key={u._id}>
                  <td>{u.name}</td><td>{u.email}</td>
                  <td><span className={`pill ${u.role === 'buyer' ? 'grey' : ''}`}>{u.role}</span></td>
                  <td>{u.staffStatus === 'pending' ? 'Pending' : 'Active'}</td>
                  <td>{date(u.createdAt)}</td><td>{u.lastLoginAt ? date(u.lastLoginAt) : "—"}</td>
                  <td>{u.staffStatus === 'pending' && <div className="row"><button type="button" className="btn sm" disabled={busy} onClick={() => decide(u, 'approve')}>Approve</button><button type="button" className="btn ghost sm" disabled={busy} onClick={() => decide(u, 'reject')}>Reject</button></div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
