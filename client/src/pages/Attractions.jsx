import { useState, useEffect } from 'react';
import axios from 'axios';
import { Clock, Heart, Star, Calendar, Edit, Plus } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatCurrency } from '../utils/currency';
import ListingModal from '../components/ListingModal';

function Attractions() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [attractions, setAttractions] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '' });
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [showListingModal, setShowListingModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedBookingItem, setSelectedBookingItem] = useState(null);
  const [bookingData, setBookingData] = useState({ visit_date: '', guests: 1, notes: '' });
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
        const attRes = await axios.get('/api/attractions');
        setAttractions(attRes.data);
        setFavorites([]);
        return;
      }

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

  const openCreate = () => {
    setEditingItem(null);
    setShowListingModal(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setShowListingModal(true);
  };

  const toggleFavorite = async (attractionId) => {
    if (isAdmin) return;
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
      setMessageType('success');
      setMessage('Review submitted! It will be visible after approval.');
      setShowReviewModal(false);
      setReviewData({ rating: 5, comment: '' });
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      console.error('Error submitting review:', error);
    }
  };

  const openBooking = (attraction) => {
    if (paymentProofPreviewUrl && paymentProofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
    }
    setSelectedBookingItem(attraction);
    setBookingData({ visit_date: '', guests: 1, notes: '' });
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

  const submitBooking = async () => {
    if (!selectedBookingItem) return;
    if (!bookingData.visit_date) {
      setBookingError('Visit date is required.');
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
        attraction_id: selectedBookingItem.id,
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
          <h1>Tourist Attractions</h1>
          <p>Discover amazing places around the world</p>
        </div>
        {isAdmin && (
          <button className="btn-add" onClick={openCreate}>
            <Plus size={18} /> Add Attraction
          </button>
        )}
      </div>

      {message && (
        <div className={messageType === 'error' ? 'error-message' : 'success-message'}>
          {message}
        </div>
      )}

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
                {isAdmin ? (
                  <button className="btn-edit" onClick={() => openEdit(attraction)}>
                    <Edit size={16} /> Edit
                  </button>
                ) : (
                  <>
                    <button 
                      className={`btn-favorite ${favorites.includes(attraction.id) ? 'active' : ''}`}
                      onClick={() => toggleFavorite(attraction.id)}
                    >
                      <Heart size={16} /> {favorites.includes(attraction.id) ? 'Saved' : 'Save'}
                    </button>
                    <button className="btn-book" onClick={() => openBooking(attraction)}>
                      <Calendar size={16} /> Book
                    </button>
                    <button 
                      className="btn-review"
                      onClick={() => { setSelectedItem(attraction); setShowReviewModal(true); }}
                    >
                      <Star size={16} /> Review
                    </button>
                  </>
                )}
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

      {showBookingModal && (
        <div className="modal-overlay" onClick={closeBookingModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Book {selectedBookingItem?.name}</h2>

            {bookingError && <div className="error-message">{bookingError}</div>}

            <div className="form-group">
              <label>Visit date *</label>
              <input
                type="date"
                value={bookingData.visit_date}
                onChange={(e) => setBookingData({ ...bookingData, visit_date: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Tickets / Guests</label>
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
          type="attraction"
          isOpen={showListingModal}
          onClose={() => setShowListingModal(false)}
          initialData={editingItem}
          onSaved={fetchData}
        />
      )}
    </div>
  );
}

export default Attractions;
