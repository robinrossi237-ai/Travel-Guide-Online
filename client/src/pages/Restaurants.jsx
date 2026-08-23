import { useState, useEffect } from 'react';
import axios from 'axios';
import { Utensils, Coins, Heart, Calendar, Edit, Plus } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import ListingModal from '../components/ListingModal';
import { formatCurrency } from '../utils/currency';

function Restaurants() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [restaurants, setRestaurants] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [showListingModal, setShowListingModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [bookingData, setBookingData] = useState({ visit_date: '', guests: 2, notes: '' });
  const [paymentProof, setPaymentProof] = useState(null);
  const [paymentProofPreviewUrl, setPaymentProofPreviewUrl] = useState(null);
  const [bookingError, setBookingError] = useState('');
  const [bookingSaving, setBookingSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (paymentProofPreviewUrl && paymentProofPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(paymentProofPreviewUrl);
      }
    };
  }, [paymentProofPreviewUrl]);

  
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      if (isAdmin) {
        const resRes = await axios.get('/api/restaurants');
        setRestaurants(resRes.data);
        setFavorites([]);
        return;
      }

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

  const openCreate = () => {
    setEditingItem(null);
    setShowListingModal(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setShowListingModal(true);
  };

  const toggleFavorite = async (restaurantId) => {
    if (isAdmin) return;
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

  const openBooking = (restaurant) => {
    if (paymentProofPreviewUrl && paymentProofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
    }
    setSelectedRestaurant(restaurant);
    setBookingData({ visit_date: '', guests: 2, notes: '' });
    setPaymentProof(null);
    setPaymentProofPreviewUrl(null);
    setBookingError('');
    setShowBookingModal(true);
  };

  const closeBookingModal = () => {
    if (paymentProofPreviewUrl && paymentProofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
    }
    setPaymentProof(null);
    setPaymentProofPreviewUrl(null);
    setBookingError('');
    setShowBookingModal(false);
  };

  const onPaymentProofChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (paymentProofPreviewUrl && paymentProofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
    }
    setPaymentProof(file);
    setPaymentProofPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const formatRestaurantPrice = (restaurant) => {
    const min = Number(restaurant?.price_range_min_fcfa);
    const max = Number(restaurant?.price_range_max_fcfa);
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return `${formatCurrency(min)} - ${formatCurrency(max)}`;
    }

    const raw = String(restaurant?.price_range || '').trim();
    if (!raw) return '-';

    if (/^\$+$/.test(raw)) {
      const tierLabels = {
        1: 'Budget',
        2: 'Moderate',
        3: 'Upscale',
        4: 'Fine Dining',
      };
      return tierLabels[raw.length] || `Tier ${raw.length}`;
    }

    const withoutDollar = raw.replace(/\$/g, '').trim();
    return withoutDollar || raw;
  };

  const submitBooking = async () => {
    if (!selectedRestaurant) return;
    if (!bookingData.visit_date) {
      setBookingError('Reservation date is required.');
      return;
    }
    if (!paymentProof) {
      setBookingError('Payment proof image is required.');
      return;
    }

    setBookingSaving(true);
    setBookingError('');

    let bookingId = null;

    try {
      const res = await axios.post('/api/bookings', {
        restaurant_id: selectedRestaurant.id,
        visit_date: bookingData.visit_date,
        guests: bookingData.guests,
        notes: bookingData.notes
      });

      bookingId = res.data.id;

      const form = new FormData();
      form.append('file', paymentProof);
      await axios.post(`/api/bookings/${bookingId}/payment-proof`, form);

      closeBookingModal();
      setMessageType('success');
      setMessage(`Booking created (${res.data.reference}). Payment proof uploaded. Awaiting approval.`);
      setTimeout(() => setMessage(''), 5000);
    } catch (error) {
      if (bookingId) {
        closeBookingModal();
        setMessageType('error');
        setMessage('Booking created, but proof upload failed. Please upload in Bookings.');
        setTimeout(() => setMessage(''), 6000);
      } else {
        setBookingError(error.response?.data?.error || 'Unable to create booking. Please try again.');
      }
      console.error('Booking error:', error);
    } finally {
      setBookingSaving(false);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Restaurants</h1>
          <p>Discover local cuisine and dining experiences</p>
        </div>
        {isAdmin && (
          <button className="btn-add" onClick={openCreate}>
            <Plus size={18} /> Add Restaurant
          </button>
        )}
      </div>

      {message && (
        <div className={messageType === 'error' ? 'error-message' : 'success-message'}>
          {message}
        </div>
      )}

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
                <span><Coins size={14} /> {formatRestaurantPrice(restaurant)}</span>
              </div>
              {restaurant.menu_highlights && (
                <p style={{ marginTop: '8px', fontSize: '13px', color: '#64748b' }}>
                  <strong>Popular:</strong> {restaurant.menu_highlights}
                </p>
              )}
              <div className="card-actions">
                {isAdmin ? (
                  <button className="btn-edit" onClick={() => openEdit(restaurant)}>
                    <Edit size={16} /> Edit
                  </button>
                ) : (
                  <>
                    <button 
                      className={`btn-favorite ${favorites.includes(restaurant.id) ? 'active' : ''}`}
                      onClick={() => toggleFavorite(restaurant.id)}
                    >
                      <Heart size={16} /> {favorites.includes(restaurant.id) ? 'Saved' : 'Save'}
                    </button>
                    <button className="btn-book" onClick={() => openBooking(restaurant)}>
                      <Calendar size={16} /> Book
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showBookingModal && (
        <div className="modal-overlay" onClick={closeBookingModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Reserve {selectedRestaurant?.name}</h2>

            {bookingError && <div className="error-message">{bookingError}</div>}

            <div className="form-group">
              <label>Date *</label>
              <input
                type="date"
                value={bookingData.visit_date}
                onChange={(e) => setBookingData({ ...bookingData, visit_date: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Guests</label>
              <input
                type="number"
                min="1"
                max="50"
                value={bookingData.guests}
                onChange={(e) => setBookingData({ ...bookingData, guests: parseInt(e.target.value, 10) || 1 })}
              />
            </div>

            <div className="form-group">
              <label>Notes (optional)</label>
              <textarea
                value={bookingData.notes}
                onChange={(e) => setBookingData({ ...bookingData, notes: e.target.value })}
                rows="3"
                placeholder="Any special request..."
              />
            </div>

            <div className="form-group">
              <label>Payment Proof Image *</label>
              <input
                type="file"
                accept="image/*"
                onChange={onPaymentProofChange}
              />
              {paymentProofPreviewUrl && (
                <div style={{ marginTop: 12 }}>
                  <img
                    src={paymentProofPreviewUrl}
                    alt="Payment proof preview"
                    style={{
                      width: '100%',
                      maxHeight: 180,
                      objectFit: 'cover',
                      borderRadius: 12,
                      border: '1px solid var(--gray-200)'
                    }}
                  />
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--gray-600)' }}>
                    Preview: {paymentProof?.name || 'Selected image'} ({Math.max(1, Math.round((paymentProof?.size || 0) / 1024))} KB)
                  </div>
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={closeBookingModal} disabled={bookingSaving}>
                Cancel
              </button>
              <button className="btn" onClick={submitBooking} disabled={bookingSaving}>
                {bookingSaving ? 'Creating...' : 'Create Booking'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showListingModal && (
        <ListingModal
          type="restaurant"
          isOpen={showListingModal}
          onClose={() => setShowListingModal(false)}
          initialData={editingItem}
          onSaved={fetchData}
        />
      )}
    </div>
  );
}

export default Restaurants;
