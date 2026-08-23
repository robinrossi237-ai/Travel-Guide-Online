import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  Compass,
  MapPin,
  Hotel,
  Utensils,
  LocateFixed,
  Search,
  Lock,
  X
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const FILTER_OPTIONS = [
  { key: 'all', label: 'All', icon: Compass },
  { key: 'attraction', label: 'Attractions', icon: MapPin },
  { key: 'hotel', label: 'Hotels', icon: Hotel },
  { key: 'restaurant', label: 'Restaurants', icon: Utensils }
];

const TYPE_CONFIG = {
  attraction: {
    label: 'Attraction',
    icon: MapPin,
    fallbackImage: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=900'
  },
  hotel: {
    label: 'Hotel',
    icon: Hotel,
    fallbackImage: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=900'
  },
  restaurant: {
    label: 'Restaurant',
    icon: Utensils,
    fallbackImage: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900'
  }
};

const RADIUS_OPTIONS = [5, 10, 25, 50, 100];

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return r * c;
}

function formatDistance(meters) {
  if (meters === null || meters === undefined) return '--';
  if (meters < 1000) return `${Math.round(meters)} m`;
  if (meters < 10_000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters / 1000)} km`;
}

function truncate(text, max = 110) {
  if (!text) return '';
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3).trim()}...`;
}

function getSummary(item) {
  return (
    item.description ||
    item.menu_highlights ||
    item.cuisine_type ||
    item.best_time ||
    'Popular with travelers exploring this destination.'
  );
}

