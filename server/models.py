from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import re
from sqlalchemy import CheckConstraint, UniqueConstraint

db = SQLAlchemy()


def _parse_fcfa_price_range(raw):
    if raw is None:
        return None, None

    text = str(raw)
    chunks = re.findall(r'\d[\d,\s]*', text)
    if len(chunks) < 2:
        return None, None

    def _to_int(value):
        digits = re.sub(r'\D', '', value or '')
        if not digits:
            return None
        try:
            return int(digits)
        except ValueError:
            return None

    min_value = _to_int(chunks[0])
    max_value = _to_int(chunks[1])
    if min_value is None or max_value is None:
        return None, None

    return min_value, max_value

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(20), nullable=True)
    role = db.Column(db.String(20), default='user')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    reviews = db.relationship('Review', backref='user', lazy=True)
    favorites = db.relationship('Favorite', backref='user', lazy=True)
    trips = db.relationship('Trip', backref='user', lazy=True)
    bookings = db.relationship('Booking', backref='user', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'full_name': self.full_name,
            'email': self.email,
            'phone': self.phone,
            'role': self.role,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Attraction(db.Model):
    __tablename__ = 'attractions'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    city = db.Column(db.String(100), nullable=False)
    entry_fee = db.Column(db.Float, default=0)
    best_time = db.Column(db.String(100), nullable=True)
    image_url = db.Column(db.String(500), nullable=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    reviews = db.relationship('Review', backref='attraction', lazy=True, foreign_keys='Review.attraction_id')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'city': self.city,
            'entry_fee': self.entry_fee,
            'best_time': self.best_time,
            'image_url': self.image_url,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'type': 'attraction'
        }

class Hotel(db.Model):
    __tablename__ = 'hotels'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    city = db.Column(db.String(100), nullable=False)
    price_per_night = db.Column(db.Float, nullable=False)
    contact = db.Column(db.String(100), nullable=True)
    rating = db.Column(db.Float, default=0)
    image_url = db.Column(db.String(500), nullable=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'city': self.city,
            'price_per_night': self.price_per_night,
            'contact': self.contact,
            'rating': self.rating,
            'image_url': self.image_url,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'type': 'hotel'
        }

class Restaurant(db.Model):
    __tablename__ = 'restaurants'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    city = db.Column(db.String(100), nullable=False)
    cuisine_type = db.Column(db.String(100), nullable=True)
    price_range = db.Column(db.String(20), nullable=True)
    contact = db.Column(db.String(100), nullable=True)
    menu_highlights = db.Column(db.Text, nullable=True)
    image_url = db.Column(db.String(500), nullable=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        price_min_fcfa, price_max_fcfa = _parse_fcfa_price_range(self.price_range)
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'city': self.city,
            'cuisine_type': self.cuisine_type,
            'price_range': self.price_range,
            'price_range_min_fcfa': price_min_fcfa,
            'price_range_max_fcfa': price_max_fcfa,
            'contact': self.contact,
            'menu_highlights': self.menu_highlights,
            'image_url': self.image_url,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'type': 'restaurant'
        }

class Review(db.Model):
    __tablename__ = 'reviews'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    attraction_id = db.Column(db.Integer, db.ForeignKey('attractions.id'), nullable=True)
    hotel_id = db.Column(db.Integer, db.ForeignKey('hotels.id'), nullable=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey('restaurants.id'), nullable=True)
    rating = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(20), default='pending')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'user_name': self.user.full_name if self.user else None,
            'attraction_id': self.attraction_id,
            'hotel_id': self.hotel_id,
            'restaurant_id': self.restaurant_id,
            'rating': self.rating,
            'comment': self.comment,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Favorite(db.Model):
    __tablename__ = 'favorites'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    attraction_id = db.Column(db.Integer, db.ForeignKey('attractions.id'), nullable=True)
    hotel_id = db.Column(db.Integer, db.ForeignKey('hotels.id'), nullable=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey('restaurants.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'attraction_id': self.attraction_id,
            'hotel_id': self.hotel_id,
            'restaurant_id': self.restaurant_id,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Trip(db.Model):
    __tablename__ = 'trips'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    name = db.Column(db.String(200), nullable=False)
    start_date = db.Column(db.Date, nullable=True)
    end_date = db.Column(db.Date, nullable=True)
    budget = db.Column(db.Float, nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    items = db.relationship('TripItem', backref='trip', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'name': self.name,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'budget': self.budget,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'items': [item.to_dict() for item in self.items]
        }

class TripItem(db.Model):
    __tablename__ = 'trip_items'
    
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey('trips.id'), nullable=False)
    attraction_id = db.Column(db.Integer, db.ForeignKey('attractions.id'), nullable=True)
    hotel_id = db.Column(db.Integer, db.ForeignKey('hotels.id'), nullable=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey('restaurants.id'), nullable=True)
    day_number = db.Column(db.Integer, nullable=True)
    notes = db.Column(db.Text, nullable=True)

    def to_dict(self):
        return {
            'id': self.id,
            'trip_id': self.trip_id,
            'attraction_id': self.attraction_id,
            'hotel_id': self.hotel_id,
            'restaurant_id': self.restaurant_id,
            'day_number': self.day_number,
            'notes': self.notes
        }


class Booking(db.Model):
    __tablename__ = 'bookings'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    attraction_id = db.Column(db.Integer, db.ForeignKey('attractions.id'), nullable=True)
    hotel_id = db.Column(db.Integer, db.ForeignKey('hotels.id'), nullable=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey('restaurants.id'), nullable=True)

    reference = db.Column(db.String(32), nullable=False, unique=True)
    status = db.Column(db.String(30), nullable=False, default='pending_payment')

    amount = db.Column(db.Float, nullable=False, default=0)
    currency = db.Column(db.String(10), nullable=False, default='XAF')

    guests = db.Column(db.Integer, nullable=False, default=1)
    start_date = db.Column(db.Date, nullable=True)
    end_date = db.Column(db.Date, nullable=True)
    visit_date = db.Column(db.Date, nullable=True)
    notes = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    payment_proofs = db.relationship(
        'PaymentProof', backref='booking', lazy=True, cascade='all, delete-orphan'
    )

    __table_args__ = (
        CheckConstraint(
            '((attraction_id IS NOT NULL AND hotel_id IS NULL AND restaurant_id IS NULL) OR '
            '(attraction_id IS NULL AND hotel_id IS NOT NULL AND restaurant_id IS NULL) OR '
            '(attraction_id IS NULL AND hotel_id IS NULL AND restaurant_id IS NOT NULL))',
            name='ck_booking_exactly_one_target',
        ),
    )

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'attraction_id': self.attraction_id,
            'hotel_id': self.hotel_id,
            'restaurant_id': self.restaurant_id,
            'reference': self.reference,
            'status': self.status,
            'amount': self.amount,
            'currency': self.currency,
            'guests': self.guests,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'visit_date': self.visit_date.isoformat() if self.visit_date else None,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class PaymentProof(db.Model):
    __tablename__ = 'payment_proofs'

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id'), nullable=False)

    uploaded_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    uploaded_by_user = db.relationship('User', foreign_keys=[uploaded_by_user_id], lazy=True)

    transaction_reference = db.Column(db.String(120), nullable=True)
    note = db.Column(db.String(500), nullable=True)

    file_path = db.Column(db.String(500), nullable=False)
    original_filename = db.Column(db.String(255), nullable=True)
    mime_type = db.Column(db.String(120), nullable=True)
    file_size = db.Column(db.Integer, nullable=True)

    status = db.Column(db.String(20), nullable=False, default='pending')
    admin_note = db.Column(db.String(500), nullable=True)
    reviewed_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    reviewed_by_admin = db.relationship('User', foreign_keys=[reviewed_by_admin_id], lazy=True)
    reviewed_at = db.Column(db.DateTime, nullable=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'booking_id': self.booking_id,
            'uploaded_by_user_id': self.uploaded_by_user_id,
            'transaction_reference': self.transaction_reference,
            'note': self.note,
            'status': self.status,
            'admin_note': self.admin_note,
            'reviewed_by_admin_id': self.reviewed_by_admin_id,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


# -----------------------------
# V1 Core Travel Guide Models
# -----------------------------

class Category(db.Model):
    __tablename__ = 'categories'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, unique=True)
    icon_key = db.Column(db.String(120), nullable=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    destinations = db.relationship('Destination', backref='category', lazy=True)

    def to_dict(self):
        return {
            'categoryId': self.id,
            'name': self.name,
            'iconKey': self.icon_key,
            'sortOrder': self.sort_order,
            'isActive': self.is_active,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'updatedAt': self.updated_at.isoformat() if self.updated_at else None,
        }


class Destination(db.Model):
    __tablename__ = 'destinations'

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(220), nullable=False, unique=True)
    status = db.Column(db.String(20), nullable=False, default='DRAFT')

    name = db.Column(db.String(200), nullable=False)
    short_summary = db.Column(db.String(280), nullable=False)
    full_description = db.Column(db.Text, nullable=False)

    category_id = db.Column(db.Integer, db.ForeignKey('categories.id'), nullable=False)

    address_line1 = db.Column(db.String(200), nullable=True)
    address_line2 = db.Column(db.String(200), nullable=True)
    city = db.Column(db.String(120), nullable=True)
    region = db.Column(db.String(120), nullable=True)
    country = db.Column(db.String(120), nullable=True)
    postal_code = db.Column(db.String(30), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    timezone = db.Column(db.String(60), nullable=True)

    phone = db.Column(db.String(40), nullable=True)
    website_url = db.Column(db.String(500), nullable=True)

    average_rating = db.Column(db.Float, nullable=False, default=0.0)
    review_count = db.Column(db.Integer, nullable=False, default=0)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    created_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    updated_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)

    media_items = db.relationship('DestinationMedia', backref='destination', lazy=True, cascade='all, delete-orphan')
    opening_hour_slots = db.relationship('OpeningHourSlot', backref='destination', lazy=True, cascade='all, delete-orphan')
    opening_hour_exceptions = db.relationship('OpeningHourException', backref='destination', lazy=True, cascade='all, delete-orphan')
    reviews = db.relationship('DestinationReview', backref='destination', lazy=True, cascade='all, delete-orphan')

    def to_card_dict(self, distance_meters=None):
        cover = next((m for m in sorted(self.media_items, key=lambda x: (x.is_cover is False, x.sort_order, x.id)) if m.is_cover), None)
        return {
            'destinationId': self.id,
            'slug': self.slug,
            'name': self.name,
            'shortSummary': self.short_summary,
            'category': {
                'categoryId': self.category.id if self.category else None,
                'name': self.category.name if self.category else None,
                'iconKey': self.category.icon_key if self.category else None,
            },
            'coverImageUrl': cover.url if cover else None,
            'city': self.city,
            'region': self.region,
            'country': self.country,
            'averageRating': self.average_rating,
            'reviewCount': self.review_count,
            'distanceMeters': distance_meters,
        }

    def to_details_dict(self, is_favorited=None, my_review_status=None):
        cover = next((m for m in sorted(self.media_items, key=lambda x: (x.is_cover is False, x.sort_order, x.id)) if m.is_cover), None)
        gallery = [m.to_dict() for m in sorted(self.media_items, key=lambda x: (x.sort_order, x.id))]
        return {
            'destinationId': self.id,
            'slug': self.slug,
            'name': self.name,
            'shortSummary': self.short_summary,
            'fullDescription': self.full_description,
            'category': {
                'categoryId': self.category.id if self.category else None,
                'name': self.category.name if self.category else None,
                'iconKey': self.category.icon_key if self.category else None,
                'sortOrder': self.category.sort_order if self.category else None,
            },
            'addressLine1': self.address_line1,
            'addressLine2': self.address_line2,
            'city': self.city,
            'region': self.region,
            'country': self.country,
            'postalCode': self.postal_code,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'timezone': self.timezone,
            'phone': self.phone,
            'websiteUrl': self.website_url,
            'coverImageUrl': cover.url if cover else None,
            'gallery': gallery,
            'averageRating': self.average_rating,
            'reviewCount': self.review_count,
            **({} if is_favorited is None else {'isFavorited': is_favorited}),
            **({} if my_review_status is None else {'myReviewStatus': my_review_status}),
        }


class DestinationMedia(db.Model):
    __tablename__ = 'destination_media'

    id = db.Column(db.Integer, primary_key=True)
    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=False)
    url = db.Column(db.String(800), nullable=False)
    caption = db.Column(db.String(280), nullable=True)
    alt_text = db.Column(db.String(280), nullable=True)
    is_cover = db.Column(db.Boolean, nullable=False, default=False)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    uploaded_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)

    def to_dict(self):
        return {
            'mediaId': self.id,
            'url': self.url,
            'caption': self.caption,
            'altText': self.alt_text,
            'sortOrder': self.sort_order,
            'isCover': self.is_cover,
        }


