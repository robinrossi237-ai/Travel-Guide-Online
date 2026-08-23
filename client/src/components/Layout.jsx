import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Compass, MapPin, Hotel, Utensils, Calendar, Map, Lightbulb, User, LogOut } from 'lucide-react';

function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2><Compass size={28} /> TourGuide</h2>
        </div>
        
        <nav>
          <ul className="sidebar-nav">
            <li>
              <NavLink to="/dashboard" className={({ isActive }) => isActive ? 'active' : ''}>
                <MapPin size={20} /> Dashboard
              </NavLink>
            </li>
            <li>
              <NavLink to="/attractions" className={({ isActive }) => isActive ? 'active' : ''}>
                <MapPin size={20} /> Attractions
              </NavLink>
            </li>
            <li>
              <NavLink to="/hotels" className={({ isActive }) => isActive ? 'active' : ''}>
                <Hotel size={20} /> Hotels
              </NavLink>
            </li>
            <li>
              <NavLink to="/restaurants" className={({ isActive }) => isActive ? 'active' : ''}>
                <Utensils size={20} /> Restaurants
              </NavLink>
            </li>
            {user?.role !== 'admin' && (
              <li>
                <NavLink to="/bookings" className={({ isActive }) => isActive ? 'active' : ''}>
                  <Calendar size={20} /> Bookings
                </NavLink>
              </li>
            )}
            <li>
              <NavLink to="/map" className={({ isActive }) => isActive ? 'active' : ''}>
                <Map size={20} /> Map
              </NavLink>
            </li>
            <li>
              <NavLink to="/tips" className={({ isActive }) => isActive ? 'active' : ''}>
                <Lightbulb size={20} /> Travel Tips
              </NavLink>
            </li>
            <li>
              <NavLink to="/profile" className={({ isActive }) => isActive ? 'active' : ''}>
                <User size={20} /> Profile
              </NavLink>
            </li>
          </ul>
        </nav>
        
        <div className="sidebar-footer">
          <button onClick={handleLogout}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>
      
      <main className="main-content">
        <div className="page-immersive">
          <div className="page-immersive-bg" aria-hidden="true">
            <span className="auth-bg auth-bg-1"></span>
            <span className="auth-bg auth-bg-2"></span>
            <span className="auth-bg auth-bg-3"></span>
          </div>
          <div className="page-immersive-content">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export default Layout;
