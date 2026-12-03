import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, MapPin, Hotel, Utensils, Map, Star, Users, Shield, Menu, X } from 'lucide-react';

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <div className="nav-logo">
          <Compass size={32} />
          <span>TourGuide</span>
        </div>
        <button
          className="nav-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>
        <div className={`nav-links ${menuOpen ? 'nav-links-open' : ''}`}>
          <Link to="/catalog" className="nav-btn" onClick={() => setMenuOpen(false)}>Catalog</Link>
          <Link to="/login" className="nav-btn" onClick={() => setMenuOpen(false)}>Sign In</Link>
          <Link to="/signup" className="nav-btn nav-btn-primary" onClick={() => setMenuOpen(false)}>Get Started</Link>
        </div>
      </nav>

      <section className="hero-section">
        <div className="hero-content">
          <h1>Discover Amazing Places Around the World</h1>
          <p>Your personal guide to the best tourist attractions, hotels, and restaurants. Plan your perfect trip with interactive maps and real reviews.</p>
          <div className="hero-buttons">
            <Link to="/signup" className="btn-hero-primary">Start Exploring</Link>
            <Link to="/catalog" className="btn-hero-secondary">Browse Catalog</Link>
          </div>
        </div>
        <div className="hero-image">
          <img src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=600" alt="Travel" />
        </div>
      </section>

      <section className="features-section">
        <h2>Everything You Need for Your Trip</h2>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon"><MapPin size={40} /></div>
            <h3>Tourist Attractions</h3>
            <p>Explore famous landmarks, historical sites, and hidden gems with detailed information and photos.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Hotel size={40} /></div>
            <h3>Hotels & Stays</h3>
            <p>Find the perfect accommodation with pricing, ratings, and contact details at your fingertips.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Utensils size={40} /></div>
            <h3>Restaurants</h3>
            <p>Discover local cuisine and dining experiences with menu highlights and authentic reviews.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Map size={40} /></div>
            <h3>Interactive Maps</h3>
            <p>View all locations on an interactive map with color-coded markers and quick navigation.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Star size={40} /></div>
            <h3>Reviews & Ratings</h3>
            <p>Read authentic reviews from fellow travelers and share your own experiences.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Users size={40} /></div>
            <h3>Personal Dashboard</h3>
            <p>Save your favorite places, track your trips, and get personalized recommendations.</p>
          </div>
        </div>
      </section>

      <section className="stats-section">
        <div className="stat-item">
          <h3>50+</h3>
          <p>Destinations</p>
        </div>
        <div className="stat-item">
          <h3>100+</h3>
          <p>Hotels</p>
        </div>
        <div className="stat-item">
          <h3>200+</h3>
          <p>Restaurants</p>
        </div>
        <div className="stat-item">
          <h3>1000+</h3>
          <p>Happy Travelers</p>
        </div>
      </section>

      <section className="cta-section">
        <h2>Ready to Start Your Adventure?</h2>
        <p>Join thousands of travelers who use TourGuide to plan their perfect trips.</p>
        <Link to="/signup" className="btn-cta">Create Free Account</Link>
      </section>

      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-logo">
            <Compass size={24} />
            <span>TourGuide</span>
          </div>
          <p>Your trusted companion for exploring the world.</p>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
