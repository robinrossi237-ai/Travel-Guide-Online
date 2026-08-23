import math
import re
from datetime import datetime

from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from sqlalchemy import func, or_

from models import (
    db,
    AdminAuditLog,
    Category,
    Destination,
    DestinationFavorite,
    DestinationMedia,
    DestinationReview,
    FeaturedDestination,
    OpeningHourException,
    OpeningHourSlot,
    Report,
    TokenBlocklist,
    User,
)

v1 = Blueprint('v1', __name__, url_prefix='/v1')


def _now_utc():
    return datetime.utcnow()


def _error(status_code, code, message, details=None):
    payload = {'error': {'code': code, 'message': message}}
    if details:
        payload['error']['details'] = details
    return jsonify(payload), status_code


def _require_json():
    data = request.get_json(silent=True)
    if data is None:
        return None, _error(400, 'VALIDATION_ERROR', 'JSON body is required')
    return data, None


def _require_auth_user():
    user_id = get_jwt_identity()
    if not user_id:
        return None, _error(401, 'UNAUTHORIZED', 'Authentication required')
    user = User.query.get(int(user_id))
    if not user:
        return None, _error(401, 'UNAUTHORIZED', 'Invalid session')
    return user, None


def _require_admin():
    user, err = _require_auth_user()
    if err:
        return None, err
    if user.role != 'admin':
        return None, _error(403, 'FORBIDDEN', 'Admin access required')
    return user, None


def _parse_int(value, field_name, min_value=None, max_value=None):
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None, [{'field': field_name, 'issue': 'must be an integer'}]
    if min_value is not None and parsed < min_value:
        return None, [{'field': field_name, 'issue': f'must be >= {min_value}'}]
    if max_value is not None and parsed > max_value:
        return None, [{'field': field_name, 'issue': f'must be <= {max_value}'}]
    return parsed, None


def _parse_float(value, field_name, min_value=None, max_value=None):
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None, [{'field': field_name, 'issue': 'must be a number'}]
    if min_value is not None and parsed < min_value:
        return None, [{'field': field_name, 'issue': f'must be >= {min_value}'}]
    if max_value is not None and parsed > max_value:
        return None, [{'field': field_name, 'issue': f'must be <= {max_value}'}]
    return parsed, None


def _slugify(text):
    value = (text or '').strip().lower()
    value = re.sub(r'[^a-z0-9]+', '-', value)
    value = re.sub(r'-{2,}', '-', value).strip('-')
    return value or 'destination'


def _unique_slug(base_slug):
    slug = base_slug
    counter = 2
    while Destination.query.filter_by(slug=slug).first() is not None:
        slug = f'{base_slug}-{counter}'
        counter += 1
    return slug


def _haversine_meters(lat1, lng1, lat2, lng2):
    r = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return r * c


def _recompute_destination_rating(destination_id):
    count, avg = (
        db.session.query(func.count(DestinationReview.id), func.avg(DestinationReview.rating))
        .filter(
            DestinationReview.destination_id == destination_id,
            DestinationReview.status == 'VISIBLE',
        )
        .first()
    )
    destination = Destination.query.get(destination_id)
    if not destination:
        return
    destination.review_count = int(count or 0)
    destination.average_rating = float(avg or 0.0)
    db.session.commit()


def _log_admin_action(actor_admin_id, action_type, entity_type, entity_id, summary, metadata=None):
    entry = AdminAuditLog(
        actor_admin_id=actor_admin_id,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=str(entity_id),
        summary=summary,
        metadata_json=metadata,
    )
    db.session.add(entry)
    db.session.commit()


def _opening_hours_dto(destination):
    slots = (
        OpeningHourSlot.query.filter_by(destination_id=destination.id)
        .order_by(
        OpeningHourSlot.day_of_week.asc(),
        OpeningHourSlot.sort_order.asc(),
        OpeningHourSlot.id.asc(),
    )
        .all()
    )
    exceptions = (
        OpeningHourException.query.filter_by(destination_id=destination.id)
        .order_by(
        OpeningHourException.local_date.asc(),
        OpeningHourException.id.asc(),
    )
        .all()
    )

    weekly = []
    for day in range(1, 8):
        day_slots = [s for s in slots if s.day_of_week == day]
        if not day_slots:
            weekly.append(
                {
                    'dayOfWeek': day,
                    'intervals': [],
                    'isClosed': False,
                    'note': None,
                }
            )
            continue

        is_closed = any(s.is_closed for s in day_slots)
        intervals = []
        note = None
        for s in day_slots:
            if s.note and not note:
                note = s.note
            if s.is_closed:
                continue
            if s.open_time_local and s.close_time_local:
                intervals.append(
                    {
                        'openTimeLocal': s.open_time_local.strftime('%H:%M'),
                        'closeTimeLocal': s.close_time_local.strftime('%H:%M'),
                    }
                )
        weekly.append(
            {
                'dayOfWeek': day,
                'intervals': intervals,
                'isClosed': is_closed and not intervals,
                'note': note,
            }
        )

    ex_dtos = []
    for ex in exceptions:
        ex_dtos.append(
            {
                'localDate': ex.local_date.isoformat(),
                'isClosed': ex.is_closed,
                'openTimeLocal': ex.open_time_local.strftime('%H:%M') if ex.open_time_local else None,
                'closeTimeLocal': ex.close_time_local.strftime('%H:%M') if ex.close_time_local else None,
                'note': ex.note,
            }
        )

    if not any(w['intervals'] or w['isClosed'] for w in weekly) and not ex_dtos:
        return None

    return {
        'timezone': destination.timezone,
        'weekly': weekly,
        'exceptions': ex_dtos,
    }


# -----------------------------
# Auth (v1)
# -----------------------------


@v1.route('/auth/signup', methods=['POST'])
def v1_signup():
    data, err = _require_json()
    if err:
        return err

    display_name = (data.get('displayName') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    details = []
    if not display_name:
        details.append({'field': 'displayName', 'issue': 'required'})
    if not email:
        details.append({'field': 'email', 'issue': 'required'})
    if not password:
        details.append({'field': 'password', 'issue': 'required'})
    if password and len(password) < 6:
        details.append({'field': 'password', 'issue': 'must be at least 6 characters'})
    if details:
        return _error(400, 'VALIDATION_ERROR', 'Invalid signup payload', details)

    if User.query.filter_by(email=email).first():
        return _error(409, 'EMAIL_ALREADY_REGISTERED', 'Email already registered')

    import bcrypt

    password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    user = User(full_name=display_name, email=email, password_hash=password_hash, phone=None, role='user')
    db.session.add(user)
    db.session.commit()

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))

    return (
        jsonify(
            {
                'accessToken': access_token,
                'refreshToken': refresh_token,
                'account': {
                    'accountId': user.id,
                    'role': 'USER',
                    'displayName': user.full_name,
                    'email': user.email,
                    'isActive': True,
                    'createdAt': user.created_at.isoformat() if user.created_at else None,
                    'lastLoginAt': None,
                },
            }
        ),
        201,
    )


