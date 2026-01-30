import { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, MapPin, Hotel, Utensils, Star, Check, X, Plus, Trash2, Edit } from 'lucide-react';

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

  const openCreateModal = (type) => {
    setModalType(type);
    setEditId(null);
    setFormData({});
    setShowModal(true);
  };

  const openEditModal = (type, item) => {
    setModalType(type);
    setEditId(item.id);
    setFormData(item);
    setShowModal(true);
  };

  const handleFormSubmit = async () => {
    try {
      if (editId) {
        await axios.put(`/api/${modalType}s/${editId}`, formData);
      } else {
        await axios.post(`/api/${modalType}s`, formData);
      }
      fetchData();
      setShowModal(false);
    } catch (error) {
      console.error('Error saving:', error);
    }
  };

  const handleDelete = async (type, id) => {
    if (!confirm('Delete this item?')) return;
    try {
      await axios.delete(`/api/${type}s/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting:', error);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <p>Manage your tourism platform</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card primary">
          <h3>{stats.total_users}</h3>
          <p><Users size={16} /> Total Users</p>
        </div>
        <div className="stat-card">
          <h3>{stats.total_attractions}</h3>
          <p><MapPin size={16} /> Attractions</p>
        </div>
        <div className="stat-card">
          <h3>{stats.total_hotels}</h3>
          <p><Hotel size={16} /> Hotels</p>
        </div>
        <div className="stat-card">
          <h3>{stats.total_restaurants}</h3>
          <p><Utensils size={16} /> Restaurants</p>
        </div>
        <div className="stat-card">
          <h3>{stats.pending_reviews}</h3>
          <p><Star size={16} /> Pending Reviews</p>
        </div>
      </div>

      <div className="tabs">
        <button className={activeTab === 'stats' ? 'active' : ''} onClick={() => setActiveTab('stats')}>Overview</button>
        <button className={activeTab === 'users' ? 'active' : ''} onClick={() => setActiveTab('users')}>Users</button>
        <button className={activeTab === 'reviews' ? 'active' : ''} onClick={() => setActiveTab('reviews')}>Reviews</button>
        <button className={activeTab === 'attractions' ? 'active' : ''} onClick={() => setActiveTab('attractions')}>Attractions</button>
        <button className={activeTab === 'hotels' ? 'active' : ''} onClick={() => setActiveTab('hotels')}>Hotels</button>
        <button className={activeTab === 'restaurants' ? 'active' : ''} onClick={() => setActiveTab('restaurants')}>Restaurants</button>
      </div>

      {activeTab === 'users' && (
        <div className="table-container">
          <div className="table-header">
            <h3>User Management</h3>
          </div>
          <table>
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
                  <td>{user.full_name}</td>
                  <td>{user.email}</td>
                  <td><span className={`badge badge-${user.role}`}>{user.role}</span></td>
                  <td>{new Date(user.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="action-btns">
                      <button 
                        style={{ background: user.role === 'admin' ? '#e0e7ff' : '#fef3c7', color: user.role === 'admin' ? '#4f46e5' : '#d97706' }}
                        onClick={() => updateUserRole(user.id, user.role === 'admin' ? 'user' : 'admin')}
                      >
                        {user.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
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
        <div className="table-container">
          <div className="table-header">
            <h3>Review Management</h3>
          </div>
          <table>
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
              {reviews.map(review => (
                <tr key={review.id}>
                  <td>{review.user_name}</td>
                  <td>{'★'.repeat(review.rating)}</td>
                  <td>{review.comment?.substring(0, 50)}...</td>
                  <td><span className={`badge badge-${review.status}`}>{review.status}</span></td>
                  <td>
                    <div className="action-btns">
                      {review.status === 'pending' && (
                        <>
                          <button style={{ background: '#dcfce7', color: '#16a34a' }} onClick={() => updateReviewStatus(review.id, 'approved')}>
                            <Check size={14} />
                          </button>
                          <button style={{ background: '#fee2e2', color: '#dc2626' }} onClick={() => updateReviewStatus(review.id, 'rejected')}>
                            <X size={14} />
                          </button>
                        </>
                      )}
                      <button style={{ background: '#fee2e2', color: '#dc2626' }} onClick={() => deleteReview(review.id)}>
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
        <div className="table-container">
          <div className="table-header">
            <h3>Attractions</h3>
            <button className="btn" style={{ width: 'auto', padding: '8px 16px' }} onClick={() => openCreateModal('attraction')}>
              <Plus size={16} /> Add Attraction
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>City</th>
                <th>Entry Fee</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {attractions.map(item => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.city}</td>
                  <td>${item.entry_fee}</td>
                  <td>
                    <div className="action-btns">
                      <button style={{ background: '#e0e7ff', color: '#4f46e5' }} onClick={() => openEditModal('attraction', item)}>
                        <Edit size={14} />
                      </button>
                      <button style={{ background: '#fee2e2', color: '#dc2626' }} onClick={() => handleDelete('attraction', item.id)}>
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
        <div className="table-container">
          <div className="table-header">
            <h3>Hotels</h3>
            <button className="btn" style={{ width: 'auto', padding: '8px 16px' }} onClick={() => openCreateModal('hotel')}>
              <Plus size={16} /> Add Hotel
            </button>
          </div>
          <table>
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
              {hotels.map(item => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.city}</td>
                  <td>${item.price_per_night}</td>
                  <td>{item.rating}</td>
                  <td>
                    <div className="action-btns">
                      <button style={{ background: '#e0e7ff', color: '#4f46e5' }} onClick={() => openEditModal('hotel', item)}>
                        <Edit size={14} />
                      </button>
                      <button style={{ background: '#fee2e2', color: '#dc2626' }} onClick={() => handleDelete('hotel', item.id)}>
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
        <div className="table-container">
          <div className="table-header">
            <h3>Restaurants</h3>
            <button className="btn" style={{ width: 'auto', padding: '8px 16px' }} onClick={() => openCreateModal('restaurant')}>
              <Plus size={16} /> Add Restaurant
            </button>
          </div>
          <table>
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
              {restaurants.map(item => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.city}</td>
                  <td>{item.cuisine_type}</td>
                  <td>{item.price_range}</td>
                  <td>
                    <div className="action-btns">
                      <button style={{ background: '#e0e7ff', color: '#4f46e5' }} onClick={() => openEditModal('restaurant', item)}>
                        <Edit size={14} />
                      </button>
                      <button style={{ background: '#fee2e2', color: '#dc2626' }} onClick={() => handleDelete('restaurant', item.id)}>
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
            <h2>{editId ? 'Edit' : 'Add'} {modalType.charAt(0).toUpperCase() + modalType.slice(1)}</h2>
            
            <div className="form-group">
              <label>Name</label>
              <input type="text" value={formData.name || ''} onChange={(e) => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea value={formData.description || ''} onChange={(e) => setFormData({...formData, description: e.target.value})} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '2px solid #e0e0e0', minHeight: '80px' }} />
            </div>
            <div className="form-group">
              <label>City</label>
              <input type="text" value={formData.city || ''} onChange={(e) => setFormData({...formData, city: e.target.value})} />
            </div>
            <div className="form-group">
              <label>Image URL</label>
              <input type="text" value={formData.image_url || ''} onChange={(e) => setFormData({...formData, image_url: e.target.value})} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="form-group">
                <label>Latitude</label>
                <input type="number" step="any" value={formData.latitude || ''} onChange={(e) => setFormData({...formData, latitude: parseFloat(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Longitude</label>
                <input type="number" step="any" value={formData.longitude || ''} onChange={(e) => setFormData({...formData, longitude: parseFloat(e.target.value)})} />
              </div>
            </div>
            
            {modalType === 'attraction' && (
              <>
                <div className="form-group">
                  <label>Entry Fee</label>
                  <input type="number" value={formData.entry_fee || ''} onChange={(e) => setFormData({...formData, entry_fee: parseFloat(e.target.value)})} />
                </div>
                <div className="form-group">
                  <label>Best Time to Visit</label>
                  <input type="text" value={formData.best_time || ''} onChange={(e) => setFormData({...formData, best_time: e.target.value})} />
                </div>
              </>
            )}
            
            {modalType === 'hotel' && (
              <>
                <div className="form-group">
                  <label>Price per Night</label>
                  <input type="number" value={formData.price_per_night || ''} onChange={(e) => setFormData({...formData, price_per_night: parseFloat(e.target.value)})} />
                </div>
                <div className="form-group">
                  <label>Contact</label>
                  <input type="text" value={formData.contact || ''} onChange={(e) => setFormData({...formData, contact: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Rating</label>
                  <input type="number" step="0.1" max="5" value={formData.rating || ''} onChange={(e) => setFormData({...formData, rating: parseFloat(e.target.value)})} />
                </div>
              </>
            )}
            
            {modalType === 'restaurant' && (
              <>
                <div className="form-group">
                  <label>Cuisine Type</label>
                  <input type="text" value={formData.cuisine_type || ''} onChange={(e) => setFormData({...formData, cuisine_type: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Price Range</label>
                  <input type="text" value={formData.price_range || ''} onChange={(e) => setFormData({...formData, price_range: e.target.value})} placeholder="$, $$, $$$" />
                </div>
                <div className="form-group">
                  <label>Contact</label>
                  <input type="text" value={formData.contact || ''} onChange={(e) => setFormData({...formData, contact: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Menu Highlights</label>
                  <input type="text" value={formData.menu_highlights || ''} onChange={(e) => setFormData({...formData, menu_highlights: e.target.value})} />
                </div>
              </>
            )}

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn" onClick={handleFormSubmit}>{editId ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Admin;
