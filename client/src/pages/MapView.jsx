import { useState, useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker, Polyline } from 'react-leaflet';
import axios from 'axios';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const attractionIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const hotelIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const restaurantIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

function hasCoords(place) {
  return (
    place?.latitude !== null
    && place?.latitude !== undefined
    && place?.longitude !== null
    && place?.longitude !== undefined
  );
}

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
  if (meters === null || meters === undefined) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  if (meters < 10_000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters / 1000)} km`;
}

function googleDirectionsUrl(place, userLocation) {
  if (place?.latitude === null || place?.latitude === undefined) return null;
  if (place?.longitude === null || place?.longitude === undefined) return null;
  const params = new URLSearchParams({
    api: '1',
    destination: `${place.latitude},${place.longitude}`,
    travelmode: 'driving'
  });
  if (userLocation?.lat && userLocation?.lng) {
    params.set('origin', `${userLocation.lat},${userLocation.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function MapView() {
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [sortNearest, setSortNearest] = useState(false);

  const [userLocation, setUserLocation] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [tracking, setTracking] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [hasAutoCentered, setHasAutoCentered] = useState(false);
  const [hasFitBounds, setHasFitBounds] = useState(false);

  const mapRef = useRef(null);
  const watchIdRef = useRef(null);

  useEffect(() => {
    fetchPlaces();
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation?.clearWatch) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!tracking) return;
    if (!userLocation) return;
    if (hasAutoCentered) return;
    if (!mapRef.current) return;

    mapRef.current.setView([userLocation.lat, userLocation.lng], Math.max(mapRef.current.getZoom(), 13), { animate: true });
    setHasAutoCentered(true);
  }, [tracking, userLocation, hasAutoCentered]);

  const fetchPlaces = async () => {
    try {
      const response = await axios.get('/api/map/places');
      setPlaces(response.data);
    } catch (error) {
      console.error('Error fetching places:', error);
    } finally {
      setLoading(false);
    }
  };

  const placesWithCoords = useMemo(
    () => places.filter((place) => hasCoords(place)),
    [places]
  );

  const missingCoordsSummary = useMemo(() => {
    const summary = { total: 0, attraction: 0, hotel: 0, restaurant: 0 };
    places.forEach((place) => {
      if (hasCoords(place)) return;
      summary.total += 1;
      if (summary[place.type] !== undefined) {
        summary[place.type] += 1;
      }
    });
    return summary;
  }, [places]);

  useEffect(() => {
    if (hasFitBounds) return;
    if (tracking) return;
    if (!mapRef.current) return;
    if (placesWithCoords.length === 0) return;

    const map = mapRef.current;
    if (placesWithCoords.length === 1) {
      const place = placesWithCoords[0];
      map.setView([place.latitude, place.longitude], 13, { animate: true });
    } else {
      const bounds = L.latLngBounds(
        placesWithCoords.map((place) => [place.latitude, place.longitude])
      );
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 12 });
    }
    setHasFitBounds(true);
  }, [hasFitBounds, placesWithCoords, tracking]);

  const startTracking = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported on this device/browser.');
      return;
    }

    setLocationError('');
    setTracking(true);
    setHasAutoCentered(false);

    if (watchIdRef.current !== null && navigator.geolocation?.clearWatch) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          updatedAt: Date.now()
        });
      },
      (err) => {
        setLocationError(err?.message || 'Unable to access your location.');
        if (watchIdRef.current !== null && navigator.geolocation?.clearWatch) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        setTracking(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10_000,
        timeout: 15_000
      }
    );
  };

  const stopTracking = () => {
    if (watchIdRef.current !== null && navigator.geolocation?.clearWatch) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTracking(false);
  };

  const centerOnUser = () => {
    if (!userLocation || !mapRef.current) return;
    mapRef.current.setView([userLocation.lat, userLocation.lng], Math.max(mapRef.current.getZoom(), 13), { animate: true });
  };

  const getIcon = (type) => {
    switch (type) {
      case 'attraction': return attractionIcon;
      case 'hotel': return hotelIcon;
      case 'restaurant': return restaurantIcon;
      default: return attractionIcon;
    }
  };

  const filteredPlaces = filter === 'all'
    ? places.slice()
    : places.filter(p => p.type === filter);

  if (sortNearest && userLocation) {
    filteredPlaces.sort((a, b) => {
      const aHas = hasCoords(a);
      const bHas = hasCoords(b);
      if (!aHas && !bHas) return 0;
      if (!aHas) return 1;
      if (!bHas) return -1;

      const da = haversineMeters(userLocation.lat, userLocation.lng, a.latitude, a.longitude);
      const db = haversineMeters(userLocation.lat, userLocation.lng, b.latitude, b.longitude);
      return da - db;
    });
  }

  const selectedDistanceMeters = (userLocation && hasCoords(selectedPlace))
    ? haversineMeters(userLocation.lat, userLocation.lng, selectedPlace.latitude, selectedPlace.longitude)
    : null;

  const selectedDirectionsUrl = googleDirectionsUrl(selectedPlace, userLocation);

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Interactive Map</h1>
          <p>Explore all locations on the map</p>
        </div>
      </div>

      <div className="map-filters">
        <button className={`map-filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
        <button className={`map-filter-btn ${filter === 'attraction' ? 'active' : ''}`} onClick={() => setFilter('attraction')}>Attractions</button>
        <button className={`map-filter-btn ${filter === 'hotel' ? 'active' : ''}`} onClick={() => setFilter('hotel')}>Hotels</button>
        <button className={`map-filter-btn ${filter === 'restaurant' ? 'active' : ''}`} onClick={() => setFilter('restaurant')}>Restaurants</button>

        <button
          className={`map-filter-btn ${tracking ? 'active' : ''}`}
          onClick={tracking ? stopTracking : startTracking}
        >
          {tracking ? 'Stop Tracking' : 'Track My Location'}
        </button>

        {userLocation && (
          <button className="map-filter-btn" onClick={centerOnUser}>
            Center on Me
          </button>
        )}

        {userLocation && (
          <button
            className={`map-filter-btn ${sortNearest ? 'active' : ''}`}
            onClick={() => setSortNearest(!sortNearest)}
          >
            Nearest
          </button>
        )}

        {selectedPlace && (
          <button className="map-filter-btn" onClick={() => setSelectedPlace(null)}>
            Clear Selection
          </button>
        )}
      </div>

      {locationError && <div className="error-message">{locationError}</div>}
      {missingCoordsSummary.total > 0 && (
        <div className="error-message">
          {missingCoordsSummary.total} places are missing coordinates and will not appear on the map.
          {' '}Attractions: {missingCoordsSummary.attraction}, Hotels: {missingCoordsSummary.hotel}, Restaurants: {missingCoordsSummary.restaurant}.
        </div>
      )}

      {selectedPlace && (
        <div
          style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--gray-200)',
            boxShadow: 'var(--shadow-sm)',
            padding: '14px 16px',
            marginBottom: '16px'
          }}
        >
          <div style={{ fontSize: 13, color: 'var(--gray-600)' }}>Selected destination</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 800, color: 'var(--gray-900)' }}>
              {selectedPlace.name}
            </div>
            <div style={{ fontSize: 13, color: 'var(--gray-600)' }}>
              {selectedPlace.city}
            </div>
          </div>
          {userLocation && (
            <div style={{ marginTop: 8, fontSize: 14, color: 'var(--gray-700)' }}>
              Distance from you: <strong>{formatDistance(selectedDistanceMeters)}</strong>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            {selectedDirectionsUrl && (
              <a
                href={selectedDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="map-filter-btn active"
                style={{ textDecoration: 'none' }}
              >
                Navigate
              </a>
            )}
          </div>
        </div>
      )}

      <div className="map-container">
        <MapContainer 
          ref={mapRef}
          center={[48.8566, 2.3522]} 
          zoom={4} 
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {userLocation && (
            <>
              {typeof userLocation.accuracy === 'number' && (
                <Circle
                  center={[userLocation.lat, userLocation.lng]}
                  radius={Math.max(10, Math.min(userLocation.accuracy, 1500))}
                  pathOptions={{ color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.12 }}
                />
              )}
              <CircleMarker
                center={[userLocation.lat, userLocation.lng]}
                radius={8}
                pathOptions={{ color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 1 }}
              >
                <Popup>
                  <div style={{ minWidth: 180 }}>
                    <h3 style={{ margin: '0 0 6px 0', fontSize: '16px' }}>You</h3>
                    {typeof userLocation.accuracy === 'number' && (
                      <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                        Accuracy: ~{Math.round(userLocation.accuracy)}m
                      </p>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            </>
          )}

          {userLocation && hasCoords(selectedPlace) && (
            <Polyline
              positions={[
                [userLocation.lat, userLocation.lng],
                [selectedPlace.latitude, selectedPlace.longitude]
              ]}
              pathOptions={{ color: '#6366f1', weight: 4, opacity: 0.7 }}
            />
          )}
          {filteredPlaces.map((place) => (
            hasCoords(place) && (
              <Marker 
                key={`${place.type}-${place.id}`}
                position={[place.latitude, place.longitude]}
                icon={getIcon(place.type)}
                eventHandlers={{
                  click: () => setSelectedPlace(place),
                }}
              >
                <Popup>
                  <div style={{ minWidth: '200px' }}>
                    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px' }}>{place.name}</h3>
                    <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#666' }}>{place.city}</p>
                    <p style={{ margin: '0', fontSize: '13px' }}>{place.description?.substring(0, 100)}...</p>
                    {userLocation && (
                      <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: '#475569' }}>
                        Distance: <strong>{formatDistance(haversineMeters(userLocation.lat, userLocation.lng, place.latitude, place.longitude))}</strong>
                      </p>
                    )}
                    <span style={{ 
                      display: 'inline-block', 
                      marginTop: '8px', 
                      padding: '4px 8px', 
                      background: place.type === 'attraction' ? '#fee2e2' : place.type === 'hotel' ? '#dbeafe' : '#dcfce7',
                      color: place.type === 'attraction' ? '#dc2626' : place.type === 'hotel' ? '#2563eb' : '#16a34a',
                      borderRadius: '4px',
                      fontSize: '11px',
                      textTransform: 'capitalize'
                    }}>{place.type}</span>

                    {googleDirectionsUrl(place, userLocation) && (
                      <div style={{ marginTop: 12 }}>
                        <a
                          href={googleDirectionsUrl(place, userLocation)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="map-filter-btn active"
                          style={{ textDecoration: 'none', padding: '8px 14px', fontSize: 13 }}
                          onClick={() => setSelectedPlace(place)}
                        >
                          Navigate
                        </a>
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            )
          ))}
        </MapContainer>
      </div>
    </div>
  );
}

export default MapView;