@v1.route('/auth/login', methods=['POST'])
def v1_login():
    data, err = _require_json()
    if err:
        return err

    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    if not email or not password:
        return _error(400, 'VALIDATION_ERROR', 'Email and password are required')

    user = User.query.filter_by(email=email).first()
    if not user:
        return _error(401, 'UNAUTHORIZED', 'Invalid email or password')

    import bcrypt

    if not bcrypt.checkpw(password.encode('utf-8'), user.password_hash.encode('utf-8')):
        return _error(401, 'UNAUTHORIZED', 'Invalid email or password')

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))

    role = 'ADMIN' if user.role == 'admin' else 'USER'

    return jsonify(
        {
            'accessToken': access_token,
            'refreshToken': refresh_token,
            'account': {
                'accountId': user.id,
                'role': role,
                'displayName': user.full_name,
                'email': user.email,
                'isActive': True,
                'createdAt': user.created_at.isoformat() if user.created_at else None,
                'lastLoginAt': None,
            },
        }
    )


@v1.route('/auth/refresh', methods=['POST'])
@jwt_required(refresh=True)
def v1_refresh():
    user_id = get_jwt_identity()
    if not user_id:
        return _error(401, 'UNAUTHORIZED', 'Invalid session')
    user = User.query.get(int(user_id))
    if not user:
        return _error(401, 'UNAUTHORIZED', 'Invalid session')
    access_token = create_access_token(identity=str(user.id))
    return jsonify({'accessToken': access_token})


@v1.route('/auth/logout', methods=['POST'])
@jwt_required(refresh=True)
def v1_logout():
    jwt_payload = get_jwt()
    jti = jwt_payload.get('jti')
    if not jti:
        return _error(400, 'VALIDATION_ERROR', 'Invalid token payload')
    db.session.add(TokenBlocklist(jti=jti, token_type='refresh'))
    db.session.commit()
    return jsonify({'message': 'Logged out'})


@v1.route('/me', methods=['GET'])
@jwt_required()
def v1_me():
    user, err = _require_auth_user()
    if err:
        return err
    role = 'ADMIN' if user.role == 'admin' else 'USER'
    return jsonify(
        {
            'accountId': user.id,
            'role': role,
            'displayName': user.full_name,
            'email': user.email,
            'isActive': True,
            'createdAt': user.created_at.isoformat() if user.created_at else None,
            'lastLoginAt': None,
        }
    )


# -----------------------------
# Public discovery (v1)
# -----------------------------


@v1.route('/home', methods=['GET'])
def v1_home():
    categories = Category.query.filter_by(is_active=True).order_by(Category.sort_order.asc(), Category.id.asc()).all()

    now = _now_utc()
    featured_q = (
        FeaturedDestination.query.filter_by(is_active=True)
        .filter(or_(FeaturedDestination.start_at.is_(None), FeaturedDestination.start_at <= now))
        .filter(or_(FeaturedDestination.end_at.is_(None), FeaturedDestination.end_at >= now))
        .order_by(FeaturedDestination.sort_order.asc(), FeaturedDestination.id.asc())
        .all()
    )
    featured_items = []
    for feat in featured_q:
        dest = Destination.query.get(feat.destination_id)
        if not dest or dest.status != 'PUBLISHED':
            continue
        featured_items.append(dest.to_card_dict())

    return jsonify(
        {
            'categories': [
                {
                    'categoryId': c.id,
                    'name': c.name,
                    'iconKey': c.icon_key,
                    'sortOrder': c.sort_order,
                }
                for c in categories
            ],
            'featuredDestinations': featured_items,
        }
    )


@v1.route('/categories', methods=['GET'])
def v1_categories():
    categories = Category.query.filter_by(is_active=True).order_by(Category.sort_order.asc(), Category.id.asc()).all()
    return jsonify(
        {
            'items': [
                {
                    'categoryId': c.id,
                    'name': c.name,
                    'iconKey': c.icon_key,
                    'sortOrder': c.sort_order,
                }
                for c in categories
            ],
            'nextCursor': None,
            'limit': len(categories),
        }
    )


