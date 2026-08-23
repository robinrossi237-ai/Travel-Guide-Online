import os
import json
import re
import urllib.parse
import urllib.request
import urllib.error
from dotenv import load_dotenv
from flask import Flask, request, jsonify, send_from_directory, send_file
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from datetime import timedelta, datetime, date
import bcrypt
from pathlib import Path
import uuid
from werkzeug.exceptions import RequestEntityTooLarge
from models import (
    db,
    User,
    Attraction,
    Hotel,
    Restaurant,
    Review,
    Favorite,
    Trip,
    TripItem,
    Booking,
    PaymentProof,
)

load_dotenv()

app = Flask(__name__)
os.makedirs(app.instance_path, exist_ok=True)

database_url = os.environ.get('DATABASE_URL')
if database_url and database_url.startswith('postgres://'):
    database_url = database_url.replace('postgres://', 'postgresql://', 1)
sqlite_path = (Path(app.instance_path) / 'tourguide.db').as_posix()
app.config['SQLALCHEMY_DATABASE_URI'] = database_url or f"sqlite:///{sqlite_path}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
jwt_secret = os.environ.get('SESSION_SECRET')
if not jwt_secret:
    if os.environ.get('FLASK_ENV') == 'production':
        raise ValueError("SESSION_SECRET environment variable is required")
    jwt_secret = 'dev-secret-change-me'
    print("WARNING: SESSION_SECRET not set; using an insecure development default. Set SESSION_SECRET to silence this.")
app.config['JWT_SECRET_KEY'] = jwt_secret
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=7)

try:
    max_upload_mb = int(os.environ.get('MAX_UPLOAD_MB', '8'))
except ValueError:
    max_upload_mb = 8
app.config['MAX_CONTENT_LENGTH'] = max_upload_mb * 1024 * 1024

CORS(app, supports_credentials=True)
jwt = JWTManager(app)
db.init_app(app)

with app.app_context():
    db.create_all()

    auto_seed = os.environ.get('AUTO_SEED')
    if auto_seed is None:
        should_seed = (not database_url) and (os.environ.get('FLASK_ENV') != 'production')
    else:
        should_seed = auto_seed.strip().lower() in {'1', 'true', 'yes', 'on'}

    if should_seed:
        from seed import seed_database

        seeded = seed_database()
        if seeded:
            print("Database seeded successfully!")
            print("Admin login: admin@tourguide.com / admin123")

@app.errorhandler(RequestEntityTooLarge)
def handle_file_too_large(_err):
    return jsonify({'error': f'File too large. Max {max_upload_mb}MB.'}), 413

def _currency_code():
    return (os.environ.get('CURRENCY_CODE') or 'XAF').strip() or 'XAF'

def _payment_instructions():
    return (
        os.environ.get('PAYMENT_INSTRUCTIONS')
        or 'Pay using the provided payment method, then upload a clear screenshot/photo of your payment proof.'
    )

def _travel_tips_file():
    return Path(app.instance_path) / 'travel_tips.json'