class OpeningHourSlot(db.Model):
    __tablename__ = 'opening_hour_slots'

    id = db.Column(db.Integer, primary_key=True)
    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=False)
    day_of_week = db.Column(db.Integer, nullable=False)  # 1=Mon ... 7=Sun
    open_time_local = db.Column(db.Time, nullable=True)
    close_time_local = db.Column(db.Time, nullable=True)
    is_closed = db.Column(db.Boolean, nullable=False, default=False)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    note = db.Column(db.String(280), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class OpeningHourException(db.Model):
    __tablename__ = 'opening_hour_exceptions'

    id = db.Column(db.Integer, primary_key=True)
    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=False)
    local_date = db.Column(db.Date, nullable=False)
    is_closed = db.Column(db.Boolean, nullable=False, default=False)
    open_time_local = db.Column(db.Time, nullable=True)
    close_time_local = db.Column(db.Time, nullable=True)
    note = db.Column(db.String(280), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('destination_id', 'local_date', name='uq_opening_hour_exception_destination_date'),
    )


class DestinationReview(db.Model):
    __tablename__ = 'destination_reviews'

    id = db.Column(db.Integer, primary_key=True)
    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    user = db.relationship('User', foreign_keys=[user_id], lazy=True)

    rating = db.Column(db.Integer, nullable=False)
    title = db.Column(db.String(120), nullable=True)
    text = db.Column(db.Text, nullable=False)

    status = db.Column(db.String(30), nullable=False, default='VISIBLE')
    moderation_reason_code = db.Column(db.String(60), nullable=True)
    moderation_note = db.Column(db.String(500), nullable=True)
    moderated_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    moderated_by_admin = db.relationship('User', foreign_keys=[moderated_by_admin_id], lazy=True)
    moderated_at = db.Column(db.DateTime, nullable=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('destination_id', 'user_id', name='uq_destination_review_destination_user'),
    )

    def to_public_dict(self):
        return {
            'reviewId': self.id,
            'rating': self.rating,
            'title': self.title,
            'text': self.text,
            'authorDisplayName': self.user.full_name if self.user else None,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'updatedAt': self.updated_at.isoformat() if self.updated_at else None,
        }

    def to_my_dict(self):
        return {
            **self.to_public_dict(),
            'status': self.status,
            'moderationReasonCode': self.moderation_reason_code,
            'moderationNote': self.moderation_note,
        }


