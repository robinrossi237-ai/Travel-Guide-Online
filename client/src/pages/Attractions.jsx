import { useState, useEffect } from 'react';
import axios from 'axios';
import { MapPin, Clock, Heart, Star } from 'lucide-react';
import { formatCurrency } from '../utils/currency';

function Attractions() {
  const [attractions, setAttractions] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '' });
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [attRes, favRes] = await Promise.all([
        axios.get('/api/attractions'),
        axios.get('/api/favorites')
      ]);
      setAttractions(attRes.data);
      setFavorites(favRes.data.filter(f => f.attraction_id).map(f => f.attraction_id));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorite = async (attractionId) => {
    try {
      if (favorites.includes(attractionId)) {
        const fav = await axios.get('/api/favorites');
        const toRemove = fav.data.find(f => f.attraction_id === attractionId);
        if (toRemove) {
          await axios.delete(`/api/favorites/${toRemove.id}`);
          setFavorites(favorites.filter(id => id !== attractionId));
        }
      } else {
        await axios.post('/api/favorites', { attraction_id: attractionId });
        setFavorites([...favorites, attractionId]);
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  const submitReview = async () => {
    try {
      await axios.post('/api/reviews', {
        attraction_id: selectedItem.id,
        rating: reviewData.rating,
        comment: reviewData.comment
      });
      setMessage('Review submitted! It will be visible after approval.');
      setShowReviewModal(false);
      setReviewData({ rating: 5, comment: '' });
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      console.error('Error submitting review:', error);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Tourist Attractions</h1>
        <p>Discover amazing places around the world</p>
      </div>

      {message && <div className="success-message">{message}</div>}

      <div className="cards-grid">
        {attractions.map((attraction) => (
          <div key={attraction.id} className="card">
            <div 
              className="card-image" 
              style={{ backgroundImage: `url(${attraction.image_url || 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800'})` }}
            >
              <span className="card-badge">{attraction.city}</span>
            </div>
            <div className="card-content">
              <h3>{attraction.name}</h3>
              <p>{attraction.description?.substring(0, 100)}...</p>
              <div className="card-meta">
                <span>{formatCurrency(attraction.entry_fee)}</span>
                <span><Clock size={14} /> {attraction.best_time}</span>
              </div>
              <div className="card-actions">
                <button 
                  className={`btn-favorite ${favorites.includes(attraction.id) ? 'active' : ''}`}
                  onClick={() => toggleFavorite(attraction.id)}
                >
                  <Heart size={16} /> {favorites.includes(attraction.id) ? 'Saved' : 'Save'}
                </button>
                <button 
                  className="btn-review"
                  onClick={() => { setSelectedItem(attraction); setShowReviewModal(true); }}
                >
                  <Star size={16} /> Review
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showReviewModal && (
        <div className="modal-overlay" onClick={() => setShowReviewModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Review {selectedItem?.name}</h2>
            <div className="form-group">
              <label>Rating</label>
              <div className="star-rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button 
                    key={star} 
                    className={star <= reviewData.rating ? 'active' : ''}
                    onClick={() => setReviewData({ ...reviewData, rating: star })}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label>Comment</label>
              <textarea
                value={reviewData.comment}
                onChange={(e) => setReviewData({ ...reviewData, comment: e.target.value })}
                placeholder="Share your experience..."
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '2px solid #e0e0e0', minHeight: '100px' }}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowReviewModal(false)}>Cancel</button>
              <button className="btn" onClick={submitReview}>Submit Review</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Attractions;