def _default_travel_tips():
    return [
        {
            'id': 1,
            'category': 'Packing Essentials',
            'icon_key': 'luggage',
            'color': '#667eea',
            'tips': [
                {'id': 1, 'title': 'Roll Your Clothes', 'description': 'Rolling clothes instead of folding saves space and reduces wrinkles. Use packing cubes for better organization.'},
                {'id': 2, 'title': 'Pack Light', 'description': 'Aim to pack only what you can carry comfortably. A general rule is to pack half of what you think you need.'},
                {'id': 3, 'title': 'Essential Documents', 'description': 'Keep copies of your passport, ID, and important documents in both physical and digital form.'},
                {'id': 4, 'title': 'Universal Adapter', 'description': 'Carry a universal power adapter that works in multiple countries. Check voltage requirements for your devices.'},
                {'id': 5, 'title': 'First Aid Kit', 'description': 'Pack basic medications, bandages, and any prescription medicines you need. Include motion sickness pills if needed.'},
                {'id': 6, 'title': 'Layered Clothing', 'description': 'Pack versatile layers that can be mixed and matched. This prepares you for varying weather conditions.'},
            ],
        },
        {
            'id': 2,
            'category': 'Safety & Security',
            'icon_key': 'shield',
            'color': '#22c55e',
            'tips': [
                {'id': 1, 'title': 'Stay Aware', 'description': 'Be aware of your surroundings, especially in crowded tourist areas. Keep valuables secure and close to your body.'},
                {'id': 2, 'title': 'Share Your Itinerary', 'description': 'Let someone at home know your travel plans and check in regularly. Share your location when possible.'},
                {'id': 3, 'title': 'Secure Your Belongings', 'description': 'Use hotel safes for valuables. Consider anti-theft bags with hidden zippers and slash-proof straps.'},
                {'id': 4, 'title': 'Travel Insurance', 'description': 'Always get comprehensive travel insurance covering medical emergencies, trip cancellation, and lost luggage.'},
                {'id': 5, 'title': 'Emergency Contacts', 'description': 'Save local emergency numbers and your embassy contact information. Know where the nearest hospital is.'},
                {'id': 6, 'title': 'Avoid Flashy Items', 'description': 'Leave expensive jewelry at home and avoid displaying large amounts of cash or expensive electronics.'},
            ],
        },
        {
            'id': 3,
            'category': 'Local Customs & Etiquette',
            'icon_key': 'users',
            'color': '#f59e0b',
            'tips': [
                {'id': 1, 'title': 'Research Before You Go', 'description': 'Learn basic customs, greetings, and taboos of your destination. What is polite in one culture may be offensive in another.'},
                {'id': 2, 'title': 'Dress Appropriately', 'description': 'Respect local dress codes, especially at religious sites. Pack modest clothing for conservative destinations.'},
                {'id': 3, 'title': 'Learn Basic Phrases', 'description': 'Learning hello, thank you, and please in the local language shows respect and opens doors.'},
                {'id': 4, 'title': 'Tipping Customs', 'description': 'Research tipping expectations as they vary greatly by country. Some places consider tipping rude while others expect it.'},
                {'id': 5, 'title': 'Photography Etiquette', 'description': 'Always ask before photographing people. Some sites prohibit photography or require permits.'},
                {'id': 6, 'title': 'Religious Respect', 'description': 'Remove shoes when required, cover your head if needed, and maintain silence in places of worship.'},
            ],
        },
        {
            'id': 4,
            'category': 'Transportation Tips',
            'icon_key': 'plane',
            'color': '#3b82f6',
            'tips': [
                {'id': 1, 'title': 'Book in Advance', 'description': 'Reserve flights and trains early for better prices. Midweek travel is often cheaper than weekends.'},
                {'id': 2, 'title': 'Airport Arrival', 'description': 'Arrive at least 2-3 hours early for international flights. Check-in online to save time.'},
                {'id': 3, 'title': 'Local Transport Apps', 'description': 'Download local transportation apps before arrival. Many cities have their own ride-sharing or transit apps.'},
                {'id': 4, 'title': 'Validate Tickets', 'description': 'In many European cities, you must validate train or bus tickets before boarding or face fines.'},
                {'id': 5, 'title': 'Licensed Taxis Only', 'description': 'Use official taxi stands or app-based services. Agree on price before getting in if no meter is used.'},
                {'id': 6, 'title': 'Walking Tours', 'description': 'Many cities offer free walking tours where you tip at the end. Great way to get oriented and learn local tips.'},
            ],
        },
        {
            'id': 5,
            'category': 'Money & Budgeting',
            'icon_key': 'credit',
            'color': '#8b5cf6',
            'tips': [
                {'id': 1, 'title': 'Notify Your Bank', 'description': 'Tell your bank about your travel dates to avoid card blocks. Ask about international transaction fees.'},
                {'id': 2, 'title': 'Carry Some Cash', 'description': 'Have local currency for small purchases. Exchange money at banks or ATMs rather than airport kiosks.'},
                {'id': 3, 'title': 'Budget Daily', 'description': 'Set a daily budget and track expenses. Use apps to convert currencies and manage spending.'},
                {'id': 4, 'title': 'Hidden Fees', 'description': 'Watch for dynamic currency conversion at ATMs and shops. Always pay in local currency.'},
                {'id': 5, 'title': 'Backup Cards', 'description': 'Carry multiple payment methods from different banks. Keep a backup card separate from your wallet.'},
                {'id': 6, 'title': 'Free Activities', 'description': 'Research free museum days, parks, and walking tours. Many cities offer discount cards for attractions.'},
            ],
        },
        {
            'id': 6,
            'category': 'Health & Wellness',
            'icon_key': 'heart',
            'color': '#ec4899',
            'tips': [
                {'id': 1, 'title': 'Stay Hydrated', 'description': 'Drink plenty of water, especially when flying or in hot climates. Carry a reusable water bottle.'},
                {'id': 2, 'title': 'Jet Lag Management', 'description': 'Adjust to local time immediately. Get sunlight during the day and avoid naps longer than 20 minutes.'},
                {'id': 3, 'title': 'Food Safety', 'description': 'Be cautious with street food and tap water in some regions. When in doubt, eat where locals eat.'},
                {'id': 4, 'title': 'Sun Protection', 'description': 'Use sunscreen even on cloudy days. Wear hats and sunglasses, especially near water or snow.'},
                {'id': 5, 'title': 'Stay Active', 'description': 'Walk instead of taxi when possible. Many destinations are best explored on foot.'},
                {'id': 6, 'title': 'Mental Health', 'description': 'Take breaks from sightseeing. It is okay to have a slow day - you are on vacation after all.'},
            ],
        },
        {
            'id': 7,
            'category': 'Weather & Seasons',
            'icon_key': 'sun',
            'color': '#f97316',
            'tips': [
                {'id': 1, 'title': 'Research Seasons', 'description': 'Check the best time to visit your destination. Consider shoulder seasons for fewer crowds and lower prices.'},
                {'id': 2, 'title': 'Pack for Weather', 'description': 'Check the forecast before packing. Bring layers even in warm destinations for air-conditioned spaces.'},
                {'id': 3, 'title': 'Rainy Season', 'description': 'Traveling during monsoon can mean great deals but plan indoor activities. Pack a compact umbrella.'},
                {'id': 4, 'title': 'Extreme Heat', 'description': 'In very hot destinations, plan outdoor activities for early morning or evening. Rest during peak heat.'},
                {'id': 5, 'title': 'Winter Travel', 'description': 'Pack thermal layers, waterproof boots, and hand warmers for cold destinations. Days are shorter.'},
                {'id': 6, 'title': 'Local Events', 'description': 'Check for festivals or holidays that might affect opening hours, prices, or availability.'},
            ],
        },
        {
            'id': 8,
            'category': 'Photography Tips',
            'icon_key': 'camera',
            'color': '#06b6d4',
            'tips': [
                {'id': 1, 'title': 'Golden Hour', 'description': 'The hour after sunrise and before sunset offers the best light for photos. Plan your visits accordingly.'},
                {'id': 2, 'title': 'Backup Photos', 'description': 'Upload photos to cloud storage regularly. Bring extra memory cards and batteries.'},
                {'id': 3, 'title': 'Capture Moments', 'description': 'Balance photography with being present. Sometimes the best memories are not in photos.'},
                {'id': 4, 'title': 'Include Yourself', 'description': 'Do not just photograph places - get in the photos too. Use a small tripod or ask locals for help.'},
                {'id': 5, 'title': 'Details Matter', 'description': 'Photograph local food, signs, and small details. These often evoke memories more than landmarks.'},
                {'id': 6, 'title': 'Respect Privacy', 'description': 'Not everyone wants their photo taken. Be respectful and ask permission when photographing people.'},
            ],
        },
    ]

def _load_travel_tips():
    path = _travel_tips_file()
    if path.exists():
        try:
            with path.open('r', encoding='utf-8') as f:
                data = json.load(f)
            if isinstance(data, list):
                return data
        except (OSError, json.JSONDecodeError):
            pass
    data = _default_travel_tips()
    _save_travel_tips(data)
    return data

