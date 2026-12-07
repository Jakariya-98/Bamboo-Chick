import { useEffect, useRef, useState } from 'react';
import { MONTH_NAMES, REPORT_YEARS, monthKey } from '../../../shared/reportMonths.mjs';

/** Separate month/year controls based on PR #14, with focus restoration. */
export default function ReportMonthPicker({ month, onChange }) {
  const [pickerMode, setPickerMode] = useState(null);
  const pickerRef = useRef(null);
  const selectedRef = useRef(null);
  const monthTrigger = useRef(null);
  const yearTrigger = useRef(null);
  const [year, monthNumber] = month.split('-').map(Number);
  const close = (restoreFocus = false) => {
    if (restoreFocus) (pickerMode === 'years' ? yearTrigger : monthTrigger).current?.focus();
    setPickerMode(null);
  };
  useEffect(() => {
    if (!pickerMode) return;
    const outside = event => { if (!pickerRef.current?.contains(event.target)) close(); };
    const escape = event => { if (event.key === 'Escape') { event.preventDefault(); close(true); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [pickerMode]);
  useEffect(() => {
    if (pickerMode) {
      selectedRef.current?.focus({ preventScroll: true });
      if (pickerMode === 'years') selectedRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [pickerMode]);
  const select = (value) => {
    onChange(pickerMode === 'years' ? monthKey(value, monthNumber) : monthKey(year, value));
    close(true);
  };
  const handleKeys = event => {
    const options = [...event.currentTarget.querySelectorAll('button')];
    const current = options.indexOf(document.activeElement);
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: pickerMode === 'years' ? -1 : -2, ArrowDown: pickerMode === 'years' ? 1 : 2 };
    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    else if (Object.hasOwn(moves, event.key)) next = Math.max(0, Math.min(options.length - 1, current + moves[event.key]));
    else return;
    event.preventDefault();
    options[next]?.focus();
  };
  return <div className="report-month-picker" ref={pickerRef}>
    <div className="report-month-field">
      <button type="button" ref={monthTrigger} className="report-month-trigger" aria-label={`Choose month, currently ${MONTH_NAMES[monthNumber - 1]}`} aria-expanded={pickerMode === 'months'} onClick={() => setPickerMode(pickerMode === 'months' ? null : 'months')}>{MONTH_NAMES[monthNumber - 1]}</button>
      <button type="button" ref={yearTrigger} className="report-year-trigger" aria-label={`Choose year, currently ${year}`} aria-expanded={pickerMode === 'years'} onClick={() => setPickerMode(pickerMode === 'years' ? null : 'years')}>{year}</button>
      <button type="button" className="report-calendar-icon" aria-label="Open report month picker" aria-expanded={pickerMode === 'months'} onClick={() => setPickerMode(pickerMode === 'months' ? null : 'months')}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M7.5 3v4M16.5 3v4M4 9.5h16"/></svg></button>
    </div>
    {pickerMode && <div className="report-picker-popover">
      <div className={pickerMode === 'years' ? 'report-year-list' : 'report-month-list'} role="group" aria-label={pickerMode === 'years' ? 'Choose a year' : 'Choose a month'} onKeyDown={handleKeys}>
        {(pickerMode === 'years' ? REPORT_YEARS : MONTH_NAMES).map((item, index) => {
          const value = pickerMode === 'years' ? item : index + 1;
          const selected = value === (pickerMode === 'years' ? year : monthNumber);
          return <button type="button" className={`report-${pickerMode === 'years' ? 'year' : 'month'}-option${selected ? ' selected' : ''}`} aria-pressed={selected} key={value} ref={selected ? selectedRef : null} onClick={() => select(value)}>{item}</button>;
        })}
      </div>
    </div>}
  </div>;
}
