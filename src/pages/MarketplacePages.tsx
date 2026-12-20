import React, { useMemo, useState } from 'react';
import { Bell, Search, SlidersHorizontal, Heart, RotateCcw } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { CATEGORY_OPTIONS, CategoryIcon } from '../components/CategoryMeta';
import { ListingCard } from '../components/ListingCard';
import { useStore } from '../context/StoreContext';
import type { Category, Condition } from '../types';
import { CONDITIONS } from '../types';

export function HomePage({
  onOpenListing,
  onOpenSearch,
  onOpenNotifications,
  onOpenProfile,
}: {
  onOpenListing: (id: number) => void;
  onOpenSearch: (initialQuery?: string) => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}) {
  const { db, user, favorites, toggleFavorite, unreadNotifications } = useStore();
  const [category, setCategory] = useState<Category | 'All'>('All');
  const [quickQuery, setQuickQuery] = useState('');

  const feed = useMemo(() => {
    return db.listings
      .filter((l) => (l.approvalStatus ?? 'approved') === 'approved')
      .filter((l) => l.status !== 'sold')
      .filter((l) => (category === 'All' ? true : l.category === category))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.listings, category]);

  const firstName = user?.name.split(' ')[0] ?? 'Student';

  return (
    <div className="container stack rise-in mobile-page">
      <div className="row-between home-header-row">
        <div style={{ minWidth: 0 }}>
          <span className="eyebrow">DOrSU Marketplace</span>
          <h1 className="page-title">
            Hi, {firstName}
          </h1>
        </div>
        <div className="row" style={{ gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Notifications"
            onClick={onOpenNotifications}
          >
            <Bell size={18} />
            {unreadNotifications > 0 && <span className="tab-dot" style={{ top: 6, right: 6 }} />}
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            style={{ background: 'none', border: 'none', padding: 0 }}
            aria-label="Profile"
          >
            <Avatar name={user?.name ?? 'User'} photo={user?.photo} size={42} />
          </button>
        </div>
      </div>

      <form
        className="search-pill"
        onSubmit={(e) => {
          e.preventDefault();
          onOpenSearch(quickQuery);
        }}
      >
        <Search size={18} color="var(--text-muted)" />
        <input
          placeholder="Search books, uniforms, gadgets..."
          value={quickQuery}
          onChange={(e) => setQuickQuery(e.target.value)}
        />
        <button
          type="button"
          className="icon-btn"
          style={{ width: 34, height: 34, background: 'var(--primary-light)', border: 'none' }}
          aria-label="Open filters"
          onClick={() => onOpenSearch(quickQuery)}
        >
          <SlidersHorizontal size={16} color="var(--primary)" />
        </button>
      </form>

      <div className="chips-row">
        {CATEGORY_OPTIONS.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip ${category === cat ? 'active' : ''}`}
            onClick={() => setCategory(cat)}
          >
            <CategoryIcon category={cat} size={15} />
            {cat}
          </button>
        ))}
      </div>

      <div className="stack">
        <div className="row-between">
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>
              {category === 'All' ? 'Fresh finds' : category}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {feed.length} {feed.length === 1 ? 'item' : 'items'} from verified students
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onOpenSearch('')}
          >
            See all →
          </button>
        </div>

        {feed.length === 0 ? (
          <div className="card empty-box">
            <div className="empty-icon">
              <Search size={24} />
            </div>
            <h3>No active listings in {category}</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCategory('All')}>
              Show all categories
            </button>
          </div>
        ) : (
          <div className="listings-grid">
            {feed.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                saved={favorites.includes(item.id)}
                onToggleSave={() => toggleFavorite(item.id)}
                onOpen={() => onOpenListing(item.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SearchPage({
  initialQuery = '',
  onOpenListing,
}: {
  initialQuery?: string;
  onOpenListing: (id: number) => void;
}) {
  const { db, favorites, toggleFavorite } = useStore();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<Category | 'All'>('All');
  const [condition, setCondition] = useState<Condition | 'All'>('All');
  const [showSold, setShowSold] = useState(false);
  const [sort, setSort] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.listings
      .filter((l) => (l.approvalStatus ?? 'approved') === 'approved')
      .filter((l) => (showSold ? true : l.status !== 'sold'))
      .filter((l) => (category === 'All' ? true : l.category === category))
      .filter((l) => (condition === 'All' ? true : l.condition === condition))
      .filter((l) =>
        !q
          ? true
          : l.title.toLowerCase().includes(q) ||
            l.description.toLowerCase().includes(q) ||
            l.meetupSpot.toLowerCase().includes(q) ||
            l.sellerName.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (sort === 'price-asc') return a.price - b.price;
        if (sort === 'price-desc') return b.price - a.price;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [db.listings, query, category, condition, showSold, sort]);

  const clearAll = () => {
    setQuery('');
    setCategory('All');
    setCondition('All');
    setShowSold(false);
    setSort('newest');
  };

  return (
    <div className="container stack mobile-page">
      <div>
        <span className="eyebrow">Explore</span>
        <h1 className="page-title">Search listings</h1>
      </div>

      <div className="search-pill">
        <Search size={18} color="var(--text-muted)" />
        <input
          placeholder="Search keyword, meetup spot, or seller..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {(query || category !== 'All' || condition !== 'All' || showSold) && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll}>
            <RotateCcw size={14} /> Clear
          </button>
        )}
      </div>

      <div className="stack-sm">
        <div className="chips-row">
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              <CategoryIcon category={cat} size={15} />
              {cat}
            </button>
          ))}
        </div>

        <div className="chips-row">
          {(['All', ...CONDITIONS] as const).map((cond) => (
            <button
              key={cond}
              type="button"
              className={`chip ${condition === cond ? 'active' : ''}`}
              onClick={() => setCondition(cond)}
            >
              {cond === 'All' ? 'Any condition' : cond}
            </button>
          ))}
        </div>

        <div className="row-between search-controls-row">
          <label
            className="row"
            style={{
              fontSize: 13.5,
              color: 'var(--text-muted)',
              cursor: 'pointer',
              minHeight: 40,
            }}
          >
            <input
              type="checkbox"
              checked={showSold}
              onChange={(e) => setShowSold(e.target.checked)}
              style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
            />
            Show sold items
          </label>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 152, minHeight: 40, padding: '6px 12px', fontSize: 13.5 }}
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'price-asc' | 'price-desc')}
          >
            <option value="newest">Newest first</option>
            <option value="price-asc">Price: Low to high</option>
            <option value="price-desc">Price: High to low</option>
          </select>
        </div>
      </div>

      <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
        Showing {results.length} {results.length === 1 ? 'result' : 'results'}
      </p>

      {results.length === 0 ? (
        <div className="card empty-box">
          <div className="empty-icon">
            <Search size={24} />
          </div>
          <h3>No matches found</h3>
          <p style={{ fontSize: 13 }}>Try another keyword or clear your filters.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={clearAll}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="listings-grid">
          {results.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              saved={favorites.includes(item.id)}
              onToggleSave={() => toggleFavorite(item.id)}
              onOpen={() => onOpenListing(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FavoritesPage({
  onOpenListing,
  onBrowse,
}: {
  onOpenListing: (id: number) => void;
  onBrowse: () => void;
}) {
  const { db, favorites, toggleFavorite } = useStore();
  const savedItems = useMemo(
    () => db.listings.filter((l) => favorites.includes(l.id)),
    [db.listings, favorites],
  );

  return (
    <div className="container stack-lg">
      <div>
        <span className="eyebrow">Bookmarks</span>
        <h1 style={{ fontSize: 26, fontWeight: 700 }}>Saved items</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {savedItems.length} {savedItems.length === 1 ? 'listing' : 'listings'} saved on this device
        </p>
      </div>

      {savedItems.length === 0 ? (
        <div className="card empty-box">
          <div className="empty-icon">
            <Heart size={24} />
          </div>
          <h3>No saved items yet</h3>
          <p style={{ fontSize: 13 }}>Tap the heart icon on any listing to keep track of it here.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={onBrowse}>
            Browse campus finds
          </button>
        </div>
      ) : (
        <div className="listings-grid">
          {savedItems.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              saved
              onToggleSave={() => toggleFavorite(item.id)}
              onOpen={() => onOpenListing(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
