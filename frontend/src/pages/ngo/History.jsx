import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ClipboardCheck,
  Download,
  History as HistoryIcon,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import {
  categoryLabel,
  dateInputValue,
  endOfDayInput,
  fmtDateTime,
  fmtNumber,
  monthLabel,
  startOfDayInput,
} from '../../lib/format';
import { CountUp } from '../../components/Motion';
import { EmptyState, ErrorState, PageHead, SkeletonRow } from '../../components/ui';

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export default function NgoHistory() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [ref, setRef] = useState('');
  const [debouncedRef, setDebouncedRef] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedRef(ref.trim()), 320);
    return () => clearTimeout(timer);
  }, [ref]);

  const load = useCallback(async () => {
    setError('');
    const params = {
      from: from ? startOfDayInput(from) : '',
      to: to ? endOfDayInput(to) : '',
      ref: debouncedRef,
    };
    try {
      const result = await api.get(`/history${buildQuery(params)}`);
      setData(result);
    } catch (err) {
      setError(err.message);
    }
  }, [from, to, debouncedRef]);

  useEffect(() => {
    load();
  }, [load]);

  const items = (data && data.history) || [];
  const totals = (data && data.totals) || { collections: 0, portions: 0 };
  const filtersActive = Boolean(from || to || debouncedRef);

  const groups = useMemo(() => {
    const map = new Map();
    for (const row of items) {
      const key = monthLabel(row.completedAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    }
    return Array.from(map.entries());
  }, [items]);

  const clearFilters = () => {
    setFrom('');
    setTo('');
    setRef('');
    setDebouncedRef('');
  };

  const exportCsv = () => {
    const header = ['Collection', 'Food', 'Provider', 'Portions', 'Completed at'];
    const lines = items.map((row) => [
      row.reference,
      `"${row.foodName.replace(/"/g, '""')}"`,
      `"${row.providerName.replace(/"/g, '""')}"`,
      row.quantity,
      `"${fmtDateTime(row.completedAt)}"`,
    ]);
    const csv = [header.join(','), ...lines.map((line) => line.join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mealconnect-received-${dateInputValue(Math.floor(Date.now() / 1000)) || 'history'}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHead
        title="Received history"
        sub="Every completed pickup, kept permanent. Filter by date or collection reference to retrace a delivery."
        actions={
          <button className="btn btn-secondary" onClick={exportCsv} disabled={!items.length}>
            <Download size={15} /> Export CSV
          </button>
        }
      />

      <div className="history-toolbar card">
        <span className="filter-field">
          <CalendarDays size={14} /> From
          <input
            className="input"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            max={to || undefined}
          />
        </span>
        <span className="filter-field">
          To
          <input
            className="input"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            min={from || undefined}
          />
        </span>
        <span className="filter-field" style={{ flex: 1, minWidth: 200 }}>
          <Search size={14} />
          <input
            className="input"
            style={{ flex: 1 }}
            value={ref}
            onChange={(event) => setRef(event.target.value)}
            placeholder="Search by collection reference…"
          />
        </span>
        {filtersActive && (
          <button className="filter-clear" onClick={clearFilters}>
            <X size={13} /> Clear
          </button>
        )}
      </div>

      {error ? (
        <ErrorState
          title="Could not load history"
          message={error}
          onRetry={load}
        />
      ) : !data ? (
        <div className="stack" style={{ '--stack-gap': 10 }}>
          <SkeletonRow height={68} />
          <SkeletonRow height={68} />
          <SkeletonRow height={68} />
          <SkeletonRow height={68} />
        </div>
      ) : (
        <>
          <div className="history-summary">
            <span className="history-pill">
              <ClipboardCheck size={14} />{' '}
              <b className="mono-num">
                <CountUp value={totals.collections} formatter={fmtNumber} />
              </b>{' '}
              {totals.collections === 1 ? 'collection' : 'collections'}
            </span>
            <span className="history-pill">
              <UtensilsCrossed size={14} />{' '}
              <b className="mono-num">
                <CountUp value={totals.portions} formatter={fmtNumber} />
              </b>{' '}
              portions received
            </span>
            {filtersActive && (
              <span className="history-pill">
                <HistoryIcon size={14} /> filtered view
              </span>
            )}
            <span className="tiny muted" style={{ marginLeft: 'auto' }}>
              Records are written once and never edited.
            </span>
          </div>

          {groups.length ? (
            groups.map(([month, rows]) => (
              <div key={month}>
                <div className="history-month">{month}</div>
                <div className="history-list">
                  {rows.map((row) => {
                    const date = new Date(row.completedAt * 1000);
                    return (
                      <div className="history-item card" key={row.collectionId}>
                        <span className="history-date">
                          <span className="hd-day mono-num">{date.getDate()}</span>
                          <span className="hd-month">{MONTHS_SHORT[date.getMonth()]}</span>
                        </span>
                        <div className="history-info">
                          <div className="h-title">{row.foodName}</div>
                          <div className="h-sub">
                            <span>{row.providerName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="mono-code">{row.reference}</span>
                            <span aria-hidden="true">·</span>
                            <span>{categoryLabel(row.category)}</span>
                          </div>
                        </div>
                        <span className="history-qty">
                          <span className="hq-value mono-num">+{row.quantity}</span>
                          <div className="hq-label">portions</div>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              title={filtersActive ? 'No records match this filter' : 'No completed pickups yet'}
              text={
                filtersActive
                  ? 'Try a wider date range, or clear the reference search.'
                  : 'Once a provider completes your handover, it is recorded here permanently.'
              }
              action={
                filtersActive ? (
                  <button className="btn btn-secondary" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : (
                  <Link to="/app/discover" className="btn btn-primary">
                    Discover food
                  </Link>
                )
              }
              art={!filtersActive}
            />
          )}
        </>
      )}
    </div>
  );
}
