import { useState } from 'react';
import { Luggage, Shield, Users, Plane, CreditCard, Heart, Sun, Camera, ChevronDown, ChevronUp } from 'lucide-react';

const tipsData = [
  {
    id: 1,
    category: 'Packing Essentials',
    icon: Luggage,
    color: '#667eea',
    tips: [
      { title: 'Roll Your Clothes', description: 'Rolling clothes instead of folding saves space and reduces wrinkles. Use packing cubes for better organization.' },
      { title: 'Pack Light', description: 'Aim to pack only what you can carry comfortably. A general rule is to pack half of what you think you need.' },
      { title: 'Essential Documents', description: 'Keep copies of your passport, ID, and important documents in both physical and digital form.' },
      { title: 'Universal Adapter', description: 'Carry a universal power adapter that works in multiple countries. Check voltage requirements for your devices.' },
      { title: 'First Aid Kit', description: 'Pack basic medications, bandages, and any prescription medicines you need. Include motion sickness pills if needed.' },
      { title: 'Layered Clothing', description: 'Pack versatile layers that can be mixed and matched. This prepares you for varying weather conditions.' }
    ]
  },
  {
    id: 2,
    category: 'Safety & Security',
    icon: Shield,
    color: '#22c55e',
    tips: [
      { title: 'Stay Aware', description: 'Be aware of your surroundings, especially in crowded tourist areas. Keep valuables secure and close to your body.' },
      { title: 'Share Your Itinerary', description: 'Let someone at home know your travel plans and check in regularly. Share your location when possible.' },
      { title: 'Secure Your Belongings', description: 'Use hotel safes for valuables. Consider anti-theft bags with hidden zippers and slash-proof straps.' },
      { title: 'Travel Insurance', description: 'Always get comprehensive travel insurance covering medical emergencies, trip cancellation, and lost luggage.' },
      { title: 'Emergency Contacts', description: 'Save local emergency numbers and your embassy contact information. Know where the nearest hospital is.' },
      { title: 'Avoid Flashy Items', description: 'Leave expensive jewelry at home and avoid displaying large amounts of cash or expensive electronics.' }
    ]
  },
  {
    id: 3,
    category: 'Local Customs & Etiquette',
    icon: Users,
    color: '#f59e0b',
    tips: [
      { title: 'Research Before You Go', description: 'Learn basic customs, greetings, and taboos of your destination. What is polite in one culture may be offensive in another.' },
      { title: 'Dress Appropriately', description: 'Respect local dress codes, especially at religious sites. Pack modest clothing for conservative destinations.' },
      { title: 'Learn Basic Phrases', description: 'Learning "hello," "thank you," and "please" in the local language shows respect and opens doors.' },
      { title: 'Tipping Customs', description: 'Research tipping expectations as they vary greatly by country. Some places consider tipping rude while others expect it.' },
      { title: 'Photography Etiquette', description: 'Always ask before photographing people. Some sites prohibit photography or require permits.' },
      { title: 'Religious Respect', description: 'Remove shoes when required, cover your head if needed, and maintain silence in places of worship.' }
    ]
  },
  {
    id: 4,
    category: 'Transportation Tips',
    icon: Plane,
    color: '#3b82f6',
    tips: [
      { title: 'Book in Advance', description: 'Reserve flights and trains early for better prices. Midweek travel is often cheaper than weekends.' },
      { title: 'Airport Arrival', description: 'Arrive at least 2-3 hours early for international flights. Check-in online to save time.' },
      { title: 'Local Transport Apps', description: 'Download local transportation apps before arrival. Many cities have their own ride-sharing or transit apps.' },
      { title: 'Validate Tickets', description: 'In many European cities, you must validate train/bus tickets before boarding or face fines.' },
      { title: 'Licensed Taxis Only', description: 'Use official taxi stands or app-based services. Agree on price before getting in if no meter is used.' },
      { title: 'Walking Tours', description: 'Many cities offer free walking tours where you tip at the end. Great way to get oriented and learn local tips.' }
    ]
  },
  {
    id: 5,
    category: 'Money & Budgeting',
    icon: CreditCard,
    color: '#8b5cf6',
    tips: [
      { title: 'Notify Your Bank', description: 'Tell your bank about your travel dates to avoid card blocks. Ask about international transaction fees.' },
      { title: 'Carry Some Cash', description: 'Have local currency for small purchases. Exchange money at banks or ATMs rather than airport kiosks.' },
      { title: 'Budget Daily', description: 'Set a daily budget and track expenses. Use apps to convert currencies and manage spending.' },
      { title: 'Hidden Fees', description: 'Watch for dynamic currency conversion at ATMs and shops. Always pay in local currency.' },
      { title: 'Backup Cards', description: 'Carry multiple payment methods from different banks. Keep a backup card separate from your wallet.' },
      { title: 'Free Activities', description: 'Research free museum days, parks, and walking tours. Many cities offer discount cards for attractions.' }
    ]
  },
  {
    id: 6,
    category: 'Health & Wellness',
    icon: Heart,
    color: '#ec4899',
    tips: [
      { title: 'Stay Hydrated', description: 'Drink plenty of water, especially when flying or in hot climates. Carry a reusable water bottle.' },
      { title: 'Jet Lag Management', description: 'Adjust to local time immediately. Get sunlight during the day and avoid naps longer than 20 minutes.' },
      { title: 'Food Safety', description: 'Be cautious with street food and tap water in some regions. When in doubt, eat where locals eat.' },
      { title: 'Sun Protection', description: 'Use sunscreen even on cloudy days. Wear hats and sunglasses, especially near water or snow.' },
      { title: 'Stay Active', description: 'Walk instead of taxi when possible. Many destinations are best explored on foot.' },
      { title: 'Mental Health', description: 'Take breaks from sightseeing. It is okay to have a slow day—you are on vacation after all.' }
    ]
  },
  {
    id: 7,
    category: 'Weather & Seasons',
    icon: Sun,
    color: '#f97316',
    tips: [
      { title: 'Research Seasons', description: 'Check the best time to visit your destination. Consider shoulder seasons for fewer crowds and lower prices.' },
      { title: 'Pack for Weather', description: 'Check the forecast before packing. Bring layers even in warm destinations for air-conditioned spaces.' },
      { title: 'Rainy Season', description: 'Traveling during monsoon can mean great deals but plan indoor activities. Pack a compact umbrella.' },
      { title: 'Extreme Heat', description: 'In very hot destinations, plan outdoor activities for early morning or evening. Rest during peak heat.' },
      { title: 'Winter Travel', description: 'Pack thermal layers, waterproof boots, and hand warmers for cold destinations. Days are shorter.' },
      { title: 'Local Events', description: 'Check for festivals or holidays that might affect opening hours, prices, or availability.' }
    ]
  },
  {
    id: 8,
    category: 'Photography Tips',
    icon: Camera,
    color: '#06b6d4',
    tips: [
      { title: 'Golden Hour', description: 'The hour after sunrise and before sunset offers the best light for photos. Plan your visits accordingly.' },
      { title: 'Backup Photos', description: 'Upload photos to cloud storage regularly. Bring extra memory cards and batteries.' },
      { title: 'Capture Moments', description: 'Balance photography with being present. Sometimes the best memories are not in photos.' },
      { title: 'Include Yourself', description: 'Do not just photograph places—get in the photos too. Use a small tripod or ask locals for help.' },
      { title: 'Details Matter', description: 'Photograph local food, signs, and small details. These often evoke memories more than landmarks.' },
      { title: 'Respect Privacy', description: 'Not everyone wants their photo taken. Be respectful and ask permission when photographing people.' }
    ]
  }
];

function TravelTips() {
  const [expandedCategory, setExpandedCategory] = useState(null);

  const toggleCategory = (id) => {
    setExpandedCategory(expandedCategory === id ? null : id);
  };

  return (
    <div className="travel-tips-page">
      <div className="tips-header">
        <h1>Travel Tips & Advice</h1>
        <p>Expert tips to make your journey smoother, safer, and more enjoyable</p>
      </div>

      <div className="tips-categories">
        {tipsData.map((category) => {
          const Icon = category.icon;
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
                {isExpanded ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
              </button>
              
              {isExpanded && (
                <div className="tips-list">
                  {category.tips.map((tip, index) => (
                    <div key={index} className="tip-item">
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
    </div>
  );
}

export default TravelTips;
