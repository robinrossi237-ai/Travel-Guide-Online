import { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, MapPin, Hotel, Utensils, Star, Check, X, Plus, Trash2, Edit } from 'lucide-react';
import { formatCurrency } from '../utils/currency';

function Admin() {
  const [activeTab, setActiveTab] = useState('stats');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [attractions, setAttractions] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('');
  const [formData, setFormData] = useState({});
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, usersRes, reviewsRes, attRes, hotRes, resRes] = await Promise.all([
        axios.get('/api/admin/stats'),
        axios.get('/api/admin/users'),
        axios.get('/api/admin/reviews'),
        axios.get('/api/attractions'),
        axios.get('/api/hotels'),
        axios.get('/api/restaurants')
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setReviews(reviewsRes.data);
      setAttractions(attRes.data);
      setHotels(hotRes.data);
      setRestaurants(resRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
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
    setEditId(null);
    setFormData({});
    setError('');
    setShowModal(true);
  };

  const openEditModal = (type, item) => {
    setModalType(type);
    setEditId(item.id);
    setFormData({ ...item });
    setError('');
    setShowModal(true);
  };

  const handleFormSubmit = async () => {
    if (!formData.name || !formData.city) {
      setError('Name and City are required');
      return;
    }

    setSaving(true);
    setError('');

    try {
      if (editId) {
        await axios.put(`/api/${modalType}s/${editId}`, formData);
      } else {
        await axios.post(`/api/${modalType}s`, formData);
      }
      await fetchData();
      setShowModal(false);
      setFormData({});
    } catch (error) {
      console.error('Error saving:', error);
      setError(error.response?.data?.error || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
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
                  <td>{item.price_range || '-'}</td>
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
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editId ? 'Edit' : 'Add New'} {modalType.charAt(0).toUpperCase() + modalType.slice(1)}</h2>
            
            {error && <div className="error-message">{error}</div>}
            
            <div className="form-group">
              <label>Name *</label>
              <input 
                type="text" 
                value={formData.name || ''} 
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="Enter name"
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea 
                value={formData.description || ''} 
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Enter description"
                rows="3"
              />
            </div>
            <div className="form-group">
              <label>City *</label>
              <input 
                type="text" 
                value={formData.city || ''} 
                onChange={(e) => setFormData({...formData, city: e.target.value})}
                placeholder="Enter city"
              />
            </div>
            <div className="form-group">
              <label>Image URL</label>
              <input 
                type="text" 
                value={formData.image_url || ''} 
                onChange={(e) => setFormData({...formData, image_url: e.target.value})}
                placeholder="https://example.com/image.jpg"
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Latitude</label>
                <input 
                  type="number" 
                  step="any" 
                  value={formData.latitude || ''} 
                  onChange={(e) => setFormData({...formData, latitude: parseFloat(e.target.value) || null})}
                  placeholder="e.g. 48.8566"
                />
              </div>
              <div className="form-group">
                <label>Longitude</label>
                <input 
                  type="number" 
                  step="any" 
                  value={formData.longitude || ''} 
                  onChange={(e) => setFormData({...formData, longitude: parseFloat(e.target.value) || null})}
                  placeholder="e.g. 2.3522"
                />
              </div>
            </div>
            
            {modalType === 'attraction' && (
              <>
                <div className="form-group">
                  <label>Entry Fee (FCFA)</label>
                  <input 
                    type="number" 
                    value={formData.entry_fee || ''} 
                    onChange={(e) => setFormData({...formData, entry_fee: parseFloat(e.target.value) || 0})}
                    placeholder="e.g. 5000"
                  />
                </div>
                <div className="form-group">
                  <label>Best Time to Visit</label>
                  <input 
                    type="text" 
                    value={formData.best_time || ''} 
                    onChange={(e) => setFormData({...formData, best_time: e.target.value})}
                    placeholder="e.g. Morning, Spring"
                  />
                </div>
              </>
            )}
            
            {modalType === 'hotel' && (
              <>
                <div className="form-group">
                  <label>Price per Night (FCFA) *</label>
                  <input 
                    type="number" 
                    value={formData.price_per_night || ''} 
                    onChange={(e) => setFormData({...formData, price_per_night: parseFloat(e.target.value) || 0})}
                    placeholder="e.g. 50000"
                  />
                </div>
                <div className="form-group">
                  <label>Contact</label>
                  <input 
                    type="text" 
                    value={formData.contact || ''} 
                    onChange={(e) => setFormData({...formData, contact: e.target.value})}
                    placeholder="Phone or email"
                  />
                </div>
                <div className="form-group">
                  <label>Rating (0-5)</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    min="0"
                    max="5" 
                    value={formData.rating || ''} 
                    onChange={(e) => setFormData({...formData, rating: parseFloat(e.target.value) || 0})}
                    placeholder="e.g. 4.5"
                  />
                </div>
              </>
            )}
            
            {modalType === 'restaurant' && (
              <>
                <div className="form-group">
                  <label>Cuisine Type</label>
                  <input 
                    type="text" 
                    value={formData.cuisine_type || ''} 
                    onChange={(e) => setFormData({...formData, cuisine_type: e.target.value})}
                    placeholder="e.g. French, Italian, Local"
                  />
                </div>
                <div className="form-group">
                  <label>Price Range</label>
                  <select 
                    value={formData.price_range || ''} 
                    onChange={(e) => setFormData({...formData, price_range: e.target.value})}
                  >
                    <option value="">Select price range</option>
                    <option value="$">$ - Budget</option>
                    <option value="$$">$$ - Moderate</option>
                    <option value="$$$">$$$ - Upscale</option>
                    <option value="$$$$">$$$$ - Fine Dining</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Contact</label>
                  <input 
                    type="text" 
                    value={formData.contact || ''} 
                    onChange={(e) => setFormData({...formData, contact: e.target.value})}
                    placeholder="Phone or email"
                  />
                </div>
                <div className="form-group">
                  <label>Menu Highlights</label>
                  <input 
                    type="text" 
                    value={formData.menu_highlights || ''} 
                    onChange={(e) => setFormData({...formData, menu_highlights: e.target.value})}
                    placeholder="e.g. Grilled Fish, Local Dishes"
                  />
                </div>
              </>
            )}

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>
                Cancel
              </button>
              <button className="btn" onClick={handleFormSubmit} disabled={saving}>
                {saving ? 'Saving...' : (editId ? 'Update' : 'Create')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Admin;
