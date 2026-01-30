import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { MapPin, Hotel, Utensils, Map, Heart, Star } from 'lucide-react';

function Dashboard() {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [stats, setStats] = useState({ attractions: 0, hotels: 0, restaurants: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [favRes, attRes, hotRes, resRes] = await Promise.all([
        axios.get('/api/favorites'),
        axios.get('/api/attractions'),
        axios.get('/api/hotels'),
        axios.get('/api/restaurants')
      ]);
      setFavorites(favRes.data);
      setStats({
        attractions: attRes.data.length,
        hotels: hotRes.data.length,
        restaurants: resRes.data.length
      });
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="welcome-section">
        <h2>Welcome back, {user?.full_name}!</h2>
        <p>Discover amazing places and plan your next adventure</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card primary">
          <h3>{stats.attractions}</h3>
          <p>Tourist Attractions</p>
        </div>
        <div className="stat-card">
          <h3>{stats.hotels}</h3>
          <p>Hotels Available</p>
        </div>
        <div className="stat-card">
          <h3>{stats.restaurants}</h3>
          <p>Restaurants</p>
        </div>
        <div className="stat-card">
          <h3>{favorites.length}</h3>
          <p>Your Favorites</p>
        </div>
      </div>

      <h3 className="section-title">Quick Actions</h3>
      <div className="quick-actions">
        <Link to="/attractions" className="quick-action-btn">
          <MapPin size={32} />
          <span>Attractions</span>
        </Link>
        <Link to="/hotels" className="quick-action-btn">
          <Hotel size={32} />
          <span>Hotels</span>
        </Link>
        <Link to="/restaurants" className="quick-action-btn">
          <Utensils size={32} />
          <span>Restaurants</span>
        </Link>
        <Link to="/map" className="quick-action-btn">
          <Map size={32} />
          <span>View Map</span>
        </Link>
      </div>

      <h3 className="section-title" style={{ marginTop: '30px' }}>Your Favorites</h3>
      {favorites.length === 0 ? (
        <div className="favorites-empty">
          <Heart size={48} />
          <p>No favorites yet. Start exploring and save places you love!</p>
        </div>
      ) : (
        <div className="cards-grid">
          {favorites.slice(0, 4).map((fav) => (
            <div key={fav.id} className="card">
              <div 
                className="card-image" 
                style={{ backgroundImage: `url(${fav.item?.image_url || 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800'})` }}
              >
                <span className="card-badge">{fav.item?.type}</span>
              </div>
              <div className="card-content">
                <h3>{fav.item?.name}</h3>
                <p>{fav.item?.city}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Dashboard;
