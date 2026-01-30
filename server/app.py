import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from datetime import timedelta
import bcrypt
from models import db, User, Attraction, Hotel, Restaurant, Review, Favorite, Trip, TripItem

app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
jwt_secret = os.environ.get('SESSION_SECRET')
if not jwt_secret:
    raise ValueError("SESSION_SECRET environment variable is required")
app.config['JWT_SECRET_KEY'] = jwt_secret
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=7)

CORS(app, supports_credentials=True)
jwt = JWTManager(app)
db.init_app(app)

with app.app_context():
    db.create_all()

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
    
    data = request.get_json()
    attraction = Attraction(
        name=data['name'],
        description=data.get('description'),
        city=data['city'],
        entry_fee=data.get('entry_fee', 0),
        best_time=data.get('best_time'),
        image_url=data.get('image_url'),
        latitude=data.get('latitude'),
        longitude=data.get('longitude')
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
    data = request.get_json()
    
    for key in ['name', 'description', 'city', 'entry_fee', 'best_time', 'image_url', 'latitude', 'longitude']:
        if key in data:
            setattr(attraction, key, data[key])
    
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
    
    data = request.get_json()
    hotel = Hotel(
        name=data['name'],
        description=data.get('description'),
        city=data['city'],
        price_per_night=data['price_per_night'],
        contact=data.get('contact'),
        rating=data.get('rating', 0),
        image_url=data.get('image_url'),
        latitude=data.get('latitude'),
        longitude=data.get('longitude')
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
    data = request.get_json()
    
    for key in ['name', 'description', 'city', 'price_per_night', 'contact', 'rating', 'image_url', 'latitude', 'longitude']:
        if key in data:
            setattr(hotel, key, data[key])
    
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
    
    data = request.get_json()
    restaurant = Restaurant(
        name=data['name'],
        description=data.get('description'),
        city=data['city'],
        cuisine_type=data.get('cuisine_type'),
        price_range=data.get('price_range'),
        contact=data.get('contact'),
        menu_highlights=data.get('menu_highlights'),
        image_url=data.get('image_url'),
        latitude=data.get('latitude'),
        longitude=data.get('longitude')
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
    data = request.get_json()
    
    for key in ['name', 'description', 'city', 'cuisine_type', 'price_range', 'contact', 'menu_highlights', 'image_url', 'latitude', 'longitude']:
        if key in data:
            setattr(restaurant, key, data[key])
    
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
    db.session.delete(restaurant)
    db.session.commit()
    return jsonify({'message': 'Restaurant deleted'}), 200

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
        'pending_reviews': Review.query.filter_by(status='pending').count()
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

@app.route('/api/map/places', methods=['GET'])
def get_map_places():
    attractions = Attraction.query.filter(Attraction.latitude.isnot(None), Attraction.longitude.isnot(None)).all()
    hotels = Hotel.query.filter(Hotel.latitude.isnot(None), Hotel.longitude.isnot(None)).all()
    restaurants = Restaurant.query.filter(Restaurant.latitude.isnot(None), Restaurant.longitude.isnot(None)).all()
    
    places = [a.to_dict() for a in attractions] + [h.to_dict() for h in hotels] + [r.to_dict() for r in restaurants]
    return jsonify(places), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8000, debug=True)
