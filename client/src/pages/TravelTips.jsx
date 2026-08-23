import { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/useAuth';
import { Luggage, Shield, Users, Plane, CreditCard, Heart, Sun, Camera, ChevronDown, ChevronUp, Edit, Plus } from 'lucide-react';

const ICON_MAP = {
  luggage: Luggage,
  shield: Shield,
  users: Users,
  plane: Plane,
  credit: CreditCard,
  heart: Heart,
  sun: Sun,
  camera: Camera,
};

const defaultTips = [
  {
    id: 1,
    category: 'Packing Essentials',
    icon_key: 'luggage',
    color: '#667eea',
    tips: [
      { id: 1, title: 'Roll Your Clothes', description: 'Rolling clothes instead of folding saves space and reduces wrinkles. Use packing cubes for better organization.' },
      { id: 2, title: 'Pack Light', description: 'Aim to pack only what you can carry comfortably. A general rule is to pack half of what you think you need.' },
      { id: 3, title: 'Essential Documents', description: 'Keep copies of your passport, ID, and important documents in both physical and digital form.' },
      { id: 4, title: 'Universal Adapter', description: 'Carry a universal power adapter that works in multiple countries. Check voltage requirements for your devices.' },
      { id: 5, title: 'First Aid Kit', description: 'Pack basic medications, bandages, and any prescription medicines you need. Include motion sickness pills if needed.' },
      { id: 6, title: 'Layered Clothing', description: 'Pack versatile layers that can be mixed and matched. This prepares you for varying weather conditions.' }
    ]
  },
  {
    id: 2,
    category: 'Safety & Security',
    icon_key: 'shield',
    color: '#22c55e',
    tips: [
      { id: 1, title: 'Stay Aware', description: 'Be aware of your surroundings, especially in crowded tourist areas. Keep valuables secure and close to your body.' },
      { id: 2, title: 'Share Your Itinerary', description: 'Let someone at home know your travel plans and check in regularly. Share your location when possible.' },
      { id: 3, title: 'Secure Your Belongings', description: 'Use hotel safes for valuables. Consider anti-theft bags with hidden zippers and slash-proof straps.' },
      { id: 4, title: 'Travel Insurance', description: 'Always get comprehensive travel insurance covering medical emergencies, trip cancellation, and lost luggage.' },
      { id: 5, title: 'Emergency Contacts', description: 'Save local emergency numbers and your embassy contact information. Know where the nearest hospital is.' },
      { id: 6, title: 'Avoid Flashy Items', description: 'Leave expensive jewelry at home and avoid displaying large amounts of cash or expensive electronics.' }
    ]
  },
  {
    id: 3,
    category: 'Local Customs & Etiquette',
    icon_key: 'users',
    color: '#f59e0b',
    tips: [
      { id: 1, title: 'Research Before You Go', description: 'Learn basic customs, greetings, and taboos of your destination. What is polite in one culture may be offensive in another.' },
      { id: 2, title: 'Dress Appropriately', description: 'Respect local dress codes, especially at religious sites. Pack modest clothing for conservative destinations.' },
      { id: 3, title: 'Learn Basic Phrases', description: 'Learning hello, thank you, and please in the local language shows respect and opens doors.' },
      { id: 4, title: 'Tipping Customs', description: 'Research tipping expectations as they vary greatly by country. Some places consider tipping rude while others expect it.' },
      { id: 5, title: 'Photography Etiquette', description: 'Always ask before photographing people. Some sites prohibit photography or require permits.' },
      { id: 6, title: 'Religious Respect', description: 'Remove shoes when required, cover your head if needed, and maintain silence in places of worship.' }
    ]
  },
  {
    id: 4,
    category: 'Transportation Tips',
    icon_key: 'plane',
    color: '#3b82f6',
    tips: [
      { id: 1, title: 'Book in Advance', description: 'Reserve flights and trains early for better prices. Midweek travel is often cheaper than weekends.' },
      { id: 2, title: 'Airport Arrival', description: 'Arrive at least 2-3 hours early for international flights. Check-in online to save time.' },
      { id: 3, title: 'Local Transport Apps', description: 'Download local transportation apps before arrival. Many cities have their own ride-sharing or transit apps.' },
      { id: 4, title: 'Validate Tickets', description: 'In many European cities, you must validate train or bus tickets before boarding or face fines.' },
      { id: 5, title: 'Licensed Taxis Only', description: 'Use official taxi stands or app-based services. Agree on price before getting in if no meter is used.' },
      { id: 6, title: 'Walking Tours', description: 'Many cities offer free walking tours where you tip at the end. Great way to get oriented and learn local tips.' }
    ]
  },
  {
    id: 5,
    category: 'Money & Budgeting',
    icon_key: 'credit',
    color: '#8b5cf6',
    tips: [
      { id: 1, title: 'Notify Your Bank', description: 'Tell your bank about your travel dates to avoid card blocks. Ask about international transaction fees.' },
      { id: 2, title: 'Carry Some Cash', description: 'Have local currency for small purchases. Exchange money at banks or ATMs rather than airport kiosks.' },
      { id: 3, title: 'Budget Daily', description: 'Set a daily budget and track expenses. Use apps to convert currencies and manage spending.' },
      { id: 4, title: 'Hidden Fees', description: 'Watch for dynamic currency conversion at ATMs and shops. Always pay in local currency.' },
      { id: 5, title: 'Backup Cards', description: 'Carry multiple payment methods from different banks. Keep a backup card separate from your wallet.' },
      { id: 6, title: 'Free Activities', description: 'Research free museum days, parks, and walking tours. Many cities offer discount cards for attractions.' }
    ]
  },
  {
    id: 6,
    category: 'Health & Wellness',
    icon_key: 'heart',
    color: '#ec4899',
    tips: [
      { id: 1, title: 'Stay Hydrated', description: 'Drink plenty of water, especially when flying or in hot climates. Carry a reusable water bottle.' },
      { id: 2, title: 'Jet Lag Management', description: 'Adjust to local time immediately. Get sunlight during the day and avoid naps longer than 20 minutes.' },
      { id: 3, title: 'Food Safety', description: 'Be cautious with street food and tap water in some regions. When in doubt, eat where locals eat.' },
      { id: 4, title: 'Sun Protection', description: 'Use sunscreen even on cloudy days. Wear hats and sunglasses, especially near water or snow.' },
      { id: 5, title: 'Stay Active', description: 'Walk instead of taxi when possible. Many destinations are best explored on foot.' },
      { id: 6, title: 'Mental Health', description: 'Take breaks from sightseeing. It is okay to have a slow day - you are on vacation after all.' }
    ]
  },
  {
    id: 7,
    category: 'Weather & Seasons',
    icon_key: 'sun',
    color: '#f97316',
    tips: [
      { id: 1, title: 'Research Seasons', description: 'Check the best time to visit your destination. Consider shoulder seasons for fewer crowds and lower prices.' },
      { id: 2, title: 'Pack for Weather', description: 'Check the forecast before packing. Bring layers even in warm destinations for air-conditioned spaces.' },
      { id: 3, title: 'Rainy Season', description: 'Traveling during monsoon can mean great deals but plan indoor activities. Pack a compact umbrella.' },
      { id: 4, title: 'Extreme Heat', description: 'In very hot destinations, plan outdoor activities for early morning or evening. Rest during peak heat.' },
      { id: 5, title: 'Winter Travel', description: 'Pack thermal layers, waterproof boots, and hand warmers for cold destinations. Days are shorter.' },
      { id: 6, title: 'Local Events', description: 'Check for festivals or holidays that might affect opening hours, prices, or availability.' }
    ]
  },
  {
    id: 8,
    category: 'Photography Tips',
    icon_key: 'camera',
    color: '#06b6d4',
    tips: [
      { id: 1, title: 'Golden Hour', description: 'The hour after sunrise and before sunset offers the best light for photos. Plan your visits accordingly.' },
      { id: 2, title: 'Backup Photos', description: 'Upload photos to cloud storage regularly. Bring extra memory cards and batteries.' },
      { id: 3, title: 'Capture Moments', description: 'Balance photography with being present. Sometimes the best memories are not in photos.' },
      { id: 4, title: 'Include Yourself', description: 'Do not just photograph places - get in the photos too. Use a small tripod or ask locals for help.' },
      { id: 5, title: 'Details Matter', description: 'Photograph local food, signs, and small details. These often evoke memories more than landmarks.' },
      { id: 6, title: 'Respect Privacy', description: 'Not everyone wants their photo taken. Be respectful and ask permission when photographing people.' }
    ]
  }
];

const normalizeTips = (data) => {
  if (!Array.isArray(data)) return defaultTips;
  return data.map((category, index) => ({
    id: category.id ?? index + 1,
    category: category.category || category.name || `Category ${index + 1}`,
    icon_key: category.icon_key || category.iconKey || 'luggage',
    color: category.color || '#667eea',
    tips: Array.isArray(category.tips)
      ? category.tips.map((tip, tipIndex) => ({
        id: tip.id ?? tip.tipId ?? tipIndex + 1,
        title: tip.title || 'Untitled',
        description: tip.description || tip.text || '',
      }))
      : [],
  }));
};

function TravelTips() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [tips, setTips] = useState(defaultTips);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showTipModal, setShowTipModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [tipForm, setTipForm] = useState({ categoryId: null, id: null, title: '', description: '' });
  const [categoryForm, setCategoryForm] = useState({ id: null, category: '', color: '#667eea' });

  useEffect(() => {
    fetchTips();
  }, []);

  const fetchTips = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/travel-tips');
      setTips(normalizeTips(res.data));
    } catch (error) {
      console.error('Error loading travel tips:', error);
      setTips(defaultTips);
    } finally {
      setLoading(false);
    }
  };

  const persistTips = async (nextTips) => {
    setSaving(true);
    setSaveError('');
    try {
      await axios.put('/api/travel-tips', nextTips);
      setTips(nextTips);
      setShowTipModal(false);
      setShowCategoryModal(false);
    } catch (error) {
      setSaveError(error.response?.data?.error || 'Unable to save tips. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCategory = (id) => {
    setExpandedCategory(expandedCategory === id ? null : id);
  };

  const openEditTip = (category, tip) => {
    setTipForm({ categoryId: category.id, id: tip.id, title: tip.title, description: tip.description });
    setSaveError('');
    setShowTipModal(true);
  };

  const openAddTip = (category) => {
    setTipForm({ categoryId: category.id, id: null, title: '', description: '' });
    setSaveError('');
    setShowTipModal(true);
  };

  const saveTip = async () => {
    if (!tipForm.title.trim() || !tipForm.description.trim()) {
      setSaveError('Title and description are required.');
      return;
    }

    const nextTips = tips.map((category) => {
      if (category.id !== tipForm.categoryId) return category;
      if (tipForm.id === null) {
        const nextId = Date.now();
        return {
          ...category,
          tips: [
            ...category.tips,
            { id: nextId, title: tipForm.title.trim(), description: tipForm.description.trim() }
          ],
        };
      }
      return {
        ...category,
        tips: category.tips.map((tip) => (
          tip.id === tipForm.id
            ? { ...tip, title: tipForm.title.trim(), description: tipForm.description.trim() }
            : tip
        )),
      };
    });

    await persistTips(nextTips);
  };

  const openEditCategory = (category) => {
    setCategoryForm({ id: category.id, category: category.category, color: category.color || '#667eea' });
    setSaveError('');
    setShowCategoryModal(true);
  };

  const saveCategory = async () => {
    if (!categoryForm.category.trim()) {
      setSaveError('Category name is required.');
      return;
    }

    const nextTips = tips.map((category) => (
      category.id === categoryForm.id
        ? { ...category, category: categoryForm.category.trim(), color: categoryForm.color }
        : category
    ));

    await persistTips(nextTips);
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <div className="travel-tips-page">
      <div className="tips-header">
        <h1>Travel Tips & Advice</h1>
        <p>Expert tips to make your journey smoother, safer, and more enjoyable</p>
      </div>

      <div className="tips-categories">
        {tips.map((category) => {
          const Icon = ICON_MAP[category.icon_key] || Luggage;
          const isExpanded = expandedCategory === category.id;

          return (
            <div key={category.id} className="tip-category">
              <button
                className="category-header"
                onClick={() => toggleCategory(category.id)}
                style={{ '--category-color': category.color }}
              >
                <div className="category-left">
                  <div className="category-icon" style={{ backgroundColor: category.color }}>
                    <Icon size={24} />
                  </div>
                  <span className="category-title">{category.category}</span>
                  <span className="tip-count">{category.tips.length} tips</span>
                </div>
                <div className="category-right">
                  {isAdmin && (
                    <div className="category-admin" onClick={(e) => e.stopPropagation()}>
                      <button className="btn-admin-small" onClick={() => openAddTip(category)}>
                        <Plus size={12} /> Add Tip
                      </button>
                      <button className="btn-admin-small" onClick={() => openEditCategory(category)}>
                        <Edit size={12} /> Edit
                      </button>
                    </div>
                  )}
                  {isExpanded ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                </div>
              </button>

              {isExpanded && (
                <div className="tips-list">
                  {category.tips.map((tip) => (
                    <div key={tip.id} className="tip-item">
                      {isAdmin && (
                        <button className="btn-admin-small tip-edit" onClick={() => openEditTip(category, tip)}>
                          <Edit size={12} /> Edit
                        </button>
                      )}
                      <h4>{tip.title}</h4>
                      <p>{tip.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="tips-footer">
        <h3>Have a Great Trip!</h3>
        <p>Remember: the best trips combine preparation with spontaneity. Stay curious and open to new experiences!</p>
      </div>

      {showTipModal && (
        <div className="modal-overlay" onClick={() => setShowTipModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{tipForm.id === null ? 'Add Tip' : 'Edit Tip'}</h2>

            {saveError && <div className="error-message">{saveError}</div>}

            <div className="form-group">
              <label>Title *</label>
              <input
                type="text"
                value={tipForm.title}
                onChange={(e) => setTipForm({ ...tipForm, title: e.target.value })}
                placeholder="Enter tip title"
              />
            </div>

            <div className="form-group">
              <label>Description *</label>
              <textarea
                value={tipForm.description}
                onChange={(e) => setTipForm({ ...tipForm, description: e.target.value })}
                placeholder="Enter tip description"
                rows="4"
              />
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowTipModal(false)} disabled={saving}>
                Cancel
              </button>
              <button className="btn" onClick={saveTip} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCategoryModal && (
        <div className="modal-overlay" onClick={() => setShowCategoryModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Edit Category</h2>

            {saveError && <div className="error-message">{saveError}</div>}

            <div className="form-group">
              <label>Category Name *</label>
              <input
                type="text"
                value={categoryForm.category}
                onChange={(e) => setCategoryForm({ ...categoryForm, category: e.target.value })}
                placeholder="Category name"
              />
            </div>

            <div className="form-group">
              <label>Accent Color</label>
              <input
                type="color"
                value={categoryForm.color}
                onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                style={{ height: 44, padding: 8 }}
              />
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowCategoryModal(false)} disabled={saving}>
                Cancel
              </button>
              <button className="btn" onClick={saveCategory} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TravelTips;
