import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import { Compass, LayoutGrid, Search, SlidersHorizontal, X } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { CATEGORIES, DIETARY } from '../../lib/format';
import { BowlArt } from '../../components/Art';
import FoodCard from '../../components/FoodCard';
import { FloatingArt, SPRING_SNAPPY, StaggerGroup, StaggerItem } from '../../components/Motion';
import { CategoryIcon, EmptyState, ErrorState, PageHead, Select, SkeletonGrid } from '../../components/ui';

const HOUR_OPTIONS = [
  { value: '', label: 'Any time' },
  { value: '3', label: 'Within 3 hours' },
  { value: '6', label: 'Within 6 hours' },
  { value: '12', label: 'Within 12 hours' },
  { value: '24', label: 'Within 24 hours' },
];

const SORT_OPTIONS = [
  { value: 'expiring', label: 'Earliest deadline' },
  { value: 'recent', label: 'Newest first' },
  { value: 'portions', label: 'Most portions' },
];

export default function Discover() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [dietary, setDietary] = useState('');
  const [minQty, setMinQty] = useState('');
  const [windowHours, setWindowHours] = useState('');
  const [sort, setSort] = useState('expiring');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);
  const controllerRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 320);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (controllerRef.current) controllerRef.current.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    const params = {
      q: debouncedQuery,
      category,
      dietary,
      minQty: minQty ? Number(minQty) : '',
      deadlineBefore:
        windowHours && Number(windowHours) > 0
          ? Math.floor(Date.now() / 1000) + Number(windowHours) * 3600
          : '',
      sort,
    };

    if (!data) setLoading(true);
    setError('');
    api
      .get(`/marketplace${buildQuery(params)}`, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message);
        setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, category, dietary, minQty, windowHours, sort, nonce]);

  const filtersActive = Boolean(debouncedQuery || category || dietary || minQty || windowHours || sort !== 'expiring');

  const clearFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setCategory('');
    setDietary('');
    setMinQty('');
    setWindowHours('');
    setSort('expiring');
  };

  const donations = (data && data.donations) || [];
  const countLabel = useMemo(() => {
    if (!data) return 'Searching the neighbourhood…';
    const count = data.count ?? donations.length;
    return `${count} ${count === 1 ? 'listing' : 'listings'} found`;
  }, [data, donations.length]);

  return (
    <div>
      <PageHead
        title="Discover food"
        sub="Sorted by what needs rescuing first. Request only what your kitchen can use well."
      />

      <div className="discover-hero">
        <h1>What does your kitchen need today?</h1>
        <p className="dh-sub">
          Freshly prepared meals, bakery boxes and pantry staples shared by nearby providers. Most listings
          are minutes away from someone who needs them.
        </p>
        <form
          className="big-search"
          onSubmit={(event) => {
            event.preventDefault();
            setDebouncedQuery(query.trim());
            setNonce((n) => n + 1);
          }}
        >
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search dishes, providers or a craving…"
            aria-label="Search food listings"
          />
          {query && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQuery('');
                setDebouncedQuery('');
              }}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
          <button className="btn btn-primary" type="submit">
            Search
          </button>
        </form>
        <div className="dh-art" aria-hidden="true">
          <FloatingArt amplitude={6} duration={5.2}>
            <BowlArt />
          </FloatingArt>
        </div>
      </div>

      <LayoutGroup id="discover-categories">
        <div className="category-tiles" role="tablist" aria-label="Food categories">
          <button
            type="button"
            role="tab"
            aria-selected={category === ''}
            className={`category-tile ${category === '' ? 'active' : ''}`}
            onClick={() => setCategory('')}
          >
            {category === '' && (
              <motion.span
                layoutId="discover-cat-pill"
                className="category-tile-bg"
                transition={SPRING_SNAPPY}
                aria-hidden="true"
              />
            )}
            <span className="tile-content">
              <span className="tile-art">
                <LayoutGrid size={16} />
              </span>
              All food
            </span>
          </button>
          {CATEGORIES.map((entry) => {
            const active = category === entry.value;
            return (
              <button
                key={entry.value}
                type="button"
                role="tab"
                aria-selected={active}
                className={`category-tile ${active ? 'active' : ''}`}
                onClick={() => setCategory(active ? '' : entry.value)}
              >
                {active && (
                  <motion.span
                    layoutId="discover-cat-pill"
                    className="category-tile-bg"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                  />
                )}
                <span className="tile-content">
                  <span className="tile-art">
                    <CategoryIcon category={entry.value} size={16} />
                  </span>
                  {entry.label}
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <div className="filter-card card">
        <span className="filter-field">
          <SlidersHorizontal size={14} />
          Sort
          <Select
            value={sort}
            options={SORT_OPTIONS}
            onChange={setSort}
            ariaLabel="Sort listings"
          />
        </span>
        <span className="filter-field">
          Diet
          <Select
            value={dietary}
            options={[{ value: '', label: 'Any diet' }, ...DIETARY]}
            onChange={setDietary}
            ariaLabel="Dietary preference"
          />
        </span>
        <span className="filter-field">
          Min portions
          <input
            className="input"
            type="number"
            min="1"
            max="9999"
            value={minQty}
            onChange={(event) => setMinQty(event.target.value)}
            placeholder="Any"
            style={{ minWidth: 82 }}
          />
        </span>
        <span className="filter-field">
          Deadline
          <Select
            value={windowHours}
            options={HOUR_OPTIONS}
            onChange={setWindowHours}
            ariaLabel="Deadline window"
          />
        </span>
        {filtersActive && (
          <button type="button" className="filter-clear" onClick={clearFilters}>
            <X size={13} /> Clear filters
          </button>
        )}
      </div>

      <div className="discover-meta">
        <span className="dm-count">
          {error ? 'Unable to load listings' : countLabel}
          {filtersActive && !error ? <span className="muted"> · filters applied</span> : null}
        </span>
        {category && (
          <span className="badge badge-available">
            <CategoryIcon category={category} size={12} />
            {CATEGORIES.find((entry) => entry.value === category)?.label}
          </span>
        )}
      </div>

      {error ? (
        <ErrorState
          title="Could not load food listings"
          message={error}
          onRetry={() => setNonce((n) => n + 1)}
        />
      ) : loading && !data ? (
        <SkeletonGrid count={6} height={295} />
      ) : donations.length ? (
        <StaggerGroup className="food-grid">
          {donations.map((donation) => (
            <StaggerItem key={donation.id} style={{ display: 'flex' }}>
              <FoodCard donation={donation} />
            </StaggerItem>
          ))}
        </StaggerGroup>
      ) : (
        <EmptyState
          title={filtersActive ? 'No listings match those filters' : 'The marketplace is quiet right now'}
          text={
            filtersActive
              ? 'Try widening the deadline, clearing a filter, or searching for something else.'
              : 'When providers share surplus food, it appears here instantly, soonest deadline first.'
          }
          action={
            filtersActive ? (
              <button className="btn btn-secondary" onClick={clearFilters}>
                <Compass size={15} /> Show all food
              </button>
            ) : (
              <Link to="/app/impact" className="btn btn-secondary">
                See your impact
              </Link>
            )
          }
        />
      )}

      <div className="alert alert-info" style={{ marginTop: 22 }}>
        <Compass size={16} style={{ flexShrink: 0 }} />
        <span>
          Listings are ordered by the nearest deadline, never by who asks loudest. Once a provider accepts
          your request, the collection appears under Collections with pickup details.
        </span>
      </div>
    </div>
  );
}
