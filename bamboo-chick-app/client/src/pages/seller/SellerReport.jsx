import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import { tk } from '../../utils/format.js';
import Loading, { ErrorBox } from '../../components/Loading.jsx';

const thisMonth = () => new Date().toISOString().slice(0, 7);

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const REPORT_YEARS = Array.from({ length: 151 }, (_, index) => 2000 + index);

/** "Monthly product sales report" user story */
export default function SellerReport() {
  const [month, setMonth] = useState(thisMonth());

  const [pickerMode, setPickerMode] = useState(null);
  const pickerRef = useRef(null);
  const selectedYearRef = useRef(null);
  const [year, monthNumber] = month.split('-').map(Number);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!pickerRef.current?.contains(event.target)) setPickerMode(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setPickerMode(null);
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (pickerMode === 'years') {
      selectedYearRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [pickerMode]);

  const selectYear = (selectedYear) => {
    setMonth(`${selectedYear}-${String(monthNumber).padStart(2, '0')}`);
    setPickerMode(null);
  };

  const selectMonth = (selectedMonth) => {
    setMonth(`${year}-${String(selectedMonth).padStart(2, '0')}`);
    setPickerMode(null);
  };

  const { data, error, loading } = useFetch(() => api.monthlyReport(month), [month]);
  const max = Math.max(1, ...(data?.products || []).map((p) => p.revenue));

  return (
    <div className="card pad">
      <div className="spread">
        <h3>Product sales report</h3>
        <div className="row noprint">
          <div className="report-month-picker" ref={pickerRef}>
            <div className="report-month-field">
              <button
                type="button"
                className="report-month-trigger"
                aria-label={`Choose month, currently ${MONTH_NAMES[monthNumber - 1]}`}
                aria-expanded={pickerMode === 'months'}
                onClick={() => setPickerMode(pickerMode === 'months' ? null : 'months')}
              >
                {MONTH_NAMES[monthNumber - 1]}
              </button>

              <button
                type="button"
                className="report-year-trigger"
                aria-label={`Choose year, currently ${year}`}
                aria-expanded={pickerMode === 'years'}
                onClick={() => setPickerMode(pickerMode === 'years' ? null : 'years')}
              >
                {year}
              </button>

              <span className="report-calendar-icon" aria-hidden="true"> <svg viewBox="0 0 24 24" focusable="false"> <rect x="3.5" y="5" width="17" height="16" rx="2" /> <path d="M7.5 3v4M16.5 3v4M4 9.5h16" /> </svg> </span>
            </div>

            {pickerMode && (
              <div className="report-picker-popover">
                {pickerMode === 'years' ? (
                  <div className="report-year-list" role="listbox" aria-label="Choose a year">
                    {REPORT_YEARS.map((item) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={item === year}
                        aria-current={item === year ? 'true' : undefined}
                        className={`report-year-option${item === year ? ' selected' : ''}`}
                        key={item}
                        ref={item === year ? selectedYearRef : null}
                        onClick={() => selectYear(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="report-month-list" role="listbox" aria-label="Choose a month">
                    {MONTH_NAMES.map((item, index) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={index + 1 === monthNumber}
                        className={`report-month-option${index + 1 === monthNumber ? ' selected' : ''}`}
                        key={item}
                        onClick={() => selectMonth(index + 1)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button className="btn ghost sm" onClick={() => window.print()}>Export PDF</button>
        </div>
      </div>
      <ErrorBox error={error} />
      {loading ? <Loading /> : (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            {data.month} · {data.orders} orders · {tk(data.productRevenue)} product revenue · {tk(data.grossTotal)} collected incl. VAT &amp; delivery · cancelled orders excluded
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
              <div className="tablewrap" style={{ marginTop: 18 }}>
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
      )}
    </div>
  );
}