function Catalog() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [radiusKm, setRadiusKm] = useState(25);
  const [nearbyOnly, setNearbyOnly] = useState(true);

  const [userLocation, setUserLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState('idle');
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const response = await axios.get('/api/map/places');
        setItems(response.data || []);
      } catch (err) {
        console.error('Error loading catalog:', err);
        setError('Unable to load catalog right now. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, []);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported on this device/browser.');
      return;
    }

    setLocationStatus('loading');
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          updatedAt: Date.now()
        });
        setLocationStatus('active');
        setNearbyOnly(true);
      },
      (err) => {
        setLocationStatus('error');
        setLocationError(err?.message || 'Unable to access your location.');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 60_000,
        timeout: 12_000
      }
    );
  };

  const clearLocation = () => {
    setUserLocation(null);
    setLocationStatus('idle');
    setLocationError('');
  };

  const counts = useMemo(() => {
    const summary = { all: items.length, attraction: 0, hotel: 0, restaurant: 0 };
    items.forEach((item) => {
      if (summary[item.type] !== undefined) {
        summary[item.type] += 1;
      }
    });
    return summary;
  }, [items]);

  const itemsWithDistance = useMemo(() => {
    if (!userLocation) return items.map((item) => ({ ...item, distanceMeters: null }));
    return items.map((item) => {
      const hasCoords = item.latitude !== null && item.latitude !== undefined
        && item.longitude !== null && item.longitude !== undefined;
      const distanceMeters = hasCoords
        ? haversineMeters(userLocation.lat, userLocation.lng, item.latitude, item.longitude)
        : null;
      return { ...item, distanceMeters };
    });
  }, [items, userLocation]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = itemsWithDistance.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (!query) return true;
      const haystack = [
        item.name,
        item.city,
        item.description,
        item.menu_highlights,
        item.cuisine_type
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    if (userLocation && nearbyOnly) {
      const radiusMeters = radiusKm * 1000;
      list = list.filter((item) => item.distanceMeters !== null && item.distanceMeters <= radiusMeters);
    }

    const sorted = list.slice();
    if (userLocation) {
      sorted.sort((a, b) => {
        const aDist = a.distanceMeters;
        const bDist = b.distanceMeters;
        if (aDist === null && bDist === null) return a.name.localeCompare(b.name);
        if (aDist === null) return 1;
        if (bDist === null) return -1;
        return aDist - bDist;
      });
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }, [itemsWithDistance, filterType, search, userLocation, nearbyOnly, radiusKm]);

  const isAuthed = Boolean(user);
  const ctaLink = isAuthed ? '/dashboard' : '/signup';
  const ctaLabel = isAuthed ? 'Open full details' : 'Create free account';
  const ctaSubtext = isAuthed
    ? 'You are signed in. Continue in your dashboard for bookings and full details.'
    : 'Create an account to unlock pricing, contact info, and booking options.';

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div className="catalog-page">
      <nav className="landing-nav catalog-nav">
        <div className="nav-logo">
          <Compass size={32} />
          <span>TourGuide</span>
        </div>
        <div className="nav-links">
          <Link to="/" className="nav-btn">Home</Link>
          <Link to="/catalog" className="nav-btn nav-btn-active">Catalog</Link>
          <Link to="/login" className="nav-btn">Sign In</Link>
          <Link to="/signup" className="nav-btn nav-btn-primary">Get Started</Link>
        </div>
      </nav>

      <section className="catalog-hero">
        <div className="catalog-hero-content">
          <div className="catalog-hero-text">
            <span className="catalog-pill">Public Catalog</span>
            <h1>Browse attractions, hotels, and restaurants in one place.</h1>
            <p>
              Discover what is nearby before you sign up. Create an account to unlock full details,
              booking options, and personalized recommendations.
            </p>
            <div className="catalog-hero-actions">
              <button className="btn-hero-primary" onClick={requestLocation} type="button">
                <LocateFixed size={18} /> Use my location
              </button>
              <Link to={ctaLink} className="btn-hero-secondary">{ctaLabel}</Link>
            </div>
            <p className="catalog-hero-note">{ctaSubtext}</p>
          </div>

          <div className="catalog-hero-card">
            <div className="catalog-hero-card-header">Catalog Snapshot</div>
            <div className="catalog-hero-stats">
              <div>
                <strong>{counts.attraction}</strong>
                <span>Attractions</span>
              </div>
              <div>
                <strong>{counts.hotel}</strong>
                <span>Hotels</span>
              </div>
              <div>
                <strong>{counts.restaurant}</strong>
                <span>Restaurants</span>
              </div>
            </div>
            <div className={`catalog-location-card ${userLocation ? 'active' : ''}`}>
              <div className="catalog-location-title">Your location</div>
              {userLocation ? (
                <>
                  <div className="catalog-location-value">
                    Active {typeof userLocation.accuracy === 'number' ? `(+/-${Math.round(userLocation.accuracy)}m)` : ''}
                  </div>
                  <div className="catalog-location-meta">
                    Filter radius: {radiusKm} km
                  </div>
                  <button className="catalog-link-btn" type="button" onClick={clearLocation}>
                    <X size={14} /> Clear location
                  </button>
                </>
              ) : (
                <>
                  <div className="catalog-location-value">Not enabled</div>
                  <div className="catalog-location-meta">
                    Enable to filter places near you.
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="catalog-content">
        <div className="catalog-toolbar">
          <label className="catalog-search">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search by name, city, or cuisine"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <div className="catalog-toolbar-row">
            <div className="catalog-chips">
              {FILTER_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.key}
                    type="button"
                    className={`map-filter-btn ${filterType === option.key ? 'active' : ''}`}
                    onClick={() => setFilterType(option.key)}
                  >
                    <Icon size={16} />
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="catalog-controls">
              <div className="catalog-radius">
                <label htmlFor="catalog-radius">Radius</label>
                <select
                  id="catalog-radius"
                  value={radiusKm}
                  onChange={(event) => setRadiusKm(Number(event.target.value))}
                  disabled={!userLocation}
                >
                  {RADIUS_OPTIONS.map((value) => (
                    <option key={value} value={value}>{value} km</option>
                  ))}
                </select>
              </div>

              <div className="catalog-toggle">
                <input
                  id="catalog-nearby"
                  type="checkbox"
                  checked={nearbyOnly}
                  onChange={(event) => setNearbyOnly(event.target.checked)}
                  disabled={!userLocation}
                />
                <label htmlFor="catalog-nearby">Nearby only</label>
              </div>

              <button
                type="button"
                className={`catalog-location-btn ${locationStatus === 'active' ? 'active' : ''}`}
                onClick={requestLocation}
              >
                <LocateFixed size={16} />
                {locationStatus === 'loading' ? 'Locating...' : 'Use my location'}
              </button>
            </div>
          </div>
        </div>

        {locationError && <div className="error-message">{locationError}</div>}
        {error && <div className="error-message">{error}</div>}

        <div className="catalog-summary">
          Showing <strong>{filteredItems.length}</strong> of <strong>{counts.all}</strong> places
          {userLocation && nearbyOnly ? ` within ${radiusKm} km` : ''}
        </div>

        {filteredItems.length === 0 ? (
          <div className="empty-state">
            <h3>No matches found</h3>
            <p>Try adjusting your filters or search terms to see more places.</p>
            <div className="catalog-empty-actions">
              <button className="btn btn-secondary" type="button" onClick={() => setSearch('')}>
                Clear search
              </button>
              {userLocation && (
                <button className="btn btn-outline" type="button" onClick={() => setNearbyOnly(false)}>
                  Show all distances
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="cards-grid">
            {filteredItems.map((item) => {
              const config = TYPE_CONFIG[item.type] || TYPE_CONFIG.attraction;
              const TypeIcon = config.icon;
              const imageUrl = item.image_url || config.fallbackImage;
              const summary = truncate(getSummary(item));
              const distanceLabel = userLocation ? formatDistance(item.distanceMeters) : null;

              return (
                <div key={`${item.type}-${item.id}`} className="card catalog-card">
                  <div className="card-image" style={{ backgroundImage: `url(${imageUrl})` }}>
                    <span className="card-badge">{item.city}</span>
                    {distanceLabel && (
                      <span className="catalog-distance">{distanceLabel} away</span>
                    )}
                  </div>
                  <div className="card-content">
                    <div className="catalog-card-title">
                      <h3>{item.name}</h3>
                      <span className={`catalog-type-chip ${item.type}`}>
                        <TypeIcon size={14} />
                        {config.label}
                      </span>
                    </div>
                    <p>{summary}</p>
                    <div className="catalog-meta">
                      <span><MapPin size={14} /> {item.city}</span>
                      {distanceLabel && <span>Distance: {distanceLabel}</span>}
                    </div>

                    <div className="catalog-locked">
                      <div className="catalog-locked-lines">
                        <span></span>
                        <span className="short"></span>
                      </div>
                      <div className="catalog-locked-overlay">
                        <Lock size={16} />
                        {isAuthed ? 'Open full details in your dashboard' : 'Create an account to unlock details'}
                      </div>
                    </div>

                    <div className="catalog-card-actions">
                      <Link to={ctaLink} className="catalog-cta-btn primary">
                        {ctaLabel}
                      </Link>
                     
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="catalog-cta-section">
        <div className="catalog-cta-card">
          <div>
            <h2>Unlock full details and start booking.</h2>
            <p>Create a free account to see pricing, contact info, and availability.</p>
          </div>
          <Link to={ctaLink} className="btn-cta">
            {ctaLabel}
          </Link>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-logo">
            <Compass size={24} />
            <span>TourGuide</span>
          </div>
          <p>Your trusted companion for exploring the world.</p>
        </div>
      </footer>
    </div>
  );
}

export default Catalog;