@v1.route('/destinations', methods=['GET'])
def v1_destinations():
    q = (request.args.get('q') or '').strip()
    category_id = request.args.get('categoryId')
    min_rating = request.args.get('minRating')
    sort = (request.args.get('sort') or '').strip() or ('relevance' if q else 'newest')
    cursor = request.args.get('cursor')
    limit_raw = request.args.get('limit')

    limit, limit_err = _parse_int(limit_raw or 20, 'limit', min_value=1, max_value=50)
    if limit_err:
        return _error(400, 'VALIDATION_ERROR', 'Invalid pagination parameters', limit_err)

    user_lat_raw = request.args.get('userLat')
    user_lng_raw = request.args.get('userLng')
    user_lat = None
    user_lng = None
    if user_lat_raw is not None or user_lng_raw is not None:
        user_lat, lat_err = _parse_float(user_lat_raw, 'userLat', min_value=-90, max_value=90)
        user_lng, lng_err = _parse_float(user_lng_raw, 'userLng', min_value=-180, max_value=180)
        errors = (lat_err or []) + (lng_err or [])
        if errors:
            return _error(400, 'VALIDATION_ERROR', 'Invalid location parameters', errors)

    base_q = Destination.query.filter_by(status='PUBLISHED')

    if category_id:
        parsed, errs = _parse_int(category_id, 'categoryId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid categoryId', errs)
        base_q = base_q.filter(Destination.category_id == parsed)

    if q:
        like = f'%{q}%'
        base_q = base_q.filter(or_(Destination.name.ilike(like), Destination.short_summary.ilike(like)))

    if min_rating:
        parsed, errs = _parse_float(min_rating, 'minRating', min_value=1, max_value=5)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid minRating', errs)
        base_q = base_q.filter(Destination.average_rating >= parsed)

    if sort == 'rating_desc':
        base_q = base_q.order_by(Destination.average_rating.desc(), Destination.review_count.desc(), Destination.id.desc())
    elif sort == 'newest':
        base_q = base_q.order_by(Destination.updated_at.desc(), Destination.id.desc())
    elif sort == 'relevance':
        base_q = base_q.order_by(Destination.updated_at.desc(), Destination.id.desc())
    elif sort == 'distance_asc':
        if user_lat is None or user_lng is None:
            return _error(400, 'VALIDATION_ERROR', 'distance_asc sort requires userLat and userLng')
        candidates = base_q.limit(500).all()
        cards = []
        for d in candidates:
            dist = _haversine_meters(user_lat, user_lng, d.latitude, d.longitude)
            cards.append((dist, d))
        cards.sort(key=lambda x: (x[0], -x[1].average_rating, -x[1].review_count, -x[1].id))
        items = [d.to_card_dict(distance_meters=round(dist)) for dist, d in cards[:limit]]
        return jsonify({'items': items, 'nextCursor': None, 'limit': limit})
    else:
        return _error(400, 'VALIDATION_ERROR', 'Invalid sort option', [{'field': 'sort', 'issue': 'unsupported'}])

    if cursor:
        parsed, errs = _parse_int(cursor, 'cursor', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid cursor', errs)
        base_q = base_q.filter(Destination.id < parsed)

    destinations = base_q.limit(limit + 1).all()
    has_more = len(destinations) > limit
    destinations = destinations[:limit]

    items = []
    for d in destinations:
        distance_meters = None
        if user_lat is not None and user_lng is not None:
            distance_meters = round(_haversine_meters(user_lat, user_lng, d.latitude, d.longitude))
        items.append(d.to_card_dict(distance_meters=distance_meters))

    next_cursor = str(destinations[-1].id) if has_more and destinations else None
    return jsonify({'items': items, 'nextCursor': next_cursor, 'limit': limit})


@v1.route('/destinations/<int:destination_id>', methods=['GET'])
@jwt_required(optional=True)
def v1_destination_details(destination_id):
    destination = Destination.query.filter_by(id=destination_id, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    user_id = get_jwt_identity()
    is_favorited = None
    my_review_status = None
    if user_id:
        fav = DestinationFavorite.query.filter_by(user_id=int(user_id), destination_id=destination.id).first()
        is_favorited = fav is not None
        my_review = DestinationReview.query.filter_by(user_id=int(user_id), destination_id=destination.id).first()
        my_review_status = my_review.status if my_review else None

    dto = destination.to_details_dict(is_favorited=is_favorited, my_review_status=my_review_status)
    dto['openingHours'] = _opening_hours_dto(destination)
    return jsonify(dto)


@v1.route('/destinations/by-slug/<string:slug>', methods=['GET'])
@jwt_required(optional=True)
def v1_destination_details_by_slug(slug):
    destination = Destination.query.filter_by(slug=slug, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    user_id = get_jwt_identity()
    is_favorited = None
    my_review_status = None
    if user_id:
        fav = DestinationFavorite.query.filter_by(user_id=int(user_id), destination_id=destination.id).first()
        is_favorited = fav is not None
        my_review = DestinationReview.query.filter_by(user_id=int(user_id), destination_id=destination.id).first()
        my_review_status = my_review.status if my_review else None

    dto = destination.to_details_dict(is_favorited=is_favorited, my_review_status=my_review_status)
    dto['openingHours'] = _opening_hours_dto(destination)
    return jsonify(dto)


@v1.route('/map/destinations', methods=['GET'])
def v1_map_destinations():
    bbox = request.args.get('bbox')
    if not bbox:
        return _error(400, 'VALIDATION_ERROR', 'bbox is required')

    parts = bbox.split(',')
    if len(parts) != 4:
        return _error(400, 'VALIDATION_ERROR', 'bbox must be minLat,minLng,maxLat,maxLng')

    min_lat, err1 = _parse_float(parts[0], 'bbox.minLat', min_value=-90, max_value=90)
    min_lng, err2 = _parse_float(parts[1], 'bbox.minLng', min_value=-180, max_value=180)
    max_lat, err3 = _parse_float(parts[2], 'bbox.maxLat', min_value=-90, max_value=90)
    max_lng, err4 = _parse_float(parts[3], 'bbox.maxLng', min_value=-180, max_value=180)
    errs = (err1 or []) + (err2 or []) + (err3 or []) + (err4 or [])
    if errs:
        return _error(400, 'VALIDATION_ERROR', 'Invalid bbox', errs)

    limit_raw = request.args.get('limit')
    limit, limit_err = _parse_int(limit_raw or 200, 'limit', min_value=1, max_value=500)
    if limit_err:
        return _error(400, 'VALIDATION_ERROR', 'Invalid limit', limit_err)

    q = (
        Destination.query.filter_by(status='PUBLISHED')
        .filter(Destination.latitude >= min_lat, Destination.latitude <= max_lat)
        .filter(Destination.longitude >= min_lng, Destination.longitude <= max_lng)
        .order_by(Destination.id.desc())
        .limit(limit)
        .all()
    )

    items = []
    for d in q:
        cover = next((m for m in d.media_items if m.is_cover), None)
        items.append(
            {
                'destinationId': d.id,
                'slug': d.slug,
                'name': d.name,
                'latitude': d.latitude,
                'longitude': d.longitude,
                'categoryId': d.category_id,
                'coverImageUrl': cover.url if cover else None,
                'averageRating': d.average_rating,
                'reviewCount': d.review_count,
            }
        )

    return jsonify({'items': items, 'nextCursor': None, 'limit': limit})


@v1.route('/destinations/<int:destination_id>/reviews', methods=['GET'])
def v1_destination_reviews(destination_id):
    destination = Destination.query.filter_by(id=destination_id, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    sort = (request.args.get('sort') or '').strip() or 'newest'
    cursor = request.args.get('cursor')
    limit_raw = request.args.get('limit')

    limit, limit_err = _parse_int(limit_raw or 20, 'limit', min_value=1, max_value=50)
    if limit_err:
        return _error(400, 'VALIDATION_ERROR', 'Invalid pagination parameters', limit_err)

    q = DestinationReview.query.filter_by(destination_id=destination_id, status='VISIBLE')

    if sort == 'newest':
        q = q.order_by(DestinationReview.created_at.desc(), DestinationReview.id.desc())
        if cursor:
            parsed, errs = _parse_int(cursor, 'cursor', min_value=1)
            if errs:
                return _error(400, 'VALIDATION_ERROR', 'Invalid cursor', errs)
            q = q.filter(DestinationReview.id < parsed)
    elif sort == 'oldest':
        q = q.order_by(DestinationReview.created_at.asc(), DestinationReview.id.asc())
        if cursor:
            parsed, errs = _parse_int(cursor, 'cursor', min_value=1)
            if errs:
                return _error(400, 'VALIDATION_ERROR', 'Invalid cursor', errs)
            q = q.filter(DestinationReview.id > parsed)
    elif sort == 'rating_desc':
        q = q.order_by(DestinationReview.rating.desc(), DestinationReview.created_at.desc(), DestinationReview.id.desc())
    elif sort == 'rating_asc':
        q = q.order_by(DestinationReview.rating.asc(), DestinationReview.created_at.desc(), DestinationReview.id.desc())
    else:
        return _error(400, 'VALIDATION_ERROR', 'Invalid sort option', [{'field': 'sort', 'issue': 'unsupported'}])

    reviews = q.limit(limit + 1).all()
    has_more = len(reviews) > limit
    reviews = reviews[:limit]
    next_cursor = str(reviews[-1].id) if has_more and reviews else None
    return jsonify({'items': [r.to_public_dict() for r in reviews], 'nextCursor': next_cursor, 'limit': limit})


# -----------------------------
# User interactions (v1)
# -----------------------------


@v1.route('/me/favorites', methods=['GET'])
@jwt_required()
def v1_my_favorites():
    user, err = _require_auth_user()
    if err:
        return err

    favorites = DestinationFavorite.query.filter_by(user_id=user.id).order_by(DestinationFavorite.id.desc()).all()
    destinations = []
    for fav in favorites:
        d = Destination.query.filter_by(id=fav.destination_id, status='PUBLISHED').first()
        if d:
            destinations.append(d.to_card_dict())

    return jsonify({'items': destinations, 'nextCursor': None, 'limit': len(destinations)})


@v1.route('/me/favorites/<int:destination_id>', methods=['PUT'])
@jwt_required()
def v1_add_favorite(destination_id):
    user, err = _require_auth_user()
    if err:
        return err

    destination = Destination.query.filter_by(id=destination_id, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    existing = DestinationFavorite.query.filter_by(user_id=user.id, destination_id=destination_id).first()
    if not existing:
        db.session.add(DestinationFavorite(user_id=user.id, destination_id=destination_id))
        db.session.commit()
    return jsonify({'isFavorited': True})


@v1.route('/me/favorites/<int:destination_id>', methods=['DELETE'])
@jwt_required()
def v1_remove_favorite(destination_id):
    user, err = _require_auth_user()
    if err:
        return err

    fav = DestinationFavorite.query.filter_by(user_id=user.id, destination_id=destination_id).first()
    if fav:
        db.session.delete(fav)
        db.session.commit()
    return jsonify({'isFavorited': False})


@v1.route('/destinations/<int:destination_id>/my-review', methods=['GET'])
@jwt_required()
def v1_get_my_review(destination_id):
    user, err = _require_auth_user()
    if err:
        return err

    destination = Destination.query.filter_by(id=destination_id, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    review = DestinationReview.query.filter_by(destination_id=destination_id, user_id=user.id).first()
    if not review:
        return _error(404, 'REVIEW_NOT_FOUND', 'Review not found')
    return jsonify(review.to_my_dict())


@v1.route('/destinations/<int:destination_id>/my-review', methods=['PUT'])
@jwt_required()
def v1_upsert_my_review(destination_id):
    user, err = _require_auth_user()
    if err:
        return err

    destination = Destination.query.filter_by(id=destination_id, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    data, err = _require_json()
    if err:
        return err

    rating, rating_err = _parse_int(data.get('rating'), 'rating', min_value=1, max_value=5)
    text = (data.get('text') or '').strip()
    title = (data.get('title') or '').strip() or None

    details = []
    if rating_err:
        details.extend(rating_err)
    if not text:
        details.append({'field': 'text', 'issue': 'required'})
    if details:
        return _error(400, 'VALIDATION_ERROR', 'Invalid review payload', details)

    review = DestinationReview.query.filter_by(destination_id=destination_id, user_id=user.id).first()
    if review and review.status == 'REMOVED_BY_ADMIN':
        return _error(403, 'FORBIDDEN', 'This review was removed by an administrator')

    if not review:
        review = DestinationReview(destination_id=destination_id, user_id=user.id, rating=rating, title=title, text=text)
        db.session.add(review)
    else:
        review.rating = rating
        review.title = title
        review.text = text
        if review.status == 'REMOVED_BY_USER':
            review.status = 'VISIBLE'

    db.session.commit()
    _recompute_destination_rating(destination_id)
    return jsonify(review.to_my_dict())


@v1.route('/destinations/<int:destination_id>/my-review', methods=['DELETE'])
@jwt_required()
def v1_delete_my_review(destination_id):
    user, err = _require_auth_user()
    if err:
        return err

    destination = Destination.query.filter_by(id=destination_id, status='PUBLISHED').first()
    if not destination:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    review = DestinationReview.query.filter_by(destination_id=destination_id, user_id=user.id).first()
    if not review:
        return _error(404, 'REVIEW_NOT_FOUND', 'Review not found')

    review.status = 'REMOVED_BY_USER'
    db.session.commit()
    _recompute_destination_rating(destination_id)
    return jsonify({'status': 'REMOVED_BY_USER'})


@v1.route('/reports', methods=['POST'])
@jwt_required()
def v1_create_report():
    user, err = _require_auth_user()
    if err:
        return err

    data, err = _require_json()
    if err:
        return err

    destination_id = data.get('destinationId')
    review_id = data.get('reviewId')
    reason_code = (data.get('reasonCode') or '').strip()
    comment = (data.get('comment') or '').strip() or None

    if (destination_id is None and review_id is None) or (destination_id is not None and review_id is not None):
        return _error(
            400,
            'VALIDATION_ERROR',
            'Exactly one of destinationId or reviewId is required',
            [{'field': 'destinationId/reviewId', 'issue': 'xor required'}],
        )
    if not reason_code:
        return _error(400, 'VALIDATION_ERROR', 'reasonCode is required', [{'field': 'reasonCode', 'issue': 'required'}])

    if destination_id is not None:
        parsed, errs = _parse_int(destination_id, 'destinationId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid destinationId', errs)
        destination = Destination.query.filter_by(id=parsed, status='PUBLISHED').first()
        if not destination:
            return _error(404, 'NOT_FOUND', 'Destination not found')
        existing = (
            Report.query.filter_by(reporter_user_id=user.id, destination_id=parsed)
            .filter(Report.status.in_(['NEW', 'IN_REVIEW']))
            .first()
        )
        if existing:
            return _error(409, 'DUPLICATE_REPORT', 'You already reported this destination')
        report = Report(
            reporter_user_id=user.id,
            destination_id=parsed,
            reason_code=reason_code,
            comment=comment,
            status='NEW',
        )
    else:
        parsed, errs = _parse_int(review_id, 'reviewId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid reviewId', errs)
        review = DestinationReview.query.get(parsed)
        if not review or review.status != 'VISIBLE':
            return _error(404, 'NOT_FOUND', 'Review not found')
        destination = Destination.query.filter_by(id=review.destination_id, status='PUBLISHED').first()
        if not destination:
            return _error(404, 'NOT_FOUND', 'Review not found')
        existing = (
            Report.query.filter_by(reporter_user_id=user.id, review_id=parsed)
            .filter(Report.status.in_(['NEW', 'IN_REVIEW']))
            .first()
        )
        if existing:
            return _error(409, 'DUPLICATE_REPORT', 'You already reported this review')
        report = Report(
            reporter_user_id=user.id,
            review_id=parsed,
            reason_code=reason_code,
            comment=comment,
            status='NEW',
        )

    db.session.add(report)
    db.session.commit()
    return jsonify({'reportId': report.id, 'status': report.status, 'createdAt': report.created_at.isoformat()}), 201


# -----------------------------
# Admin (v1)
# -----------------------------


@v1.route('/admin/categories', methods=['GET'])
@jwt_required()
def v1_admin_list_categories():
    admin, err = _require_admin()
    if err:
        return err
    is_active = request.args.get('isActive')
    q = Category.query
    if is_active is not None:
        is_active_bool = str(is_active).lower() in ['1', 'true', 'yes']
        q = q.filter_by(is_active=is_active_bool)
    categories = q.order_by(Category.sort_order.asc(), Category.id.asc()).all()
    return jsonify({'items': [c.to_dict() for c in categories], 'nextCursor': None, 'limit': len(categories)})


@v1.route('/admin/categories', methods=['POST'])
@jwt_required()
def v1_admin_create_category():
    admin, err = _require_admin()
    if err:
        return err
    data, err = _require_json()
    if err:
        return err

    name = (data.get('name') or '').strip()
    icon_key = (data.get('iconKey') or '').strip() or None
    sort_order = data.get('sortOrder', 0)
    is_active = data.get('isActive', True)

    details = []
    if not name:
        details.append({'field': 'name', 'issue': 'required'})
    parsed_sort, sort_err = _parse_int(sort_order, 'sortOrder')
    if sort_err:
        details.extend(sort_err)
    if details:
        return _error(400, 'VALIDATION_ERROR', 'Invalid category payload', details)

    if Category.query.filter_by(name=name).first():
        return _error(409, 'CONFLICT', 'Category name already exists')

    cat = Category(name=name, icon_key=icon_key, sort_order=parsed_sort, is_active=bool(is_active))
    db.session.add(cat)
    db.session.commit()
    _log_admin_action(admin.id, 'CREATE_CATEGORY', 'CATEGORY', cat.id, f'Created category "{name}"')
    return jsonify(cat.to_dict()), 201


@v1.route('/admin/categories/<int:category_id>', methods=['PATCH'])
@jwt_required()
def v1_admin_update_category(category_id):
    admin, err = _require_admin()
    if err:
        return err
    data, err = _require_json()
    if err:
        return err

    cat = Category.query.get(category_id)
    if not cat:
        return _error(404, 'NOT_FOUND', 'Category not found')

    if 'name' in data:
        name = (data.get('name') or '').strip()
        if not name:
            return _error(400, 'VALIDATION_ERROR', 'name cannot be empty', [{'field': 'name', 'issue': 'required'}])
        existing = Category.query.filter(Category.name == name, Category.id != cat.id).first()
        if existing:
            return _error(409, 'CONFLICT', 'Category name already exists')
        cat.name = name
    if 'iconKey' in data:
        cat.icon_key = (data.get('iconKey') or '').strip() or None
    if 'sortOrder' in data:
        parsed, errs = _parse_int(data.get('sortOrder'), 'sortOrder')
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid sortOrder', errs)
        cat.sort_order = parsed
    if 'isActive' in data:
        cat.is_active = bool(data.get('isActive'))

    db.session.commit()
    _log_admin_action(admin.id, 'UPDATE_CATEGORY', 'CATEGORY', cat.id, f'Updated category "{cat.name}"')
    return jsonify(cat.to_dict())


@v1.route('/admin/categories/<int:category_id>', methods=['DELETE'])
@jwt_required()
def v1_admin_delete_category(category_id):
    admin, err = _require_admin()
    if err:
        return err

    cat = Category.query.get(category_id)
    if not cat:
        return _error(404, 'NOT_FOUND', 'Category not found')

    in_use = Destination.query.filter_by(category_id=category_id).first() is not None
    if in_use:
        return _error(409, 'CATEGORY_IN_USE', 'Category is in use by one or more destinations')

    db.session.delete(cat)
    db.session.commit()
    _log_admin_action(admin.id, 'DELETE_CATEGORY', 'CATEGORY', category_id, f'Deleted category "{cat.name}"')
    return jsonify({'message': 'Category deleted'})


@v1.route('/admin/destinations', methods=['POST'])
@jwt_required()
def v1_admin_create_destination():
    admin, err = _require_admin()
    if err:
        return err
    data, err = _require_json()
    if err:
        return err

    name = (data.get('name') or '').strip()
    short_summary = (data.get('shortSummary') or '').strip()
    full_description = (data.get('fullDescription') or '').strip()
    category_id = data.get('categoryId')
    latitude = data.get('latitude')
    longitude = data.get('longitude')
    timezone = (data.get('timezone') or '').strip() or None

    details = []
    if not name:
        details.append({'field': 'name', 'issue': 'required'})
    if not short_summary:
        details.append({'field': 'shortSummary', 'issue': 'required'})
    if not full_description:
        details.append({'field': 'fullDescription', 'issue': 'required'})

    parsed_category, errs = _parse_int(category_id, 'categoryId', min_value=1)
    if errs:
        details.extend(errs)
    parsed_lat, lat_err = _parse_float(latitude, 'latitude', min_value=-90, max_value=90)
    if lat_err:
        details.extend(lat_err)
    parsed_lng, lng_err = _parse_float(longitude, 'longitude', min_value=-180, max_value=180)
    if lng_err:
        details.extend(lng_err)

    if details:
        return _error(400, 'VALIDATION_ERROR', 'Invalid destination payload', details)

    category = Category.query.get(parsed_category)
    if not category or not category.is_active:
        return _error(400, 'VALIDATION_ERROR', 'Invalid categoryId', [{'field': 'categoryId', 'issue': 'not found'}])

    slug = (data.get('slug') or '').strip()
    slug = _slugify(slug or name)
    slug = _unique_slug(slug)

    dest = Destination(
        slug=slug,
        status='DRAFT',
        name=name,
        short_summary=short_summary,
        full_description=full_description,
        category_id=parsed_category,
        address_line1=(data.get('addressLine1') or '').strip() or None,
        address_line2=(data.get('addressLine2') or '').strip() or None,
        city=(data.get('city') or '').strip() or None,
        region=(data.get('region') or '').strip() or None,
        country=(data.get('country') or '').strip() or None,
        postal_code=(data.get('postalCode') or '').strip() or None,
        latitude=parsed_lat,
        longitude=parsed_lng,
        timezone=timezone,
        phone=(data.get('phone') or '').strip() or None,
        website_url=(data.get('websiteUrl') or '').strip() or None,
        created_by_admin_id=admin.id,
        updated_by_admin_id=admin.id,
    )
    db.session.add(dest)
    db.session.commit()
    _log_admin_action(admin.id, 'CREATE_DESTINATION', 'DESTINATION', dest.id, f'Created destination "{dest.name}"')
    return jsonify({'destinationId': dest.id, 'status': dest.status, 'slug': dest.slug}), 201


@v1.route('/admin/destinations', methods=['GET'])
@jwt_required()
def v1_admin_list_destinations():
    admin, err = _require_admin()
    if err:
        return err

    status = (request.args.get('status') or '').strip()
    q = (request.args.get('q') or '').strip()
    category_id = request.args.get('categoryId')

    query = Destination.query
    if status:
        query = query.filter(Destination.status == status)
    if category_id:
        parsed, errs = _parse_int(category_id, 'categoryId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid categoryId', errs)
        query = query.filter(Destination.category_id == parsed)
    if q:
        like = f'%{q}%'
        query = query.filter(or_(Destination.name.ilike(like), Destination.short_summary.ilike(like)))

    items = query.order_by(Destination.updated_at.desc(), Destination.id.desc()).limit(200).all()
    return jsonify(
        {
            'items': [
                {
                    'destinationId': d.id,
                    'status': d.status,
                    'name': d.name,
                    'slug': d.slug,
                    'categoryId': d.category_id,
                    'updatedAt': d.updated_at.isoformat() if d.updated_at else None,
                }
                for d in items
            ],
            'nextCursor': None,
            'limit': len(items),
        }
    )


@v1.route('/admin/destinations/<int:destination_id>', methods=['GET'])
@jwt_required()
def v1_admin_get_destination(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')
    payload = d.to_details_dict()
    payload['status'] = d.status
    payload['openingHours'] = _opening_hours_dto(d)
    return jsonify(payload)


@v1.route('/admin/destinations/<int:destination_id>', methods=['PATCH'])
@jwt_required()
def v1_admin_update_destination(destination_id):
    admin, err = _require_admin()
    if err:
        return err
    data, err = _require_json()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    if 'name' in data:
        d.name = (data.get('name') or '').strip()
    if 'shortSummary' in data:
        d.short_summary = (data.get('shortSummary') or '').strip()
    if 'fullDescription' in data:
        d.full_description = (data.get('fullDescription') or '').strip()
    if 'categoryId' in data:
        parsed, errs = _parse_int(data.get('categoryId'), 'categoryId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid categoryId', errs)
        category = Category.query.get(parsed)
        if not category:
            return _error(400, 'VALIDATION_ERROR', 'Invalid categoryId', [{'field': 'categoryId', 'issue': 'not found'}])
        d.category_id = parsed
    if 'latitude' in data:
        parsed, errs = _parse_float(data.get('latitude'), 'latitude', min_value=-90, max_value=90)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid latitude', errs)
        d.latitude = parsed
    if 'longitude' in data:
        parsed, errs = _parse_float(data.get('longitude'), 'longitude', min_value=-180, max_value=180)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid longitude', errs)
        d.longitude = parsed
    if 'timezone' in data:
        d.timezone = (data.get('timezone') or '').strip() or None

    for field, attr in [
        ('addressLine1', 'address_line1'),
        ('addressLine2', 'address_line2'),
        ('city', 'city'),
        ('region', 'region'),
        ('country', 'country'),
        ('postalCode', 'postal_code'),
        ('phone', 'phone'),
        ('websiteUrl', 'website_url'),
    ]:
        if field in data:
            setattr(d, attr, (data.get(field) or '').strip() or None)

    if 'slug' in data:
        new_slug = _slugify((data.get('slug') or '').strip())
        if new_slug and new_slug != d.slug:
            if Destination.query.filter(Destination.slug == new_slug, Destination.id != d.id).first():
                return _error(409, 'CONFLICT', 'Slug already exists', [{'field': 'slug', 'issue': 'already in use'}])
            d.slug = new_slug

    d.updated_by_admin_id = admin.id
    db.session.commit()
    _log_admin_action(admin.id, 'UPDATE_DESTINATION', 'DESTINATION', d.id, f'Updated destination "{d.name}"')
    return jsonify({'destinationId': d.id, 'status': d.status})


def _publish_validation_errors(destination):
    details = []
    if not destination.name:
        details.append({'field': 'name', 'issue': 'required'})
    if not destination.short_summary:
        details.append({'field': 'shortSummary', 'issue': 'required'})
    if not destination.full_description:
        details.append({'field': 'fullDescription', 'issue': 'required'})
    category = Category.query.get(destination.category_id) if destination.category_id else None
    if not category or not category.is_active:
        details.append({'field': 'categoryId', 'issue': 'must reference an active category'})
    if destination.latitude is None or destination.longitude is None:
        details.append({'field': 'latitude/longitude', 'issue': 'required'})
    if not destination.timezone:
        details.append({'field': 'timezone', 'issue': 'required to publish'})
    cover = DestinationMedia.query.filter_by(destination_id=destination.id, is_cover=True).first()
    if not cover:
        details.append({'field': 'media', 'issue': 'cover image required to publish'})
    return details


@v1.route('/admin/destinations/<int:destination_id>/publish', methods=['POST'])
@jwt_required()
def v1_admin_publish_destination(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    details = _publish_validation_errors(d)
    if details:
        return _error(400, 'VALIDATION_ERROR', 'Destination cannot be published', details)

    d.status = 'PUBLISHED'
    d.updated_by_admin_id = admin.id
    db.session.commit()
    _log_admin_action(admin.id, 'PUBLISH_DESTINATION', 'DESTINATION', d.id, f'Published destination "{d.name}"')
    return jsonify({'destinationId': d.id, 'status': d.status})


@v1.route('/admin/destinations/<int:destination_id>/unpublish', methods=['POST'])
@jwt_required()
def v1_admin_unpublish_destination(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    d.status = 'UNPUBLISHED'
    d.updated_by_admin_id = admin.id
    db.session.commit()
    _log_admin_action(admin.id, 'UNPUBLISH_DESTINATION', 'DESTINATION', d.id, f'Unpublished destination "{d.name}"')
    return jsonify({'destinationId': d.id, 'status': d.status})


@v1.route('/admin/destinations/<int:destination_id>/archive', methods=['POST'])
@jwt_required()
def v1_admin_archive_destination(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    d.status = 'ARCHIVED'
    d.updated_by_admin_id = admin.id
    db.session.commit()
    _log_admin_action(admin.id, 'ARCHIVE_DESTINATION', 'DESTINATION', d.id, f'Archived destination "{d.name}"')
    return jsonify({'destinationId': d.id, 'status': d.status})


@v1.route('/admin/destinations/<int:destination_id>/media', methods=['POST'])
@jwt_required()
def v1_admin_add_media(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    data, err = _require_json()
    if err:
        return err

    url = (data.get('url') or '').strip()
    if not url:
        return _error(400, 'VALIDATION_ERROR', 'url is required', [{'field': 'url', 'issue': 'required'}])

    is_cover = bool(data.get('isCover', False))
    if is_cover:
        DestinationMedia.query.filter_by(destination_id=destination_id, is_cover=True).update({'is_cover': False})

    sort_order = data.get('sortOrder', 0)
    parsed_sort, errs = _parse_int(sort_order, 'sortOrder')
    if errs:
        return _error(400, 'VALIDATION_ERROR', 'Invalid sortOrder', errs)

    media = DestinationMedia(
        destination_id=destination_id,
        url=url,
        caption=(data.get('caption') or '').strip() or None,
        alt_text=(data.get('altText') or '').strip() or None,
        is_cover=is_cover,
        sort_order=parsed_sort,
        uploaded_by_admin_id=admin.id,
    )
    db.session.add(media)
    db.session.commit()
    _log_admin_action(admin.id, 'ADD_MEDIA', 'DESTINATION', destination_id, f'Added media to destination "{d.name}"')
    return jsonify(media.to_dict()), 201


@v1.route('/admin/destinations/<int:destination_id>/media/<int:media_id>', methods=['PATCH'])
@jwt_required()
def v1_admin_update_media(destination_id, media_id):
    admin, err = _require_admin()
    if err:
        return err

    media = DestinationMedia.query.filter_by(id=media_id, destination_id=destination_id).first()
    if not media:
        return _error(404, 'NOT_FOUND', 'Media not found')

    data, err = _require_json()
    if err:
        return err

    if 'url' in data:
        url = (data.get('url') or '').strip()
        if not url:
            return _error(400, 'VALIDATION_ERROR', 'url cannot be empty', [{'field': 'url', 'issue': 'required'}])
        media.url = url
    if 'caption' in data:
        media.caption = (data.get('caption') or '').strip() or None
    if 'altText' in data:
        media.alt_text = (data.get('altText') or '').strip() or None
    if 'sortOrder' in data:
        parsed, errs = _parse_int(data.get('sortOrder'), 'sortOrder')
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid sortOrder', errs)
        media.sort_order = parsed
    if 'isCover' in data:
        is_cover = bool(data.get('isCover'))
        if is_cover:
            DestinationMedia.query.filter_by(destination_id=destination_id, is_cover=True).update({'is_cover': False})
        media.is_cover = is_cover

    db.session.commit()
    _log_admin_action(admin.id, 'UPDATE_MEDIA', 'DESTINATION', destination_id, f'Updated media for destination {destination_id}')
    return jsonify(media.to_dict())


@v1.route('/admin/destinations/<int:destination_id>/media/<int:media_id>', methods=['DELETE'])
@jwt_required()
def v1_admin_delete_media(destination_id, media_id):
    admin, err = _require_admin()
    if err:
        return err

    media = DestinationMedia.query.filter_by(id=media_id, destination_id=destination_id).first()
    if not media:
        return _error(404, 'NOT_FOUND', 'Media not found')

    db.session.delete(media)
    db.session.commit()
    _log_admin_action(admin.id, 'DELETE_MEDIA', 'DESTINATION', destination_id, f'Deleted media for destination {destination_id}')
    return jsonify({'message': 'Media deleted'})


@v1.route('/admin/destinations/<int:destination_id>/opening-hours/weekly', methods=['PUT'])
@jwt_required()
def v1_admin_put_weekly_hours(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    data, err = _require_json()
    if err:
        return err

    timezone = (data.get('timezone') or '').strip() or None
    weekly = data.get('weekly') or []
    if not timezone:
        return _error(400, 'VALIDATION_ERROR', 'timezone is required', [{'field': 'timezone', 'issue': 'required'}])

    d.timezone = timezone

    OpeningHourSlot.query.filter_by(destination_id=destination_id).delete()

    for day_entry in weekly:
        day = day_entry.get('dayOfWeek')
        parsed_day, errs = _parse_int(day, 'dayOfWeek', min_value=1, max_value=7)
        if errs:
            db.session.rollback()
            return _error(400, 'VALIDATION_ERROR', 'Invalid weekly schedule', errs)
        is_closed = bool(day_entry.get('isClosed', False))
        note = (day_entry.get('note') or '').strip() or None
        intervals = day_entry.get('intervals') or []

        if is_closed and not intervals:
            db.session.add(
                OpeningHourSlot(
                    destination_id=destination_id,
                    day_of_week=parsed_day,
                    is_closed=True,
                    sort_order=0,
                    note=note,
                )
            )
            continue

        for idx, interval in enumerate(intervals):
            open_time = interval.get('openTimeLocal')
            close_time = interval.get('closeTimeLocal')
            if not open_time or not close_time:
                db.session.rollback()
                return _error(
                    400,
                    'VALIDATION_ERROR',
                    'Intervals require openTimeLocal and closeTimeLocal',
                    [{'field': 'intervals', 'issue': 'missing time fields'}],
                )
            try:
                open_t = datetime.strptime(open_time, '%H:%M').time()
                close_t = datetime.strptime(close_time, '%H:%M').time()
            except ValueError:
                db.session.rollback()
                return _error(
                    400,
                    'VALIDATION_ERROR',
                    'Time must be in HH:MM format',
                    [{'field': 'intervals', 'issue': 'invalid time format'}],
                )
            db.session.add(
                OpeningHourSlot(
                    destination_id=destination_id,
                    day_of_week=parsed_day,
                    open_time_local=open_t,
                    close_time_local=close_t,
                    is_closed=False,
                    sort_order=idx,
                    note=note,
                )
            )

    db.session.commit()
    _log_admin_action(admin.id, 'UPSERT_OPENING_HOURS', 'DESTINATION', destination_id, f'Updated opening hours for {destination_id}')
    return jsonify({'message': 'Opening hours updated'})


@v1.route('/admin/destinations/<int:destination_id>/opening-hours/exceptions', methods=['PUT'])
@jwt_required()
def v1_admin_put_exception_hours(destination_id):
    admin, err = _require_admin()
    if err:
        return err

    d = Destination.query.get(destination_id)
    if not d:
        return _error(404, 'NOT_FOUND', 'Destination not found')

    data, err = _require_json()
    if err:
        return err

    exceptions = data.get('exceptions') or []
    for ex in exceptions:
        local_date = ex.get('localDate')
        if not local_date:
            return _error(400, 'VALIDATION_ERROR', 'localDate is required', [{'field': 'localDate', 'issue': 'required'}])
        try:
            parsed_date = datetime.strptime(local_date, '%Y-%m-%d').date()
        except ValueError:
            return _error(400, 'VALIDATION_ERROR', 'localDate must be YYYY-MM-DD', [{'field': 'localDate', 'issue': 'invalid'}])
        is_closed = bool(ex.get('isClosed', False))

        open_t = None
        close_t = None
        if not is_closed:
            open_time = ex.get('openTimeLocal')
            close_time = ex.get('closeTimeLocal')
            if not open_time or not close_time:
                return _error(400, 'VALIDATION_ERROR', 'Exception requires open/close time', [{'field': 'openTimeLocal/closeTimeLocal', 'issue': 'required'}])
            try:
                open_t = datetime.strptime(open_time, '%H:%M').time()
                close_t = datetime.strptime(close_time, '%H:%M').time()
            except ValueError:
                return _error(400, 'VALIDATION_ERROR', 'Time must be HH:MM', [{'field': 'openTimeLocal/closeTimeLocal', 'issue': 'invalid'}])

        note = (ex.get('note') or '').strip() or None

        existing = OpeningHourException.query.filter_by(destination_id=destination_id, local_date=parsed_date).first()
        if not existing:
            existing = OpeningHourException(destination_id=destination_id, local_date=parsed_date)
            db.session.add(existing)
        existing.is_closed = is_closed
        existing.open_time_local = open_t
        existing.close_time_local = close_t
        existing.note = note

    db.session.commit()
    _log_admin_action(admin.id, 'UPSERT_OPENING_EXCEPTIONS', 'DESTINATION', destination_id, f'Updated opening hour exceptions for {destination_id}')
    return jsonify({'message': 'Opening hour exceptions updated'})


@v1.route('/admin/featured-destinations', methods=['GET'])
@jwt_required()
def v1_admin_get_featured():
    admin, err = _require_admin()
    if err:
        return err

    items = FeaturedDestination.query.order_by(FeaturedDestination.sort_order.asc(), FeaturedDestination.id.asc()).all()
    return jsonify(
        {
            'items': [
                {
                    'featuredDestinationId': f.id,
                    'destinationId': f.destination_id,
                    'sortOrder': f.sort_order,
                    'isActive': f.is_active,
                    'startAt': f.start_at.isoformat() if f.start_at else None,
                    'endAt': f.end_at.isoformat() if f.end_at else None,
                }
                for f in items
            ],
            'nextCursor': None,
            'limit': len(items),
        }
    )


@v1.route('/admin/featured-destinations', methods=['PUT'])
@jwt_required()
def v1_admin_put_featured():
    admin, err = _require_admin()
    if err:
        return err

    data, err = _require_json()
    if err:
        return err

    items = data.get('items') or []
    FeaturedDestination.query.delete()

    for item in items:
        destination_id = item.get('destinationId')
        parsed_dest, errs = _parse_int(destination_id, 'destinationId', min_value=1)
        if errs:
            db.session.rollback()
            return _error(400, 'VALIDATION_ERROR', 'Invalid featured items', errs)
        dest = Destination.query.get(parsed_dest)
        if not dest or dest.status != 'PUBLISHED':
            db.session.rollback()
            return _error(
                400,
                'VALIDATION_ERROR',
                'Featured destinations must be PUBLISHED',
                [{'field': 'destinationId', 'issue': f'{parsed_dest} not publishable'}],
            )

        sort_order = item.get('sortOrder', 0)
        parsed_sort, sort_err = _parse_int(sort_order, 'sortOrder')
        if sort_err:
            db.session.rollback()
            return _error(400, 'VALIDATION_ERROR', 'Invalid featured items', sort_err)

        start_at = item.get('startAt')
        end_at = item.get('endAt')
        parsed_start = None
        parsed_end = None
        if start_at:
            try:
                parsed_start = datetime.fromisoformat(start_at.replace('Z', '+00:00')).replace(tzinfo=None)
            except ValueError:
                db.session.rollback()
                return _error(400, 'VALIDATION_ERROR', 'Invalid startAt', [{'field': 'startAt', 'issue': 'invalid ISO timestamp'}])
        if end_at:
            try:
                parsed_end = datetime.fromisoformat(end_at.replace('Z', '+00:00')).replace(tzinfo=None)
            except ValueError:
                db.session.rollback()
                return _error(400, 'VALIDATION_ERROR', 'Invalid endAt', [{'field': 'endAt', 'issue': 'invalid ISO timestamp'}])

        db.session.add(
            FeaturedDestination(
                destination_id=parsed_dest,
                sort_order=parsed_sort,
                is_active=bool(item.get('isActive', True)),
                start_at=parsed_start,
                end_at=parsed_end,
                created_by_admin_id=admin.id,
            )
        )

    db.session.commit()
    _log_admin_action(admin.id, 'UPDATE_FEATURED', 'FEATURED', 'LIST', 'Updated featured destinations list')
    return jsonify({'message': 'Featured destinations updated'})


@v1.route('/admin/reviews', methods=['GET'])
@jwt_required()
def v1_admin_list_reviews():
    admin, err = _require_admin()
    if err:
        return err

    destination_id = request.args.get('destinationId')
    status = request.args.get('status')

    q = DestinationReview.query
    if destination_id:
        parsed, errs = _parse_int(destination_id, 'destinationId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid destinationId', errs)
        q = q.filter_by(destination_id=parsed)
    if status:
        q = q.filter_by(status=status)
    items = q.order_by(DestinationReview.created_at.desc(), DestinationReview.id.desc()).limit(200).all()
    return jsonify(
        {
            'items': [r.to_my_dict() for r in items],
            'nextCursor': None,
            'limit': len(items),
        }
    )


@v1.route('/admin/reviews/<int:review_id>', methods=['PATCH'])
@jwt_required()
def v1_admin_moderate_review(review_id):
    admin, err = _require_admin()
    if err:
        return err

    data, err = _require_json()
    if err:
        return err

    review = DestinationReview.query.get(review_id)
    if not review:
        return _error(404, 'NOT_FOUND', 'Review not found')

    status = data.get('status')
    if status not in ['VISIBLE', 'HIDDEN_BY_ADMIN', 'REMOVED_BY_ADMIN']:
        return _error(400, 'VALIDATION_ERROR', 'Invalid status', [{'field': 'status', 'issue': 'unsupported'}])

    review.status = status
    review.moderation_reason_code = (data.get('moderationReasonCode') or '').strip() or None
    review.moderation_note = (data.get('moderationNote') or '').strip() or None
    review.moderated_by_admin_id = admin.id
    review.moderated_at = _now_utc()
    db.session.commit()

    _recompute_destination_rating(review.destination_id)
    _log_admin_action(admin.id, 'MODERATE_REVIEW', 'REVIEW', review.id, f'Set review status to {status}')
    return jsonify(review.to_my_dict())


@v1.route('/admin/reports', methods=['GET'])
@jwt_required()
def v1_admin_list_reports():
    admin, err = _require_admin()
    if err:
        return err

    status = request.args.get('status')
    q = Report.query
    if status:
        q = q.filter_by(status=status)
    items = q.order_by(Report.created_at.desc(), Report.id.desc()).limit(200).all()
    return jsonify(
        {
            'items': [
                {
                    'reportId': r.id,
                    'status': r.status,
                    'reasonCode': r.reason_code,
                    'comment': r.comment,
                    'destinationId': r.destination_id,
                    'reviewId': r.review_id,
                    'reporterUserId': r.reporter_user_id,
                    'createdAt': r.created_at.isoformat() if r.created_at else None,
                    'updatedAt': r.updated_at.isoformat() if r.updated_at else None,
                }
                for r in items
            ],
            'nextCursor': None,
            'limit': len(items),
        }
    )


@v1.route('/admin/reports/<int:report_id>', methods=['PATCH'])
@jwt_required()
def v1_admin_update_report(report_id):
    admin, err = _require_admin()
    if err:
        return err

    data, err = _require_json()
    if err:
        return err

    report = Report.query.get(report_id)
    if not report:
        return _error(404, 'NOT_FOUND', 'Report not found')

    status = data.get('status')
    if status not in ['IN_REVIEW', 'RESOLVED', 'REJECTED']:
        return _error(400, 'VALIDATION_ERROR', 'Invalid status', [{'field': 'status', 'issue': 'unsupported'}])
    report.status = status
    report.resolution_note = (data.get('resolutionNote') or '').strip() or None
    report.resolved_by_admin_id = admin.id
    report.resolved_at = _now_utc()
    db.session.commit()
    _log_admin_action(admin.id, 'UPDATE_REPORT', 'REPORT', report.id, f'Set report status to {status}')
    return jsonify({'reportId': report.id, 'status': report.status})


@v1.route('/admin/audit-logs', methods=['GET'])
@jwt_required()
def v1_admin_audit_logs():
    admin, err = _require_admin()
    if err:
        return err

    actor_admin_id = request.args.get('actorAdminId')
    entity_type = request.args.get('entityType')
    entity_id = request.args.get('entityId')

    q = AdminAuditLog.query
    if actor_admin_id:
        parsed, errs = _parse_int(actor_admin_id, 'actorAdminId', min_value=1)
        if errs:
            return _error(400, 'VALIDATION_ERROR', 'Invalid actorAdminId', errs)
        q = q.filter_by(actor_admin_id=parsed)
    if entity_type:
        q = q.filter_by(entity_type=entity_type)
    if entity_id:
        q = q.filter_by(entity_id=str(entity_id))

    items = q.order_by(AdminAuditLog.occurred_at.desc(), AdminAuditLog.id.desc()).limit(200).all()
    return jsonify(
        {
            'items': [
                {
                    'auditId': a.id,
                    'actorAdminId': a.actor_admin_id,
                    'actionType': a.action_type,
                    'entityType': a.entity_type,
                    'entityId': a.entity_id,
                    'occurredAt': a.occurred_at.isoformat() if a.occurred_at else None,
                    'summary': a.summary,
                    'metadata': a.metadata_json,
                }
                for a in items
            ],
            'nextCursor': None,
            'limit': len(items),
        }
    )