class DestinationFavorite(db.Model):
    __tablename__ = 'destination_favorites'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('user_id', 'destination_id', name='uq_destination_favorite_user_destination'),
    )


class Report(db.Model):
    __tablename__ = 'reports'

    id = db.Column(db.Integer, primary_key=True)
    reporter_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=True)
    review_id = db.Column(db.Integer, db.ForeignKey('destination_reviews.id'), nullable=True)

    reason_code = db.Column(db.String(60), nullable=False)
    comment = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(20), nullable=False, default='NEW')

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    resolved_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    resolved_at = db.Column(db.DateTime, nullable=True)
    resolution_note = db.Column(db.Text, nullable=True)

    __table_args__ = (
        CheckConstraint(
            '((destination_id IS NOT NULL AND review_id IS NULL) OR (destination_id IS NULL AND review_id IS NOT NULL))',
            name='ck_report_exactly_one_target',
        ),
    )


class FeaturedDestination(db.Model):
    __tablename__ = 'featured_destinations'

    id = db.Column(db.Integer, primary_key=True)
    destination_id = db.Column(db.Integer, db.ForeignKey('destinations.id'), nullable=False)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    start_at = db.Column(db.DateTime, nullable=True)
    end_at = db.Column(db.DateTime, nullable=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)


class AdminAuditLog(db.Model):
    __tablename__ = 'admin_audit_logs'

    id = db.Column(db.Integer, primary_key=True)
    actor_admin_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    action_type = db.Column(db.String(60), nullable=False)
    entity_type = db.Column(db.String(40), nullable=False)
    entity_id = db.Column(db.String(80), nullable=False)
    occurred_at = db.Column(db.DateTime, default=datetime.utcnow)
    summary = db.Column(db.Text, nullable=False)
    metadata_json = db.Column('metadata', db.JSON, nullable=True)


class TokenBlocklist(db.Model):
    __tablename__ = 'token_blocklist'

    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(80), nullable=False, unique=True)
    token_type = db.Column(db.String(10), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
