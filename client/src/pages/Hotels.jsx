import { useState, useEffect } from 'react';
import axios from 'axios';
import { MapPin, Phone, Star, Heart } from 'lucide-react';
import { formatCurrency } from '../utils/currency';

function Hotels() {
  const [hotels, setHotels] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [hotRes, favRes] = await Promise.all([
        axios.get('/api/hotels'),
        axios.get('/api/favorites')
      ]);
      setHotels(hotRes.data);
      setFavorites(favRes.data.filter(f => f.hotel_id).map(f => f.hotel_id));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorite = async (hotelId) => {
    try {
      if (favorites.includes(hotelId)) {
        const fav = await axios.get('/api/favorites');
        const toRemove = fav.data.find(f => f.hotel_id === hotelId);
        if (toRemove) {
          await axios.delete(`/api/favorites/${toRemove.id}`);
          setFavorites(favorites.filter(id => id !== hotelId));
        }
      } else {
        await axios.post('/api/favorites', { hotel_id: hotelId });
        setFavorites([...favorites, hotelId]);
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Hotels</h1>
        <p>Find the perfect place to stay</p>
      </div>

      <div className="cards-grid">
        {hotels.map((hotel) => (
          <div key={hotel.id} className="card">
            <div 
              className="card-image" 
              style={{ backgroundImage: `url(${hotel.image_url || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800'})` }}
            >
              <span className="card-badge">{hotel.city}</span>
            </div>
            <div className="card-content">
              <h3>{hotel.name}</h3>
              <p>{hotel.description?.substring(0, 100)}...</p>
              <div className="card-meta">
                <span>{formatCurrency(hotel.price_per_night)}/night</span>
                <span><Star size={14} /> {hotel.rating}</span>
              </div>
              {hotel.contact && (
                <div className="card-meta" style={{ marginTop: '8px' }}>
                  <span><Phone size={14} /> {hotel.contact}</span>
                </div>
              )}
              <div className="card-actions">
                <button 
                  className={`btn-favorite ${favorites.includes(hotel.id) ? 'active' : ''}`}
                  onClick={() => toggleFavorite(hotel.id)}
                  style={{ width: '100%' }}
                >
                  <Heart size={16} /> {favorites.includes(hotel.id) ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Hotels;
