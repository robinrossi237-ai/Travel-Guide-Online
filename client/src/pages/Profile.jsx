import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { User, Mail, Phone, Calendar } from 'lucide-react';

function Profile() {
  const { user, updateProfile } = useAuth();
  const [formData, setFormData] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      await updateProfile(formData);
      setMessage('Profile updated successfully!');
      setTimeout(() => setMessage(''), 3000);
    } catch {
      setError('Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Profile Settings</h1>
          <p>Manage your account information</p>
        </div>
      </div>

      <div className="profile-form">
        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-message">{error}</div>}

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '30px' }}>
          <div style={{ 
            width: '80px', 
            height: '80px', 
            borderRadius: '50%', 
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontSize: '32px',
            fontWeight: 'bold'
          }}>
            {user?.full_name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 style={{ margin: '0 0 4px 0' }}>{user?.full_name}</h2>
            <p style={{ margin: 0, color: '#64748b' }}>{user?.email}</p>
            <span className={`badge ${user?.role === 'admin' ? 'badge-admin' : 'badge-user'}`} style={{ marginTop: '8px', display: 'inline-block' }}>
              {user?.role}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label><User size={16} style={{ marginRight: '8px' }} />Full Name</label>
            <input
              type="text"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              placeholder="Enter your full name"
            />
          </div>

          <div className="form-group">
            <label><Mail size={16} style={{ marginRight: '8px' }} />Email</label>
            <input
              type="email"
              value={user?.email}
              disabled
              style={{ backgroundColor: '#f1f5f9' }}
            />
          </div>

          <div className="form-group">
            <label><Phone size={16} style={{ marginRight: '8px' }} />Phone</label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="Enter your phone number"
            />
          </div>

          <div className="form-group">
            <label><Calendar size={16} style={{ marginRight: '8px' }} />Member Since</label>
            <input
              type="text"
              value={new Date(user?.created_at).toLocaleDateString()}
              disabled
              style={{ backgroundColor: '#f1f5f9' }}
            />
          </div>

          <button type="submit" className="btn" disabled={loading}>
            {loading ? 'Saving...' : 'Update Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Profile;
