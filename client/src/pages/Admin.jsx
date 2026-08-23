import { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, MapPin, Hotel, Utensils, Check, X, Plus, Trash2, Edit, Receipt, Eye } from 'lucide-react';
import { formatCurrency } from '../utils/currency';
import ListingModal from '../components/ListingModal';

function Admin() {
  const [activeTab, setActiveTab] = useState('stats');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [paymentProofs, setPaymentProofs] = useState([]);
  const [paymentFilter, setPaymentFilter] = useState('pending');
  const [attractions, setAttractions] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (activeTab === 'payments') {
      fetchPaymentProofs();
    }
  }, [activeTab, paymentFilter]);

  const fetchData = async () => {
    try {
      const [statsRes, usersRes, reviewsRes, paymentsRes, attRes, hotRes, resRes] = await Promise.all([
        axios.get('/api/admin/stats'),
        axios.get('/api/admin/users'),
        axios.get('/api/admin/reviews'),
        axios.get('/api/admin/payment-proofs?status=pending'),
        axios.get('/api/attractions'),
        axios.get('/api/hotels'),
        axios.get('/api/restaurants')
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setReviews(reviewsRes.data);
      setPaymentProofs(paymentsRes.data);
      setAttractions(attRes.data);
      setHotels(hotRes.data);
      setRestaurants(resRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentProofs = async () => {
    try {
      const url = paymentFilter === 'all'
        ? '/api/admin/payment-proofs'
        : `/api/admin/payment-proofs?status=${encodeURIComponent(paymentFilter)}`;
      const res = await axios.get(url);
      setPaymentProofs(res.data);
    } catch (error) {
      console.error('Error fetching payment proofs:', error);
    }
  };

  const openPaymentProof = async (proof) => {
    try {
      const res = await axios.get(proof.file_url || `/api/payment-proofs/${proof.id}/file`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      console.error('Error opening payment proof:', error);
      alert('Unable to open payment proof.');
    }
  };

  const updatePaymentProofStatus = async (proofId, status) => {
    let admin_note = '';
    if (status === 'rejected') {
      admin_note = prompt('Reason for rejection (optional):') || '';
    }

    try {
      await axios.put(`/api/admin/payment-proofs/${proofId}`, { status, admin_note: admin_note || undefined });
      await fetchPaymentProofs();
    } catch (error) {
      console.error('Error updating payment proof:', error);
      alert(error.response?.data?.error || 'Unable to update payment proof.');
    }
  };

  const updateReviewStatus = async (id, status) => {
    try {
      await axios.put(`/api/reviews/${id}`, { status });
      setReviews(reviews.map(r => r.id === id ? { ...r, status } : r));
    } catch (error) {
      console.error('Error updating review:', error);
    }
  };

  const deleteReview = async (id) => {
    if (!confirm('Delete this review?')) return;
    try {
      await axios.delete(`/api/reviews/${id}`);
      setReviews(reviews.filter(r => r.id !== id));
    } catch (error) {
      console.error('Error deleting review:', error);
    }
  };

  const updateUserRole = async (id, role) => {
    try {
      await axios.put(`/api/admin/users/${id}`, { role });
      setUsers(users.map(u => u.id === id ? { ...u, role } : u));
    } catch (error) {
      console.error('Error updating user:', error);
    }
  };

  const deleteUser = async (id) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;
    try {
      await axios.delete(`/api/admin/users/${id}`);
      setUsers(users.filter(u => u.id !== id));
    } catch (error) {
      console.error('Error deleting user:', error);
    }
  };

  const openCreateModal = (type) => {
    setModalType(type);
    setSelectedItem(null);
    setShowModal(true);
  };

  const openEditModal = (type, item) => {
    setModalType(type);
    setSelectedItem(item);
    setShowModal(true);
  };

  const handleDelete = async (type, id) => {
    if (!confirm('Are you sure you want to delete this item? This action cannot be undone.')) return;
    try {
      await axios.delete(`/api/${type}s/${id}`);
      await fetchData();
    } catch (error) {
      console.error('Error deleting:', error);
      alert('Failed to delete. Please try again.');
    }
  };

  const formatRestaurantPriceRange = (item) => {
    const min = Number(item?.price_range_min_fcfa);
    const max = Number(item?.price_range_max_fcfa);
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return `${formatCurrency(min)} - ${formatCurrency(max)}`;
    }
    return item?.price_range || '-';
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Admin Dashboard</h1>
      </div>

      <div className="admin-grid">
        <div className="admin-stat">
          <div className="admin-stat-icon primary"><Users size={28} /></div>
          <div className="admin-stat-content">
            <h3>{stats.total_users || 0}</h3>
            <p>Total Users</p>
          </div>
        </div>
        <div className="admin-stat">
          <div className="admin-stat-icon secondary"><MapPin size={28} /></div>
          <div className="admin-stat-content">
            <h3>{stats.total_attractions || 0}</h3>
            <p>Attractions</p>
          </div>
        </div>
        <div className="admin-stat">
          <div className="admin-stat-icon success"><Hotel size={28} /></div>
          <div className="admin-stat-content">
            <h3>{stats.total_hotels || 0}</h3>
            <p>Hotels</p>
          </div>
        </div>
        <div className="admin-stat">
          <div className="admin-stat-icon warning"><Utensils size={28} /></div>
          <div className="admin-stat-content">
            <h3>{stats.total_restaurants || 0}</h3>
            <p>Restaurants</p>
          </div>
        </div>
      </div>

      <div className="admin-tabs">
        <button className={`admin-tab ${activeTab === 'stats' ? 'active' : ''}`} onClick={() => setActiveTab('stats')}>Overview</button>
        <button className={`admin-tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>Users</button>
        <button className={`admin-tab ${activeTab === 'reviews' ? 'active' : ''}`} onClick={() => setActiveTab('reviews')}>Reviews</button>
        <button className={`admin-tab ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => setActiveTab('payments')}>Payments</button>
        <button className={`admin-tab ${activeTab === 'attractions' ? 'active' : ''}`} onClick={() => setActiveTab('attractions')}>Attractions</button>
        <button className={`admin-tab ${activeTab === 'hotels' ? 'active' : ''}`} onClick={() => setActiveTab('hotels')}>Hotels</button>
        <button className={`admin-tab ${activeTab === 'restaurants' ? 'active' : ''}`} onClick={() => setActiveTab('restaurants')}>Restaurants</button>
      </div>

      {activeTab === 'stats' && (
        <div className="admin-overview">
          <div className="overview-card">
            <h3>Quick Summary</h3>
            <p>Welcome to the admin dashboard. Use the tabs above to manage users, reviews, attractions, hotels, and restaurants.</p>
            <ul className="overview-list">
              <li><strong>{stats.pending_reviews || 0}</strong> reviews pending approval</li>
              <li><strong>{stats.pending_payment_proofs || 0}</strong> payment proofs pending approval</li>
              <li><strong>{stats.total_users || 0}</strong> registered users</li>
              <li><strong>{(stats.total_attractions || 0) + (stats.total_hotels || 0) + (stats.total_restaurants || 0)}</strong> total listings</li>
            </ul>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="admin-section">
          <div className="section-header">
            <h3>User Management</h3>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td><strong>{user.full_name}</strong></td>
                  <td>{user.email}</td>
                  <td>
                    <span className={`status-badge ${user.role === 'admin' ? 'active' : 'pending'}`}>
                      {user.role}
                    </span>
                  </td>
                  <td>{new Date(user.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="action-btns">
                      <button 
                        className="action-btn edit"
                        onClick={() => updateUserRole(user.id, user.role === 'admin' ? 'user' : 'admin')}
                      >
                        {user.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                      </button>
                      <button className="action-btn delete" onClick={() => deleteUser(user.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="admin-section">
          <div className="section-header">
            <h3>Review Management</h3>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reviews.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>No reviews yet</td></tr>
              ) : reviews.map(review => (
                <tr key={review.id}>
                  <td><strong>{review.user_name}</strong></td>
                  <td><span className="rating-stars">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span></td>
                  <td>{review.comment?.substring(0, 60)}{review.comment?.length > 60 ? '...' : ''}</td>
                  <td>
                    <span className={`status-badge ${review.status}`}>
                      {review.status}
                    </span>
                  </td>
                  <td>
                    <div className="action-btns">
                      {review.status === 'pending' && (
                        <>
                          <button className="action-btn approve" onClick={() => updateReviewStatus(review.id, 'approved')}>
                            <Check size={14} />
                          </button>
                          <button className="action-btn reject" onClick={() => updateReviewStatus(review.id, 'rejected')}>
                            <X size={14} />
                          </button>
                        </>
                      )}
                      <button className="action-btn delete" onClick={() => deleteReview(review.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="admin-section">
          <div className="section-header">
            <h3>Payment Proofs</h3>
            <div className="filter-controls">
              <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="all">All</option>
              </select>
            </div>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Booking</th>
                <th>User</th>
                <th>Place</th>
                <th>Amount</th>
                <th>Txn Ref</th>
                <th>Note</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paymentProofs.length === 0 ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>No payment proofs found</td></tr>
              ) : paymentProofs.map(proof => (
                <tr key={proof.id}>
                  <td><strong>{proof.booking?.reference || `#${proof.booking_id}`}</strong></td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span><strong>{proof.booking_user?.full_name || '-'}</strong></span>
                      <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>{proof.booking_user?.email || '-'}</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Receipt size={16} />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span><strong>{proof.booking?.item?.name || '-'}</strong></span>
                        <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>{proof.booking?.item?.city || '-'}</span>
                      </div>
                    </div>
                  </td>
                  <td>{formatCurrency(proof.booking?.amount || 0)}</td>
                  <td>{proof.transaction_reference || '-'}</td>
                  <td style={{ maxWidth: 240 }}>{proof.note || '-'}</td>
                  <td>
                    <span className={`status-badge ${proof.status}`}>
                      {proof.status}
                    </span>
                  </td>
                  <td>
                    <div className="action-btns">
                      <button className="action-btn edit" onClick={() => openPaymentProof(proof)}>
                        <Eye size={14} /> View
                      </button>
                      {proof.status === 'pending' && (
                        <>
                          <button className="action-btn approve" onClick={() => updatePaymentProofStatus(proof.id, 'approved')}>
                            <Check size={14} /> Approve
                          </button>
                          <button className="action-btn reject" onClick={() => updatePaymentProofStatus(proof.id, 'rejected')}>
                            <X size={14} /> Reject
                          </button>
                        </>
                      )}
                    </div>
                    {proof.admin_note && proof.status === 'rejected' && (
                      <div style={{ marginTop: 8, fontSize: 12, color: 'var(--danger)' }}>
                        <strong>Admin note:</strong> {proof.admin_note}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'attractions' && (
        <div className="admin-section">
          <div className="section-header">
            <h3>Attractions</h3>
            <button className="btn-add" onClick={() => openCreateModal('attraction')}>
              <Plus size={18} /> Add Attraction
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>City</th>
                <th>Entry Fee</th>
                <th>Best Time</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {attractions.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>No attractions yet. Click "Add Attraction" to create one.</td></tr>
              ) : attractions.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.city}</td>
                  <td>{formatCurrency(item.entry_fee)}</td>
                  <td>{item.best_time || '-'}</td>
                  <td>
                    <div className="action-btns">
                      <button className="action-btn edit" onClick={() => openEditModal('attraction', item)}>
                        <Edit size={14} /> Edit
                      </button>
                      <button className="action-btn delete" onClick={() => handleDelete('attraction', item.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'hotels' && (
        <div className="admin-section">
          <div className="section-header">
            <h3>Hotels</h3>
            <button className="btn-add" onClick={() => openCreateModal('hotel')}>
              <Plus size={18} /> Add Hotel
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>City</th>
                <th>Price/Night</th>
                <th>Rating</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {hotels.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>No hotels yet. Click "Add Hotel" to create one.</td></tr>
              ) : hotels.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.city}</td>
                  <td>{formatCurrency(item.price_per_night)}</td>
                  <td><span className="rating-stars">{'★'.repeat(Math.round(item.rating || 0))}</span> {item.rating || 0}/5</td>
                  <td>
                    <div className="action-btns">
                      <button className="action-btn edit" onClick={() => openEditModal('hotel', item)}>
                        <Edit size={14} /> Edit
                      </button>
                      <button className="action-btn delete" onClick={() => handleDelete('hotel', item.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'restaurants' && (
        <div className="admin-section">
          <div className="section-header">
            <h3>Restaurants</h3>
            <button className="btn-add" onClick={() => openCreateModal('restaurant')}>
              <Plus size={18} /> Add Restaurant
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>City</th>
                <th>Cuisine</th>
                <th>Price Range</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {restaurants.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>No restaurants yet. Click "Add Restaurant" to create one.</td></tr>
              ) : restaurants.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.city}</td>
                  <td>{item.cuisine_type || '-'}</td>
                  <td>{formatRestaurantPriceRange(item)}</td>
                  <td>
                    <div className="action-btns">
                      <button className="action-btn edit" onClick={() => openEditModal('restaurant', item)}>
                        <Edit size={14} /> Edit
                      </button>
                      <button className="action-btn delete" onClick={() => handleDelete('restaurant', item.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <ListingModal
          type={modalType}
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          initialData={selectedItem}
          onSaved={fetchData}
        />
      )}
    </div>
  );
}

export default Admin;
