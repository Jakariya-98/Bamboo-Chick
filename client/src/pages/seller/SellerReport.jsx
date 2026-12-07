import { useSearchParams } from 'react-router';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { tk } from '../../utils/format.js';
import Loading, { ErrorBox } from '../../components/Loading.jsx';

import ReportMonthPicker from '../../components/ReportMonthPicker.jsx';
import { currentMonth, isReportMonth } from '../../../../shared/reportMonths.mjs';

/** "Monthly product sales report" user story */
export default function SellerReport() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('month');
  const month = isReportMonth(requested) ? requested : currentMonth();
  const setMonth = (value) => {
    if (!isReportMonth(value)) return;
    setParams(previous => { const next = new URLSearchParams(previous); next.set('month', value); return next; });
  };
  const { data, error, loading } = useFetch(() => api.monthlyReport(month), [month]);
  const currentReport = data?.month === month ? data : null;
  const max = Math.max(1, ...(currentReport?.products || []).map((p) => p.revenue));

  return (
    <div className="card pad">
      <div className="spread">
        <h3>Product sales report</h3>
        <div className="row noprint">
          <ReportMonthPicker month={month} onChange={setMonth} />
          <button type="button" className="btn ghost sm" disabled={loading || !!error || !currentReport} onClick={() => window.print()}>Export PDF</button>
        </div>
      </div>
      <ErrorBox error={error} />
      {loading ? <Loading /> : currentReport && !error ? (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            {data.month} · {data.orders} orders · {tk(data.productRevenue)} product revenue before discounts · {tk(data.grossTotal)} order totals incl. VAT &amp; delivery · cancelled orders excluded
          </p>
          {data.products.length === 0 ? <p className="muted">No sales in this month.</p> : (
            <>
              <div className="bars">
                {data.products.map((p) => (
                  <div className="bar" key={p.productId}>
                    <span>{p.name}</span>
                    <div className="t"><i style={{ width: `${(p.revenue / max) * 100}%` }} /></div>
                    <b style={{ textAlign: 'right' }}>{tk(p.revenue)}</b>
                  </div>
                ))}
              </div>
              <div className="tablewrap" tabIndex={0} role="region" aria-label="Scrollable table" style={{ marginTop: 18 }}>
                <table>
                  <thead><tr><th>Product</th><th>Units sold</th><th>Revenue</th><th>Share</th></tr></thead>
                  <tbody>
                    {data.products.map((p) => (
                      <tr key={p.productId}><td>{p.name}</td><td>{p.unitsSold}</td><td>{tk(p.revenue)}</td><td>{p.share}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
