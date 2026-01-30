import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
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

function MapView() {
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchPlaces();
  }, []);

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

  const getIcon = (type) => {
    switch (type) {
      case 'attraction': return attractionIcon;
      case 'hotel': return hotelIcon;
      case 'restaurant': return restaurantIcon;
      default: return attractionIcon;
    }
  };

  const filteredPlaces = filter === 'all' 
    ? places 
    : places.filter(p => p.type === filter);

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Interactive Map</h1>
        <p>Explore all locations on the map</p>
      </div>

      <div className="tabs" style={{ marginBottom: '20px' }}>
        <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button>
        <button className={filter === 'attraction' ? 'active' : ''} onClick={() => setFilter('attraction')}>Attractions</button>
        <button className={filter === 'hotel' ? 'active' : ''} onClick={() => setFilter('hotel')}>Hotels</button>
        <button className={filter === 'restaurant' ? 'active' : ''} onClick={() => setFilter('restaurant')}>Restaurants</button>
      </div>

      <div className="map-container">
        <MapContainer 
          center={[48.8566, 2.3522]} 
          zoom={4} 
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {filteredPlaces.map((place) => (
            place.latitude && place.longitude && (
              <Marker 
                key={`${place.type}-${place.id}`}
                position={[place.latitude, place.longitude]}
                icon={getIcon(place.type)}
              >
                <Popup>
                  <div style={{ minWidth: '200px' }}>
                    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px' }}>{place.name}</h3>
                    <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#666' }}>{place.city}</p>
                    <p style={{ margin: '0', fontSize: '13px' }}>{place.description?.substring(0, 100)}...</p>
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
