import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { useAuth } from '../context/useAuth';
import { MapPin, Hotel, Utensils, Map, Heart, Star, Download, FileText } from 'lucide-react';
import Admin from './Admin';
import { formatCurrency } from '../utils/currency';

function Dashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [favorites, setFavorites] = useState([]);
  const [stats, setStats] = useState({ attractions: 0, hotels: 0, restaurants: 0 });
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (isAdmin) {
      setLoading(false);
      return;
    }
    fetchData();
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      if (user?.role === 'admin') {
        const [attRes, hotRes, resRes] = await Promise.all([
          axios.get('/api/attractions'),
          axios.get('/api/hotels'),
          axios.get('/api/restaurants')
        ]);
        setFavorites([]);
        setStats({
          attractions: attRes.data.length,
          hotels: hotRes.data.length,
          restaurants: resRes.data.length
        });
        return;
      }

      const [favRes, attRes, hotRes, resRes] = await Promise.all([
        axios.get('/api/favorites'),
        axios.get('/api/attractions'),
        axios.get('/api/hotels'),
        axios.get('/api/restaurants')
      ]);
      setFavorites(favRes.data);
      setStats({
        attractions: attRes.data.length,
        hotels: hotRes.data.length,
        restaurants: resRes.data.length
      });
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generatePDF = () => {
    if (favorites.length === 0) {
      alert('No favorites to export. Add some places to your favorites first!');
      return;
    }

    setGenerating(true);
    
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      let yPos = 20;

      doc.setFillColor(102, 126, 234);
      doc.rect(0, 0, pageWidth, 50, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(28);
      doc.setFont('helvetica', 'bold');
      doc.text('TourGuide', pageWidth / 2, 25, { align: 'center' });
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text('Your Personal Travel Guide', pageWidth / 2, 38, { align: 'center' });

      yPos = 65;
      doc.setTextColor(51, 51, 51);
      doc.setFontSize(12);
      doc.text(`Prepared for: ${user?.full_name}`, 14, yPos);
      doc.text(`Date: ${new Date().toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      })}`, 14, yPos + 8);
      doc.text(`Total Saved Places: ${favorites.length}`, 14, yPos + 16);

      const attractions = favorites.filter(f => f.item?.type === 'attraction');
      const hotels = favorites.filter(f => f.item?.type === 'hotel');
      const restaurants = favorites.filter(f => f.item?.type === 'restaurant');

      yPos = 100;

      if (attractions.length > 0) {
        doc.setFillColor(102, 126, 234);
        doc.rect(14, yPos - 5, pageWidth - 28, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`Tourist Attractions (${attractions.length})`, 20, yPos + 2);
        
        yPos += 15;
        
        const attractionData = attractions.map(fav => {
          const description = fav.item?.description
            ? `${fav.item.description.substring(0, 60)}...`
            : 'No description';

          return [
            fav.item?.name || 'N/A',
            fav.item?.city || 'N/A',
            description
          ];
        });

        doc.autoTable({
          startY: yPos,
          head: [['Name', 'City', 'Description']],
          body: attractionData,
          theme: 'striped',
          headStyles: { fillColor: [102, 126, 234] },
          margin: { left: 14, right: 14 },
          styles: { fontSize: 10, cellPadding: 4 }
        });

        yPos = doc.lastAutoTable.finalY + 15;
      }

      if (hotels.length > 0) {
        if (yPos > 230) {
          doc.addPage();
          yPos = 20;
        }

        doc.setFillColor(59, 130, 246);
        doc.rect(14, yPos - 5, pageWidth - 28, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`Hotels (${hotels.length})`, 20, yPos + 2);
        
        yPos += 15;
        
        const hotelData = hotels.map(fav => [
          fav.item?.name || 'N/A',
          fav.item?.city || 'N/A',
          fav.item?.price_per_night ? formatCurrency(fav.item.price_per_night) : 'N/A',
          fav.item?.rating ? `${fav.item.rating}/5` : 'N/A'
        ]);

        doc.autoTable({
          startY: yPos,
          head: [['Name', 'City', 'Price/Night', 'Rating']],
          body: hotelData,
          theme: 'striped',
          headStyles: { fillColor: [59, 130, 246] },
          margin: { left: 14, right: 14 },
          styles: { fontSize: 10, cellPadding: 4 }
        });

        yPos = doc.lastAutoTable.finalY + 15;
      }

      if (restaurants.length > 0) {
        if (yPos > 230) {
          doc.addPage();
          yPos = 20;
        }

        doc.setFillColor(34, 197, 94);
        doc.rect(14, yPos - 5, pageWidth - 28, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`Restaurants (${restaurants.length})`, 20, yPos + 2);
        
        yPos += 15;
        
        const restaurantData = restaurants.map(fav => [
          fav.item?.name || 'N/A',
          fav.item?.city || 'N/A',
          fav.item?.cuisine_type || 'N/A',
          fav.item?.price_range || 'N/A'
        ]);

        doc.autoTable({
          startY: yPos,
          head: [['Name', 'City', 'Cuisine', 'Price Range']],
          body: restaurantData,
          theme: 'striped',
          headStyles: { fillColor: [34, 197, 94] },
          margin: { left: 14, right: 14 },
          styles: { fontSize: 10, cellPadding: 4 }
        });
      }

      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(10);
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Generated by TourGuide - Page ${i} of ${pageCount}`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        );
      }

      doc.save(`TourGuide_${user?.full_name?.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  if (isAdmin) {
    return <Admin />;
  }

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Your travel activity at a glance</p>
        </div>
      </div>

      <div className="welcome-section">
        <div className="welcome-header">
          <div>
            <h2>Welcome back, {user?.full_name}!</h2>
            <p>Discover amazing places and plan your next adventure</p>
          </div>
          <button 
            className="btn-export" 
            onClick={generatePDF}
            disabled={generating}
          >
            {generating ? (
              <>Generating...</>
            ) : (
              <>
                <Download size={18} />
                Download Travel Guide
              </>
            )}
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card primary">
          <h3>{stats.attractions}</h3>
          <p>Tourist Attractions</p>
        </div>
        <div className="stat-card">
          <h3>{stats.hotels}</h3>
          <p>Hotels Available</p>
        </div>
        <div className="stat-card">
          <h3>{stats.restaurants}</h3>
          <p>Restaurants</p>
        </div>
        <div className="stat-card">
          <h3>{favorites.length}</h3>
          <p>Your Favorites</p>
        </div>
      </div>

      <h3 className="section-title">Quick Actions</h3>
      <div className="quick-actions">
        <Link to="/attractions" className="quick-action-btn">
          <MapPin size={32} />
          <span>Attractions</span>
        </Link>
        <Link to="/hotels" className="quick-action-btn">
          <Hotel size={32} />
          <span>Hotels</span>
        </Link>
        <Link to="/restaurants" className="quick-action-btn">
          <Utensils size={32} />
          <span>Restaurants</span>
        </Link>
        <Link to="/map" className="quick-action-btn">
          <Map size={32} />
          <span>View Map</span>
        </Link>
      </div>

      <div className="favorites-header">
        <h3 className="section-title" style={{ marginTop: '30px' }}>Your Favorites</h3>
        {favorites.length > 0 && (
          <button className="btn-export-small" onClick={generatePDF} disabled={generating}>
            <FileText size={16} />
            Export PDF
          </button>
        )}
      </div>
      {favorites.length === 0 ? (
        <div className="favorites-empty">
          <Heart size={48} />
          <p>No favorites yet. Start exploring and save places you love!</p>
        </div>
      ) : (
        <div className="cards-grid">
          {favorites.slice(0, 4).map((fav) => (
            <div key={fav.id} className="card">
              <div 
                className="card-image" 
                style={{ backgroundImage: `url(${fav.item?.image_url || 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800'})` }}
              >
                <span className="card-badge">{fav.item?.type}</span>
              </div>
              <div className="card-content">
                <h3>{fav.item?.name}</h3>
                <p>{fav.item?.city}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Dashboard;