def _save_travel_tips(data):
    path = _travel_tips_file()
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=True, indent=2)

def _geocode_location(query):
    query = (query or '').strip()
    if not query:
        return None, 'Location is required.'

    params = urllib.parse.urlencode({'format': 'json', 'limit': 1, 'q': query})
    url = f"https://nominatim.openstreetmap.org/search?{params}"
    req = urllib.request.Request(url, headers={'User-Agent': 'TourGuide/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            payload = json.load(resp)
    except urllib.error.URLError:
        return None, 'Unable to verify location. Please try again.'
    except json.JSONDecodeError:
        return None, 'Unable to verify location. Please try again.'

    if not payload:
        return None, 'Location not found. Please enter a valid location.'

    try:
        lat = float(payload[0].get('lat'))
        lng = float(payload[0].get('lon'))
    except (TypeError, ValueError):
        return None, 'Location not found. Please enter a valid location.'

    return (lat, lng), None

def _resolve_location(data, required=False):
    location_query = (data.get('location_query') or data.get('location') or '').strip()
    if location_query:
        return _geocode_location(location_query)

    lat = data.get('latitude')
    lng = data.get('longitude')
    if lat is not None or lng is not None:
        try:
            lat_val = float(lat)
            lng_val = float(lng)
        except (TypeError, ValueError):
            return None, 'Latitude and longitude must be valid numbers.'
        if not (-90 <= lat_val <= 90 and -180 <= lng_val <= 180):
            return None, 'Latitude or longitude values are out of range.'
        return (lat_val, lng_val), None

    if required:
        return None, 'Location is required. Enter a city, landmark, or address.'

    return None, None

def _parse_iso_date(value, field_name):
    if value is None:
        return None, None
    if isinstance(value, date):
        return value, None
    if not isinstance(value, str):
        return None, f"{field_name} must be a YYYY-MM-DD string"
    try:
        return date.fromisoformat(value), None
    except ValueError:
        return None, f"{field_name} must be a valid YYYY-MM-DD date"


def _parse_fcfa_amount(value, field_name):
    if value is None or value == '':
        return None, None

    if isinstance(value, bool):
        return None, f"{field_name} must be an integer amount in FCFA"

    if isinstance(value, str):
        cleaned = re.sub(r'[\s,]', '', value.strip())
        if not cleaned:
            return None, None
        if not re.fullmatch(r'\d+', cleaned):
            return None, f"{field_name} must be an integer amount in FCFA"
        amount = int(cleaned)
    else:
        if isinstance(value, float) and not value.is_integer():
            return None, f"{field_name} must be an integer amount in FCFA"
        try:
            amount = int(value)
        except (TypeError, ValueError):
            return None, f"{field_name} must be an integer amount in FCFA"

    if amount < 0:
        return None, f"{field_name} must be greater than or equal to 0"

    return amount, None


def _format_fcfa_price_range(min_fcfa, max_fcfa):
    return f"{min_fcfa} - {max_fcfa} FCFA"


def _resolve_restaurant_price_range(data, current_value=None):
    has_min = 'price_range_min_fcfa' in data and data.get('price_range_min_fcfa') not in (None, '')
    has_max = 'price_range_max_fcfa' in data and data.get('price_range_max_fcfa') not in (None, '')

    if has_min or has_max:
        if not has_min or not has_max:
            return None, 'Both price_range_min_fcfa and price_range_max_fcfa are required'

        min_fcfa, min_err = _parse_fcfa_amount(data.get('price_range_min_fcfa'), 'price_range_min_fcfa')
        max_fcfa, max_err = _parse_fcfa_amount(data.get('price_range_max_fcfa'), 'price_range_max_fcfa')
        if min_err or max_err:
            return None, min_err or max_err
        if min_fcfa > max_fcfa:
            return None, 'price_range_min_fcfa cannot be greater than price_range_max_fcfa'

        return _format_fcfa_price_range(min_fcfa, max_fcfa), None

    if 'price_range' in data:
        legacy_value = (data.get('price_range') or '').strip()
        return legacy_value or None, None

    return current_value, None

def _generate_booking_reference():
    for _ in range(20):
        ref = f"TG-{uuid.uuid4().hex[:10].upper()}"
        if Booking.query.filter_by(reference=ref).first() is None:
            return ref
    raise RuntimeError("Unable to generate unique booking reference")

_ALLOWED_IMAGE_MIME = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
}

def _save_upload(file_storage, subdir):
    if not file_storage or not file_storage.filename:
        return None, None, 'No file provided'

    ext = _ALLOWED_IMAGE_MIME.get(file_storage.mimetype or '')
    if not ext:
        return (
            None,
            None,
            'Unsupported file type. Please upload a JPG, PNG, WebP, HEIC, or HEIF image.',
        )

    uploads_root = Path(app.instance_path) / 'uploads' / subdir
    uploads_root.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4().hex}.{ext}"
    abs_path = uploads_root / filename
    file_storage.save(abs_path)

    rel_path = abs_path.relative_to(Path(app.instance_path)).as_posix()
    meta = {
        'file_path': rel_path,
        'original_filename': file_storage.filename,
        'mime_type': file_storage.mimetype,
        'file_size': abs_path.stat().st_size if abs_path.exists() else None,
        'filename': filename,
    }
    return abs_path, meta, None

def _cleanup_listing_dependencies(listing_type, listing_id):
    if listing_type == 'attraction':
        Review.query.filter_by(attraction_id=listing_id).delete(synchronize_session=False)
        Favorite.query.filter_by(attraction_id=listing_id).delete(synchronize_session=False)
        TripItem.query.filter_by(attraction_id=listing_id).delete(synchronize_session=False)
        for booking in Booking.query.filter_by(attraction_id=listing_id).all():
            db.session.delete(booking)
    elif listing_type == 'hotel':
        Review.query.filter_by(hotel_id=listing_id).delete(synchronize_session=False)
        Favorite.query.filter_by(hotel_id=listing_id).delete(synchronize_session=False)
        TripItem.query.filter_by(hotel_id=listing_id).delete(synchronize_session=False)
        for booking in Booking.query.filter_by(hotel_id=listing_id).all():
            db.session.delete(booking)
    elif listing_type == 'restaurant':
        Review.query.filter_by(restaurant_id=listing_id).delete(synchronize_session=False)
        Favorite.query.filter_by(restaurant_id=listing_id).delete(synchronize_session=False)
        TripItem.query.filter_by(restaurant_id=listing_id).delete(synchronize_session=False)
        for booking in Booking.query.filter_by(restaurant_id=listing_id).all():
            db.session.delete(booking)

