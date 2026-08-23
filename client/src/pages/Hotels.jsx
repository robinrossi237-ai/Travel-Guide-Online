import { useState, useEffect } from 'react';
import axios from 'axios';
import { Phone, Star, Heart, Calendar, Edit, Plus } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatCurrency } from '../utils/currency';
import ListingModal from '../components/ListingModal';

function Hotels() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [hotels, setHotels] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [showListingModal, setShowListingModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [bookingData, setBookingData] = useState({ start_date: '', end_date: '', guests: 1, notes: '' });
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
        const hotRes = await axios.get('/api/hotels');
        setHotels(hotRes.data);
        setFavorites([]);
        return;
      }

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

  const openCreate = () => {
    setEditingItem(null);
    setShowListingModal(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setShowListingModal(true);
  };

  const toggleFavorite = async (hotelId) => {
    if (isAdmin) return;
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

  const openBooking = (hotel) => {
    if (paymentProofPreviewUrl && paymentProofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
    }
    setSelectedHotel(hotel);
    setBookingData({ start_date: '', end_date: '', guests: 1, notes: '' });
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
    if (!selectedHotel) return;
    if (!bookingData.start_date || !bookingData.end_date) {
      setBookingError('Check-in and check-out dates are required.');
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
        hotel_id: selectedHotel.id,
        start_date: bookingData.start_date,
        end_date: bookingData.end_date,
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
          <h1>Hotels</h1>
          <p>Find the perfect place to stay</p>
        </div>
        {isAdmin && (
          <button className="btn-add" onClick={openCreate}>
            <Plus size={18} /> Add Hotel
          </button>
        )}
      </div>

      {message && (
        <div className={messageType === 'error' ? 'error-message' : 'success-message'}>
          {message}
        </div>
      )}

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
                {isAdmin ? (
                  <button className="btn-edit" onClick={() => openEdit(hotel)}>
                    <Edit size={16} /> Edit
                  </button>
                ) : (
                  <>
                    <button 
                      className={`btn-favorite ${favorites.includes(hotel.id) ? 'active' : ''}`}
                      onClick={() => toggleFavorite(hotel.id)}
                    >
                      <Heart size={16} /> {favorites.includes(hotel.id) ? 'Saved' : 'Save'}
                    </button>
                    <button className="btn-book" onClick={() => openBooking(hotel)}>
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
            <h2>Book {selectedHotel?.name}</h2>

            {bookingError && <div className="error-message">{bookingError}</div>}

            <div className="form-group">
              <label>Check-in *</label>
              <input
                type="date"
                value={bookingData.start_date}
                onChange={(e) => setBookingData({ ...bookingData, start_date: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Check-out *</label>
              <input
                type="date"
                value={bookingData.end_date}
                onChange={(e) => setBookingData({ ...bookingData, end_date: e.target.value })}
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
          type="hotel"
          isOpen={showListingModal}
          onClose={() => setShowListingModal(false)}
          initialData={editingItem}
          onSaved={fetchData}
        />
      )}
    </div>
  );
}

export default Hotels;
