import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import axios from 'axios';
import { Upload, Eye, XCircle } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatCurrency } from '../utils/currency';

function statusBadgeClass(status) {
  switch (status) {
    case 'paid':
    case 'confirmed':
      return 'approved';
    case 'rejected':
      return 'rejected';
    case 'cancelled':
      return 'inactive';
    case 'payment_submitted':
    case 'pending_payment':
    default:
      return 'pending';
  }
}

function bookingDates(booking) {
  if (booking.start_date && booking.end_date) {
    return `${booking.start_date} → ${booking.end_date}`;
  }
  if (booking.visit_date) {
    return booking.visit_date;
  }
  return '—';
}

function bookingTypeLabel(booking) {
  if (booking.attraction_id) return 'Attraction';
  if (booking.hotel_id) return 'Hotel';
  if (booking.restaurant_id) return 'Restaurant';
  return 'Booking';
}

function Bookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [instructions, setInstructions] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') return;
    fetchAll();
  }, [user?.role]);

  useEffect(() => {
    return () => {
      if (uploadPreviewUrl && uploadPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(uploadPreviewUrl);
      }
    };
  }, [uploadPreviewUrl]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [instRes, bookingsRes] = await Promise.all([
        axios.get('/api/payment/instructions'),
        axios.get('/api/bookings')
      ]);
      setInstructions(instRes.data?.instructions || '');
      setBookings(bookingsRes.data || []);
    } catch (error) {
      console.error('Error loading bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  const openUpload = (booking) => {
    if (uploadPreviewUrl && uploadPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }
    setSelectedBooking(booking);
    setUploadFile(null);
    setUploadPreviewUrl(null);
    setTransactionRef('');
    setNote('');
    setUploadError('');
    setShowUploadModal(true);
  };

  const closeUploadModal = () => {
    if (uploadPreviewUrl && uploadPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }
    setUploadFile(null);
    setUploadPreviewUrl(null);
    setTransactionRef('');
    setNote('');
    setUploadError('');
    setShowUploadModal(false);
  };

  const onUploadFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (uploadPreviewUrl && uploadPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }
    setUploadFile(file);
    setUploadPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const submitUpload = async () => {
    if (!selectedBooking) return;
    if (!uploadFile) {
      setUploadError('Please choose an image to upload.');
      return;
    }

    setUploading(true);
    setUploadError('');

    try {
      const form = new FormData();
      form.append('file', uploadFile);
      if (transactionRef.trim()) form.append('transaction_reference', transactionRef.trim());
      if (note.trim()) form.append('note', note.trim());

      await axios.post(`/api/bookings/${selectedBooking.id}/payment-proof`, form);
      closeUploadModal();
      setMessage('Payment proof uploaded. Awaiting admin approval.');
      setTimeout(() => setMessage(''), 4000);
      await fetchAll();
    } catch (error) {
      setUploadError(error.response?.data?.error || 'Upload failed. Please try again.');
      console.error('Upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const viewProof = async (proofId) => {
    try {
      const res = await axios.get(`/api/payment-proofs/${proofId}/file`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      console.error('Error opening proof:', error);
      alert('Unable to open payment proof.');
    }
  };

  const cancelBooking = async (booking) => {
    if (!confirm('Cancel this booking?')) return;
    try {
      await axios.delete(`/api/bookings/${booking.id}`);
      setMessage('Booking cancelled.');
      setTimeout(() => setMessage(''), 3000);
      await fetchAll();
    } catch (error) {
      console.error('Cancel error:', error);
      alert(error.response?.data?.error || 'Unable to cancel booking.');
    }
  };

  if (user?.role === 'admin') {
    return <Navigate to="/dashboard" />;
  }

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Bookings</h1>
          <p style={{ margin: 0, color: 'var(--gray-500)' }}>Upload payment proof and track approval</p>
        </div>
      </div>

      {message && <div className="success-message">{message}</div>}

      <div className="admin-section" style={{ marginTop: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Place</th>
              <th>Dates</th>
              <th>Guests</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '28px', color: 'var(--gray-500)' }}>
                  No bookings yet. Book a hotel, restaurant, or attraction to get started.
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.reference}</strong></td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span><strong>{b.item?.name || bookingTypeLabel(b)}</strong></span>
                      <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>{b.item?.city || '—'}</span>
                    </div>
                  </td>
                  <td>{bookingDates(b)}</td>
                  <td>{b.guests}</td>
                  <td>{formatCurrency(b.amount || 0)}</td>
                  <td>
                    <span className={`status-badge ${statusBadgeClass(b.status)}`}>
                      {String(b.status || '').replaceAll('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <div className="action-btns">
                      {(b.status === 'pending_payment' || b.status === 'rejected') && (
                        <button className="action-btn approve" onClick={() => openUpload(b)}>
                          <Upload size={14} /> Upload Proof
                        </button>
                      )}
                      {b.latest_payment_proof?.id && (
                        <button className="action-btn edit" onClick={() => viewProof(b.latest_payment_proof.id)}>
                          <Eye size={14} /> View
                        </button>
                      )}
                      {b.status !== 'paid' && b.status !== 'confirmed' && b.status !== 'cancelled' && (
                        <button className="action-btn delete" onClick={() => cancelBooking(b)}>
                          <XCircle size={14} /> Cancel
                        </button>
                      )}
                    </div>
                    {b.latest_payment_proof?.status === 'rejected' && b.latest_payment_proof?.admin_note && (
                      <div style={{ marginTop: 8, fontSize: 12, color: 'var(--danger)' }}>
                        <strong>Admin note:</strong> {b.latest_payment_proof.admin_note}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showUploadModal && (
        <div className="modal-overlay" onClick={closeUploadModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Upload Payment Proof</h2>

            <div style={{ marginBottom: 18, padding: 14, borderRadius: 12, background: 'var(--gray-50)', border: '1px solid var(--gray-200)' }}>
              <div style={{ fontSize: 13, color: 'var(--gray-600)' }}>Booking</div>
              <div style={{ fontWeight: 700, color: 'var(--gray-900)' }}>
                {selectedBooking?.reference} — {formatCurrency(selectedBooking?.amount || 0)}
              </div>
              {instructions && (
                <div style={{ marginTop: 10, fontSize: 13, color: 'var(--gray-600)', lineHeight: 1.4 }}>
                  <strong>Payment instructions:</strong> {instructions}
                </div>
              )}
            </div>

            {uploadError && <div className="error-message">{uploadError}</div>}

            <div className="form-group">
              <label>Payment Proof Image *</label>
              <input
                type="file"
                accept="image/*"
                onChange={onUploadFileChange}
              />
              {uploadPreviewUrl && (
                <div style={{ marginTop: 12 }}>
                  <img
                    src={uploadPreviewUrl}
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
                    Preview: {uploadFile?.name || 'Selected image'} ({Math.max(1, Math.round((uploadFile?.size || 0) / 1024))} KB)
                  </div>
                </div>
              )}
            </div>

            <div className="form-group">
              <label>Transaction Reference (optional)</label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="e.g. MoMo/Bank transaction ID"
              />
            </div>

            <div className="form-group">
              <label>Note (optional)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any extra info to help verification..."
                rows="3"
              />
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={closeUploadModal} disabled={uploading}>
                Close
              </button>
              <button className="btn" onClick={submitUpload} disabled={uploading}>
                {uploading ? 'Uploading...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Bookings;
