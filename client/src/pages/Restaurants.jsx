import { useState, useEffect } from 'react';
import axios from 'axios';
import { MapPin, Utensils, Phone, DollarSign, Heart } from 'lucide-react';

function Restaurants() {
  const [restaurants, setRestaurants] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [resRes, favRes] = await Promise.all([
        axios.get('/api/restaurants'),
        axios.get('/api/favorites')
      ]);
      setRestaurants(resRes.data);
      setFavorites(favRes.data.filter(f => f.restaurant_id).map(f => f.restaurant_id));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorite = async (restaurantId) => {
    try {
      if (favorites.includes(restaurantId)) {
        const fav = await axios.get('/api/favorites');
        const toRemove = fav.data.find(f => f.restaurant_id === restaurantId);
        if (toRemove) {
          await axios.delete(`/api/favorites/${toRemove.id}`);
          setFavorites(favorites.filter(id => id !== restaurantId));
        }
      } else {
        await axios.post('/api/favorites', { restaurant_id: restaurantId });
        setFavorites([...favorites, restaurantId]);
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
        <h1>Restaurants</h1>
        <p>Discover local cuisine and dining experiences</p>
      </div>

      <div className="cards-grid">
        {restaurants.map((restaurant) => (
          <div key={restaurant.id} className="card">
            <div 
              className="card-image" 
              style={{ backgroundImage: `url(${restaurant.image_url || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800'})` }}
            >
              <span className="card-badge">{restaurant.city}</span>
            </div>
            <div className="card-content">
              <h3>{restaurant.name}</h3>
              <p>{restaurant.description?.substring(0, 100)}...</p>
              <div className="card-meta">
                <span><Utensils size={14} /> {restaurant.cuisine_type}</span>
                <span><DollarSign size={14} /> {restaurant.price_range}</span>
              </div>
              {restaurant.menu_highlights && (
                <p style={{ marginTop: '8px', fontSize: '13px', color: '#64748b' }}>
                  <strong>Popular:</strong> {restaurant.menu_highlights}
                </p>
              )}
              <div className="card-actions">
                <button 
                  className={`btn-favorite ${favorites.includes(restaurant.id) ? 'active' : ''}`}
                  onClick={() => toggleFavorite(restaurant.id)}
                  style={{ width: '100%' }}
                >
                  <Heart size={16} /> {favorites.includes(restaurant.id) ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Restaurants;