@app.route('/', methods=['GET'])
def index():
    return jsonify(
        {
            'name': 'TourGuide API',
            'status': 'ok',
            'endpoints': {
                'auth': ['/api/auth/signup', '/api/auth/login', '/api/auth/me', '/api/auth/profile'],
                'attractions': '/api/attractions',
                'hotels': '/api/hotels',
                'restaurants': '/api/restaurants',
                'reviews': '/api/reviews',
                'favorites': '/api/favorites',
                'trips': '/api/trips',
                'bookings': '/api/bookings',
                'admin': ['/api/admin/stats', '/api/admin/users', '/api/admin/reviews', '/api/admin/payment-proofs'],
                'map': '/api/map/places',
            },
        }
    )


@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'})


@app.route('/api/auth/signup', methods=['POST'])
def signup():
    data = request.get_json()
    
    if not data.get('full_name') or not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Full name, email and password are required'}), 400
    
    if len(data['password']) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    
    if User.query.filter_by(email=data['email'].lower()).first():
        return jsonify({'error': 'Email already registered'}), 400
    
    password_hash = bcrypt.hashpw(data['password'].encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    user = User(
        full_name=data['full_name'],
        email=data['email'].lower(),
        password_hash=password_hash,
        phone=data.get('phone'),
        role='user'
    )
    
    db.session.add(user)
    db.session.commit()
    
    return jsonify({'message': 'Registration successful', 'user': user.to_dict()}), 201

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    
    if not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Email and password are required'}), 400
    
    user = User.query.filter_by(email=data['email'].lower()).first()
    
    if not user or not bcrypt.checkpw(data['password'].encode('utf-8'), user.password_hash.encode('utf-8')):
        return jsonify({'error': 'Invalid email or password'}), 401
    
    access_token = create_access_token(identity=str(user.id))
    
    return jsonify({
        'message': 'Login successful',
        'access_token': access_token,
        'user': user.to_dict()
    }), 200

@app.route('/api/auth/me', methods=['GET'])
@jwt_required()
def get_current_user():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user.to_dict()}), 200

@app.route('/api/auth/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    data = request.get_json()
    
    if data.get('full_name'):
        user.full_name = data['full_name']
    if data.get('phone'):
        user.phone = data['phone']
    
    db.session.commit()
    return jsonify({'user': user.to_dict()}), 200

@app.route('/api/attractions', methods=['GET'])
def get_attractions():
    attractions = Attraction.query.all()
    return jsonify([a.to_dict() for a in attractions]), 200

@app.route('/api/attractions/<int:id>', methods=['GET'])
def get_attraction(id):
    attraction = Attraction.query.get_or_404(id)
    return jsonify(attraction.to_dict()), 200

@app.route('/api/attractions', methods=['POST'])
@jwt_required()
def create_attraction():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    data = request.get_json() or {}
    coords, loc_err = _resolve_location(data, required=True)
    if loc_err:
        return jsonify({'error': loc_err}), 400
    latitude, longitude = coords
    if not data.get('name') or not data.get('city'):
        return jsonify({'error': 'Name and city are required'}), 400

    attraction = Attraction(
        name=data['name'],
        description=data.get('description'),
        city=data['city'],
        entry_fee=data.get('entry_fee', 0),
        best_time=data.get('best_time'),
        image_url=data.get('image_url'),
        latitude=latitude,
        longitude=longitude
    )
    db.session.add(attraction)
    db.session.commit()
    return jsonify(attraction.to_dict()), 201

@app.route('/api/attractions/<int:id>', methods=['PUT'])
@jwt_required()
def update_attraction(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    attraction = Attraction.query.get_or_404(id)
    data = request.get_json() or {}
    coords, loc_err = _resolve_location(data, required=False)
    if loc_err:
        return jsonify({'error': loc_err}), 400
    
    for key in ['name', 'description', 'city', 'entry_fee', 'best_time', 'image_url', 'latitude', 'longitude']:
        if key in data:
            setattr(attraction, key, data[key])

    if coords:
        attraction.latitude, attraction.longitude = coords
    
    db.session.commit()
    return jsonify(attraction.to_dict()), 200

@app.route('/api/attractions/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_attraction(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    attraction = Attraction.query.get_or_404(id)
    _cleanup_listing_dependencies('attraction', attraction.id)
    db.session.delete(attraction)
    db.session.commit()
    return jsonify({'message': 'Attraction deleted'}), 200

@app.route('/api/hotels', methods=['GET'])
def get_hotels():
    hotels = Hotel.query.all()
    return jsonify([h.to_dict() for h in hotels]), 200

@app.route('/api/hotels/<int:id>', methods=['GET'])
def get_hotel(id):
    hotel = Hotel.query.get_or_404(id)
    return jsonify(hotel.to_dict()), 200

@app.route('/api/hotels', methods=['POST'])
@jwt_required()
def create_hotel():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    data = request.get_json() or {}
    coords, loc_err = _resolve_location(data, required=True)
    if loc_err:
        return jsonify({'error': loc_err}), 400

    if not data.get('name') or not data.get('city'):
        return jsonify({'error': 'Name and city are required'}), 400

    price_raw = data.get('price_per_night')
    if price_raw is None:
        return jsonify({'error': 'Price per night is required'}), 400
    try:
        price_per_night = float(price_raw)
    except (TypeError, ValueError):
        return jsonify({'error': 'Price per night must be a number'}), 400

    hotel = Hotel(
        name=data['name'],
        description=data.get('description'),
        city=data['city'],
        price_per_night=price_per_night,
        contact=data.get('contact'),
        rating=data.get('rating', 0),
        image_url=data.get('image_url'),
        latitude=coords[0],
        longitude=coords[1]
    )
    db.session.add(hotel)
    db.session.commit()
    return jsonify(hotel.to_dict()), 201

@app.route('/api/hotels/<int:id>', methods=['PUT'])
@jwt_required()
def update_hotel(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    hotel = Hotel.query.get_or_404(id)
    data = request.get_json() or {}
    coords, loc_err = _resolve_location(data, required=False)
    if loc_err:
        return jsonify({'error': loc_err}), 400
    
    for key in ['name', 'description', 'city', 'price_per_night', 'contact', 'rating', 'image_url', 'latitude', 'longitude']:
        if key in data:
            setattr(hotel, key, data[key])

    if coords:
        hotel.latitude, hotel.longitude = coords
    
    db.session.commit()
    return jsonify(hotel.to_dict()), 200

@app.route('/api/hotels/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_hotel(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    hotel = Hotel.query.get_or_404(id)
    _cleanup_listing_dependencies('hotel', hotel.id)
    db.session.delete(hotel)
    db.session.commit()
    return jsonify({'message': 'Hotel deleted'}), 200

@app.route('/api/restaurants', methods=['GET'])
def get_restaurants():
    restaurants = Restaurant.query.all()
    return jsonify([r.to_dict() for r in restaurants]), 200

@app.route('/api/restaurants/<int:id>', methods=['GET'])
def get_restaurant(id):
    restaurant = Restaurant.query.get_or_404(id)
    return jsonify(restaurant.to_dict()), 200

@app.route('/api/restaurants', methods=['POST'])
@jwt_required()
def create_restaurant():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    data = request.get_json() or {}
    coords, loc_err = _resolve_location(data, required=True)
    if loc_err:
        return jsonify({'error': loc_err}), 400
    if not data.get('name') or not data.get('city'):
        return jsonify({'error': 'Name and city are required'}), 400

    price_range, price_range_err = _resolve_restaurant_price_range(data)
    if price_range_err:
        return jsonify({'error': price_range_err}), 400

    restaurant = Restaurant(
        name=data['name'],
        description=data.get('description'),
        city=data['city'],
        cuisine_type=data.get('cuisine_type'),
        price_range=price_range,
        contact=data.get('contact'),
        menu_highlights=data.get('menu_highlights'),
        image_url=data.get('image_url'),
        latitude=coords[0],
        longitude=coords[1]
    )
    db.session.add(restaurant)
    db.session.commit()
    return jsonify(restaurant.to_dict()), 201

@app.route('/api/restaurants/<int:id>', methods=['PUT'])
@jwt_required()
def update_restaurant(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    restaurant = Restaurant.query.get_or_404(id)
    data = request.get_json() or {}
    coords, loc_err = _resolve_location(data, required=False)
    if loc_err:
        return jsonify({'error': loc_err}), 400

    price_range, price_range_err = _resolve_restaurant_price_range(data, current_value=restaurant.price_range)
    if price_range_err:
        return jsonify({'error': price_range_err}), 400

    for key in ['name', 'description', 'city', 'cuisine_type', 'contact', 'menu_highlights', 'image_url', 'latitude', 'longitude']:
        if key in data:
            setattr(restaurant, key, data[key])

    restaurant.price_range = price_range

    if coords:
        restaurant.latitude, restaurant.longitude = coords
    
    db.session.commit()
    return jsonify(restaurant.to_dict()), 200

@app.route('/api/restaurants/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_restaurant(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    restaurant = Restaurant.query.get_or_404(id)
    _cleanup_listing_dependencies('restaurant', restaurant.id)
    db.session.delete(restaurant)
    db.session.commit()
    return jsonify({'message': 'Restaurant deleted'}), 200

@app.route('/api/travel-tips', methods=['GET'])
def get_travel_tips():
    return jsonify(_load_travel_tips()), 200

@app.route('/api/travel-tips', methods=['PUT'])
@jwt_required()
def update_travel_tips():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403

    data = request.get_json()
    if not isinstance(data, list):
        return jsonify({'error': 'Invalid travel tips payload'}), 400

    for category in data:
        if not isinstance(category, dict):
            return jsonify({'error': 'Invalid category data'}), 400
        if not category.get('category'):
            return jsonify({'error': 'Category name is required'}), 400
        tips = category.get('tips')
        if not isinstance(tips, list):
            return jsonify({'error': 'Category tips must be a list'}), 400
        for tip in tips:
            if not isinstance(tip, dict):
                return jsonify({'error': 'Invalid tip data'}), 400
            if not tip.get('title') or not tip.get('description'):
                return jsonify({'error': 'Each tip must include a title and description'}), 400

    _save_travel_tips(data)
    return jsonify({'message': 'Travel tips updated'}), 200

@app.route('/api/reviews', methods=['GET'])
def get_reviews():
    status = request.args.get('status')
    if status:
        reviews = Review.query.filter_by(status=status).all()
    else:
        reviews = Review.query.filter_by(status='approved').all()
    return jsonify([r.to_dict() for r in reviews]), 200

@app.route('/api/reviews', methods=['POST'])
@jwt_required()
def create_review():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user and user.role == 'admin':
        return jsonify({'error': 'Admins cannot create reviews'}), 403
    data = request.get_json()
    
    review = Review(
        user_id=int(user_id),
        attraction_id=data.get('attraction_id'),
        hotel_id=data.get('hotel_id'),
        restaurant_id=data.get('restaurant_id'),
        rating=data['rating'],
        comment=data.get('comment'),
        status='pending'
    )
    db.session.add(review)
    db.session.commit()
    return jsonify(review.to_dict()), 201

@app.route('/api/reviews/<int:id>', methods=['PUT'])
@jwt_required()
def update_review_status(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    review = Review.query.get_or_404(id)
    data = request.get_json()
    review.status = data.get('status', review.status)
    db.session.commit()
    return jsonify(review.to_dict()), 200

@app.route('/api/reviews/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_review(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    review = Review.query.get_or_404(id)
    db.session.delete(review)
    db.session.commit()
    return jsonify({'message': 'Review deleted'}), 200

@app.route('/api/favorites', methods=['GET'])
@jwt_required()
def get_favorites():
    user_id = get_jwt_identity()
    favorites = Favorite.query.filter_by(user_id=int(user_id)).all()
    result = []
    for fav in favorites:
        fav_dict = fav.to_dict()
        if fav.attraction_id:
            attraction = Attraction.query.get(fav.attraction_id)
            if attraction:
                fav_dict['item'] = attraction.to_dict()
        elif fav.hotel_id:
            hotel = Hotel.query.get(fav.hotel_id)
            if hotel:
                fav_dict['item'] = hotel.to_dict()
        elif fav.restaurant_id:
            restaurant = Restaurant.query.get(fav.restaurant_id)
            if restaurant:
                fav_dict['item'] = restaurant.to_dict()
        result.append(fav_dict)
    return jsonify(result), 200

@app.route('/api/favorites', methods=['POST'])
@jwt_required()
def add_favorite():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user and user.role == 'admin':
        return jsonify({'error': 'Admins cannot add favorites'}), 403
    data = request.get_json()
    
    existing = Favorite.query.filter_by(
        user_id=int(user_id),
        attraction_id=data.get('attraction_id'),
        hotel_id=data.get('hotel_id'),
        restaurant_id=data.get('restaurant_id')
    ).first()
    
    if existing:
        return jsonify({'error': 'Already in favorites'}), 400
    
    favorite = Favorite(
        user_id=int(user_id),
        attraction_id=data.get('attraction_id'),
        hotel_id=data.get('hotel_id'),
        restaurant_id=data.get('restaurant_id')
    )
    db.session.add(favorite)
    db.session.commit()
    return jsonify(favorite.to_dict()), 201

@app.route('/api/favorites/<int:id>', methods=['DELETE'])
@jwt_required()
def remove_favorite(id):
    user_id = get_jwt_identity()
    favorite = Favorite.query.filter_by(id=id, user_id=int(user_id)).first()
    if not favorite:
        return jsonify({'error': 'Favorite not found'}), 404
    db.session.delete(favorite)
    db.session.commit()
    return jsonify({'message': 'Removed from favorites'}), 200

@app.route('/api/trips', methods=['GET'])
@jwt_required()
def get_trips():
    user_id = get_jwt_identity()
    trips = Trip.query.filter_by(user_id=int(user_id)).all()
    return jsonify([t.to_dict() for t in trips]), 200

@app.route('/api/trips', methods=['POST'])
@jwt_required()
def create_trip():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    trip = Trip(
        user_id=int(user_id),
        name=data['name'],
        start_date=data.get('start_date'),
        end_date=data.get('end_date'),
        budget=data.get('budget'),
        notes=data.get('notes')
    )
    db.session.add(trip)
    db.session.commit()
    return jsonify(trip.to_dict()), 201

@app.route('/api/trips/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_trip(id):
    user_id = get_jwt_identity()
    trip = Trip.query.filter_by(id=id, user_id=int(user_id)).first()
    if not trip:
        return jsonify({'error': 'Trip not found'}), 404
    db.session.delete(trip)
    db.session.commit()
    return jsonify({'message': 'Trip deleted'}), 200

@app.route('/api/payment/instructions', methods=['GET'])
def get_payment_instructions():
    return jsonify({'instructions': _payment_instructions(), 'currency': _currency_code()}), 200

@app.route('/api/bookings', methods=['GET'])
@jwt_required()
def get_bookings():
    user_id = get_jwt_identity()
    bookings = Booking.query.filter_by(user_id=int(user_id)).order_by(Booking.created_at.desc()).all()
    result = []

    for booking in bookings:
        booking_dict = booking.to_dict()

        if booking.attraction_id:
            attraction = Attraction.query.get(booking.attraction_id)
            if attraction:
                booking_dict['item'] = attraction.to_dict()
        elif booking.hotel_id:
            hotel = Hotel.query.get(booking.hotel_id)
            if hotel:
                booking_dict['item'] = hotel.to_dict()
        elif booking.restaurant_id:
            restaurant = Restaurant.query.get(booking.restaurant_id)
            if restaurant:
                booking_dict['item'] = restaurant.to_dict()

        latest_proof = (
            PaymentProof.query.filter_by(booking_id=booking.id)
            .order_by(PaymentProof.created_at.desc())
            .first()
        )
        if latest_proof:
            booking_dict['latest_payment_proof'] = latest_proof.to_dict()

        result.append(booking_dict)

    return jsonify(result), 200

@app.route('/api/bookings', methods=['POST'])
@jwt_required()
def create_booking():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user and user.role == 'admin':
        return jsonify({'error': 'Admins cannot create bookings'}), 403
    data = request.get_json() or {}

    attraction_id = data.get('attraction_id')
    hotel_id = data.get('hotel_id')
    restaurant_id = data.get('restaurant_id')

    target_count = sum(1 for v in (attraction_id, hotel_id, restaurant_id) if v)
    if target_count != 1:
        return jsonify({'error': 'Provide exactly one of attraction_id, hotel_id, restaurant_id'}), 400

    try:
        guests = int(data.get('guests', 1))
    except (TypeError, ValueError):
        return jsonify({'error': 'guests must be an integer'}), 400

    if guests < 1 or guests > 50:
        return jsonify({'error': 'guests must be between 1 and 50'}), 400

    currency = _currency_code()
    reference = _generate_booking_reference()
    notes = data.get('notes')

    booking = None

    if hotel_id:
        try:
            hotel_id_int = int(hotel_id)
        except (TypeError, ValueError):
            return jsonify({'error': 'hotel_id must be an integer'}), 400

        hotel = Hotel.query.get(hotel_id_int)
        if not hotel:
            return jsonify({'error': 'Hotel not found'}), 404

        start_date, start_err = _parse_iso_date(data.get('start_date'), 'start_date')
        end_date, end_err = _parse_iso_date(data.get('end_date'), 'end_date')
        if start_err or end_err:
            return jsonify({'error': start_err or end_err}), 400
        if not start_date or not end_date:
            return jsonify({'error': 'start_date and end_date are required for hotel bookings'}), 400
        if end_date <= start_date:
            return jsonify({'error': 'end_date must be after start_date'}), 400

        nights = (end_date - start_date).days
        amount = float(hotel.price_per_night or 0) * nights

        booking = Booking(
            user_id=int(user_id),
            hotel_id=hotel.id,
            reference=reference,
            status='pending_payment',
            amount=amount,
            currency=currency,
            guests=guests,
            start_date=start_date,
            end_date=end_date,
            notes=notes,
        )

    elif attraction_id:
        try:
            attraction_id_int = int(attraction_id)
        except (TypeError, ValueError):
            return jsonify({'error': 'attraction_id must be an integer'}), 400

        attraction = Attraction.query.get(attraction_id_int)
        if not attraction:
            return jsonify({'error': 'Attraction not found'}), 404

        visit_date, visit_err = _parse_iso_date(data.get('visit_date'), 'visit_date')
        if visit_err:
            return jsonify({'error': visit_err}), 400
        if not visit_date:
            return jsonify({'error': 'visit_date is required for attraction bookings'}), 400

        amount = float(attraction.entry_fee or 0) * guests

        booking = Booking(
            user_id=int(user_id),
            attraction_id=attraction.id,
            reference=reference,
            status='pending_payment',
            amount=amount,
            currency=currency,
            guests=guests,
            visit_date=visit_date,
            notes=notes,
        )

    elif restaurant_id:
        try:
            restaurant_id_int = int(restaurant_id)
        except (TypeError, ValueError):
            return jsonify({'error': 'restaurant_id must be an integer'}), 400

        restaurant = Restaurant.query.get(restaurant_id_int)
        if not restaurant:
            return jsonify({'error': 'Restaurant not found'}), 404

        visit_date, visit_err = _parse_iso_date(data.get('visit_date'), 'visit_date')
        if visit_err:
            return jsonify({'error': visit_err}), 400
        if not visit_date:
            return jsonify({'error': 'visit_date is required for restaurant bookings'}), 400

        booking = Booking(
            user_id=int(user_id),
            restaurant_id=restaurant.id,
            reference=reference,
            status='pending_payment',
            amount=0,
            currency=currency,
            guests=guests,
            visit_date=visit_date,
            notes=notes,
        )

    db.session.add(booking)
    db.session.commit()

    booking_dict = booking.to_dict()
    booking_dict['payment_instructions'] = _payment_instructions()

    if booking.attraction_id:
        booking_dict['item'] = Attraction.query.get(booking.attraction_id).to_dict()
    elif booking.hotel_id:
        booking_dict['item'] = Hotel.query.get(booking.hotel_id).to_dict()
    elif booking.restaurant_id:
        booking_dict['item'] = Restaurant.query.get(booking.restaurant_id).to_dict()

    return jsonify(booking_dict), 201

@app.route('/api/bookings/<int:id>', methods=['DELETE'])
@jwt_required()
def cancel_booking(id):
    user_id = get_jwt_identity()
    booking = Booking.query.filter_by(id=id, user_id=int(user_id)).first()
    if not booking:
        return jsonify({'error': 'Booking not found'}), 404

    if booking.status in {'paid', 'confirmed'}:
        return jsonify({'error': 'Paid bookings cannot be cancelled'}), 400

    booking.status = 'cancelled'
    db.session.commit()
    return jsonify(booking.to_dict()), 200

@app.route('/api/uploads/public', methods=['POST'])
@jwt_required()
def upload_public_image():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if not user or user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403

    file = request.files.get('file')
    _abs, meta, err = _save_upload(file, 'public')
    if err:
        return jsonify({'error': err}), 400

    return jsonify({'url': f"/api/uploads/public/{meta['filename']}"}), 201

@app.route('/api/uploads/public/<path:filename>', methods=['GET'])
def get_public_upload(filename):
    uploads_root = Path(app.instance_path) / 'uploads' / 'public'
    return send_from_directory(uploads_root, filename)

@app.route('/api/bookings/<int:id>/payment-proof', methods=['POST'])
@jwt_required()
def upload_payment_proof(id):
    user_id = get_jwt_identity()
    booking = Booking.query.filter_by(id=id, user_id=int(user_id)).first()
    if not booking:
        return jsonify({'error': 'Booking not found'}), 404

    if booking.status in {'paid', 'confirmed', 'cancelled'}:
        return jsonify({'error': f'Cannot upload proof for booking in status {booking.status}'}), 400

    existing_pending = PaymentProof.query.filter_by(booking_id=booking.id, status='pending').first()
    if existing_pending:
        return jsonify({'error': 'A payment proof is already pending review for this booking'}), 400

    file = request.files.get('file')
    _abs, meta, err = _save_upload(file, 'payment_proofs')
    if err:
        return jsonify({'error': err}), 400

    proof = PaymentProof(
        booking_id=booking.id,
        uploaded_by_user_id=int(user_id),
        transaction_reference=(request.form.get('transaction_reference') or None),
        note=(request.form.get('note') or None),
        file_path=meta['file_path'],
        original_filename=meta['original_filename'],
        mime_type=meta['mime_type'],
        file_size=meta['file_size'],
        status='pending',
    )

    booking.status = 'payment_submitted'
    db.session.add(proof)
    db.session.commit()

    return jsonify({'booking': booking.to_dict(), 'payment_proof': proof.to_dict()}), 201

@app.route('/api/payment-proofs/<int:id>/file', methods=['GET'])
@jwt_required()
def get_payment_proof_file(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if not user:
        return jsonify({'error': 'User not found'}), 404

    proof = PaymentProof.query.get_or_404(id)
    booking = Booking.query.get(proof.booking_id)
    if not booking:
        return jsonify({'error': 'Booking not found'}), 404

    if booking.user_id != int(user_id) and user.role != 'admin':
        return jsonify({'error': 'Access denied'}), 403

    abs_path = Path(app.instance_path) / proof.file_path
    if not abs_path.exists():
        return jsonify({'error': 'File not found'}), 404

    response = send_file(
        abs_path,
        mimetype=proof.mime_type or 'application/octet-stream',
        as_attachment=False,
        download_name=proof.original_filename or f'payment-proof-{proof.id}',
    )
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response

@app.route('/api/admin/users', methods=['GET'])
@jwt_required()
def get_all_users():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    users = User.query.all()
    return jsonify([u.to_dict() for u in users]), 200

@app.route('/api/admin/users/<int:id>', methods=['PUT'])
@jwt_required()
def update_user_role(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    target_user = User.query.get_or_404(id)
    data = request.get_json()
    if 'role' in data:
        target_user.role = data['role']
    db.session.commit()
    return jsonify(target_user.to_dict()), 200

@app.route('/api/admin/users/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_user(id):
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    target_user = User.query.get_or_404(id)
    db.session.delete(target_user)
    db.session.commit()
    return jsonify({'message': 'User deleted'}), 200

@app.route('/api/admin/stats', methods=['GET'])
@jwt_required()
def get_admin_stats():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    
    stats = {
        'total_users': User.query.count(),
        'total_attractions': Attraction.query.count(),
        'total_hotels': Hotel.query.count(),
        'total_restaurants': Restaurant.query.count(),
        'total_reviews': Review.query.count(),
        'pending_reviews': Review.query.filter_by(status='pending').count(),
        'pending_payment_proofs': PaymentProof.query.filter_by(status='pending').count(),
    }
    return jsonify(stats), 200

@app.route('/api/admin/reviews', methods=['GET'])
@jwt_required()
def get_all_reviews():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403
    reviews = Review.query.all()
    return jsonify([r.to_dict() for r in reviews]), 200

@app.route('/api/admin/payment-proofs', methods=['GET'])
@jwt_required()
def admin_get_payment_proofs():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    if not user or user.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403

    status = request.args.get('status')
    query = PaymentProof.query
    if status:
        query = query.filter_by(status=status)

    proofs = query.order_by(PaymentProof.created_at.desc()).all()
    result = []

    for proof in proofs:
        proof_dict = proof.to_dict()
        proof_dict['file_url'] = f"/api/payment-proofs/{proof.id}/file"

        booking = Booking.query.get(proof.booking_id)
        if booking:
            booking_dict = booking.to_dict()
            if booking.attraction_id:
                attraction = Attraction.query.get(booking.attraction_id)
                if attraction:
                    booking_dict['item'] = attraction.to_dict()
            elif booking.hotel_id:
                hotel = Hotel.query.get(booking.hotel_id)
                if hotel:
                    booking_dict['item'] = hotel.to_dict()
            elif booking.restaurant_id:
                restaurant = Restaurant.query.get(booking.restaurant_id)
                if restaurant:
                    booking_dict['item'] = restaurant.to_dict()

            booking_user = User.query.get(booking.user_id)
            proof_dict['booking'] = booking_dict
            proof_dict['booking_user'] = booking_user.to_dict() if booking_user else None

        result.append(proof_dict)

    return jsonify(result), 200

@app.route('/api/admin/payment-proofs/<int:id>', methods=['PUT'])
@jwt_required()
def admin_update_payment_proof(id):
    admin_id = get_jwt_identity()
    admin = User.query.get(int(admin_id))
    if not admin or admin.role != 'admin':
        return jsonify({'error': 'Admin access required'}), 403

    proof = PaymentProof.query.get_or_404(id)
    if proof.status != 'pending':
        return jsonify({'error': f'Payment proof is already {proof.status}'}), 400
    data = request.get_json() or {}

    status = (data.get('status') or '').strip().lower()
    if status not in {'approved', 'rejected'}:
        return jsonify({'error': 'status must be approved or rejected'}), 400

    proof.status = status
    proof.admin_note = data.get('admin_note') or data.get('note') or proof.admin_note
    proof.reviewed_by_admin_id = int(admin_id)
    proof.reviewed_at = datetime.utcnow()

    booking = Booking.query.get(proof.booking_id)
    if booking:
        if status == 'approved':
            booking.status = 'paid'
        elif status == 'rejected':
            booking.status = 'rejected'

    db.session.commit()

    return jsonify({'payment_proof': proof.to_dict(), 'booking': booking.to_dict() if booking else None}), 200
 
@app.route('/api/map/places', methods=['GET'])
def get_map_places():
    coords_only = (request.args.get('coordsOnly') or request.args.get('onlyWithCoords') or '').strip().lower()
    should_filter = coords_only in {'1', 'true', 'yes', 'on'}

    if should_filter:
        attractions = Attraction.query.filter(Attraction.latitude.isnot(None), Attraction.longitude.isnot(None)).all()
        hotels = Hotel.query.filter(Hotel.latitude.isnot(None), Hotel.longitude.isnot(None)).all()
        restaurants = Restaurant.query.filter(Restaurant.latitude.isnot(None), Restaurant.longitude.isnot(None)).all()
    else:
        attractions = Attraction.query.all()
        hotels = Hotel.query.all()
        restaurants = Restaurant.query.all()
    
    places = [a.to_dict() for a in attractions] + [h.to_dict() for h in hotels] + [r.to_dict() for r in restaurants]
    return jsonify(places), 200

if __name__ == '__main__':
    def _env_flag(name, default=False):
        raw = os.environ.get(name)
        if raw is None:
            return default
        return raw.strip().lower() in {'1', 'true', 'yes', 'on'}

    port = int(os.environ.get('PORT', '8000'))
    debug = _env_flag('FLASK_DEBUG', default=os.environ.get('FLASK_ENV') != 'production')
    use_reloader = _env_flag('FLASK_USE_RELOADER', default=debug)
    app.run(host='0.0.0.0', port=port, debug=debug, use_reloader=use_reloader)
