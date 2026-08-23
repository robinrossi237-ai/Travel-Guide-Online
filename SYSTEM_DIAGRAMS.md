# Travel Guide Online - System UML Notes

## Scope
- Primary implementation analyzed: `server/app.py` + `server/models.py` + `client/src/*`.
- Active frontend uses `/api/*` endpoints.
- `server/v1_api.py` exists but is not currently registered in the running Flask app.

## 1. Actors
- Guest Visitor
- Authenticated Traveler (User)
- Admin
- Browser Geolocation API
- Nominatim Geocoding Service
- File Storage (uploads)

## 2. Use Cases

### 2.1 Use Case List
1. Browse public catalog
2. Search/filter places by type/name/city
3. Use current location + nearby radius
4. Sign up
5. Log in / log out
6. View dashboard and quick stats
7. Manage profile
8. View attractions/hotels/restaurants
9. Add/remove favorites
10. Submit review
11. Create booking (attraction/hotel/restaurant)
12. Upload payment proof
13. View booking/payment-proof status
14. Cancel booking (if not paid/confirmed)
15. View interactive map and navigation link
16. Export favorites to PDF
17. View travel tips
18. Admin manage users
19. Admin manage listings
20. Admin moderate reviews
21. Admin approve/reject payment proofs
22. Admin update travel tips
23. Admin view platform stats

### 2.2 Use Case Diagram (PlantUML)
```plantuml
@startuml
left to right direction

actor Guest
actor "Traveler" as User
actor Admin
actor "Browser Geolocation" as Geo
actor "Nominatim" as Geocoder
actor "File Storage" as Storage

rectangle "Travel Guide Online" {
  usecase "Browse Catalog" as UC1
  usecase "Search/Filter Places" as UC2
  usecase "Use Current Location" as UC3
  usecase "Sign Up" as UC4
  usecase "Login" as UC5
  usecase "Manage Profile" as UC6
  usecase "Manage Favorites" as UC7
  usecase "Submit Review" as UC8
  usecase "Create Booking" as UC9
  usecase "Upload Payment Proof" as UC10
  usecase "Track Booking Status" as UC11
  usecase "Cancel Booking" as UC12
  usecase "View Interactive Map" as UC13
  usecase "Export Favorites PDF" as UC14
  usecase "View Travel Tips" as UC15
  usecase "Manage Users" as UC16
  usecase "Manage Listings" as UC17
  usecase "Moderate Reviews" as UC18
  usecase "Moderate Payment Proofs" as UC19
  usecase "Update Travel Tips" as UC20
  usecase "View Admin Stats" as UC21
}

Guest --> UC1
Guest --> UC2
Guest --> UC3
Guest --> UC4
Guest --> UC5

User --> UC1
User --> UC2
User --> UC3
User --> UC6
User --> UC7
User --> UC8
User --> UC9
User --> UC10
User --> UC11
User --> UC12
User --> UC13
User --> UC14
User --> UC15

Admin --> UC5
Admin --> UC6
Admin --> UC13
Admin --> UC15
Admin --> UC16
Admin --> UC17
Admin --> UC18
Admin --> UC19
Admin --> UC20
Admin --> UC21

Geo --> UC3
Geocoder --> UC17
Storage --> UC10
Storage --> UC17
@enduml
```

## 3. Class Model

### 3.1 Core Classes
- `User`
- `Attraction`
- `Hotel`
- `Restaurant`
- `Review`
- `Favorite`
- `Trip`
- `TripItem`
- `Booking`
- `PaymentProof`
- `TokenBlocklist`

### 3.2 Class Diagram (PlantUML)
```plantuml
@startuml
hide methods
skinparam classAttributeIconSize 0

class User {
  id: int
  full_name: string
  email: string
  password_hash: string
  phone: string
  role: string
  created_at: datetime
}

class Attraction {
  id: int
  name: string
  city: string
  entry_fee: float
  best_time: string
  latitude: float
  longitude: float
}

class Hotel {
  id: int
  name: string
  city: string
  price_per_night: float
  rating: float
  latitude: float
  longitude: float
}

class Restaurant {
  id: int
  name: string
  city: string
  cuisine_type: string
  price_range: string
  latitude: float
  longitude: float
}

class Review {
  id: int
  user_id: int
  attraction_id: int?
  hotel_id: int?
  restaurant_id: int?
  rating: int
  comment: text
  status: string
}

class Favorite {
  id: int
  user_id: int
  attraction_id: int?
  hotel_id: int?
  restaurant_id: int?
}

class Trip {
  id: int
  user_id: int
  name: string
  start_date: date
  end_date: date
  budget: float
}

class TripItem {
  id: int
  trip_id: int
  attraction_id: int?
  hotel_id: int?
  restaurant_id: int?
  day_number: int
}

class Booking {
  id: int
  user_id: int
  attraction_id: int?
  hotel_id: int?
  restaurant_id: int?
  reference: string
  status: string
  amount: float
  currency: string
  guests: int
  start_date: date
  end_date: date
  visit_date: date
}

class PaymentProof {
  id: int
  booking_id: int
  uploaded_by_user_id: int
  transaction_reference: string
  file_path: string
  status: string
  reviewed_by_admin_id: int
  reviewed_at: datetime
}

class TokenBlocklist {
  id: int
  jti: string
  token_type: string
}

User "1" -- "*" Review
User "1" -- "*" Favorite
User "1" -- "*" Trip
Trip "1" *-- "*" TripItem
User "1" -- "*" Booking
Booking "1" *-- "*" PaymentProof

Attraction "1" -- "*" Review
Hotel "1" -- "*" Review
Restaurant "1" -- "*" Review

Attraction "1" -- "*" Favorite
Hotel "1" -- "*" Favorite
Restaurant "1" -- "*" Favorite

Attraction "1" -- "*" Booking
Hotel "1" -- "*" Booking
Restaurant "1" -- "*" Booking

note bottom of Booking
Exactly one target must be set:
attraction_id OR hotel_id OR restaurant_id
(implemented via DB check constraint)
end note
@enduml
```

## 4. Activity Diagrams

### 4.1 Booking + Payment Proof Upload
```plantuml
@startuml
start
:User selects listing;
:Open booking modal;
if (Valid booking input?) then (yes)
  :POST /api/bookings;
  if (Booking created?) then (yes)
    :Select payment image;
    :POST /api/bookings/{id}/payment-proof;
    if (Upload success?) then (yes)
      :Booking status -> payment_submitted;
      :Show success message;
    else (no)
      :Show "booking created, upload later" message;
    endif
  else (no)
    :Show booking validation error;
  endif
else (no)
  :Show required field errors;
endif
stop
@enduml
```

### 4.2 Admin Payment Proof Moderation
```plantuml
@startuml
start
:Admin opens Payments tab;
:GET /api/admin/payment-proofs?status=pending;
:Admin views proof file;
if (Approve or Reject?) then (Approve)
  :PUT /api/admin/payment-proofs/{id} status=approved;
  :PaymentProof.status=approved;
  :Booking.status=paid;
else (Reject)
  :PUT /api/admin/payment-proofs/{id} status=rejected;
  :PaymentProof.status=rejected;
  :Booking.status=rejected;
endif
:Refresh payment proofs list;
stop
@enduml
```

### 4.3 Favorites Toggle
```plantuml
@startuml
start
:User clicks Save/Unsave;
if (Already in favorites?) then (yes)
  :GET /api/favorites;
  :Find matching favorite;
  :DELETE /api/favorites/{id};
  :Update UI (remove saved state);
else (no)
  :POST /api/favorites with listing id;
  :Update UI (saved state);
endif
stop
@enduml
```

### 4.4 Catalog Location Filtering
```plantuml
@startuml
start
:Load all places (GET /api/map/places);
:User requests location;
if (Geolocation available?) then (yes)
  :Get coordinates from browser;
  :Compute haversine distance per place;
  :Apply radius + type + text filters;
  :Sort by nearest;
  :Render filtered cards;
else (no)
  :Show location error;
  :Render without distance filtering;
endif
stop
@enduml
```

## 5. Component Diagram

### 5.1 Components
- React SPA (`client/src/App.jsx` + pages/components/context)
- AuthContext (`client/src/context/AuthContext.jsx`)
- Flask API (`server/app.py`)
- Domain Models (`server/models.py`)
- SQL Database (via SQLAlchemy)
- Upload Storage (`instance/uploads`)
- External services: Browser Geolocation, Nominatim, OpenStreetMap tiles, Google Maps directions

### 5.2 Component Diagram (PlantUML)
```plantuml
@startuml
skinparam componentStyle rectangle

component "React SPA\n(App, Pages, ListingModal)" as SPA
component "AuthContext" as Auth
component "Flask API\n(server/app.py)" as API
component "Domain Models\n(server/models.py)" as Models
database "SQL DB" as DB
folder "Upload Storage\n(instance/uploads)" as Storage
component "Browser Geolocation" as Geo
component "Nominatim Geocoder" as Nominatim
component "OSM Tile Service" as OSM
component "Google Maps Directions" as GMaps

SPA --> Auth : login/session state
Auth --> API : /api/auth/*
SPA --> API : /api/* listings, bookings, reviews,
SPA --> Geo : navigator.geolocation
SPA --> OSM : map tiles via Leaflet
SPA --> GMaps : external navigation URL
API --> Models : ORM operations
Models --> DB : persist/query
API --> Nominatim : geocode listing location
API --> Storage : save/read uploads
SPA --> Storage : image URLs/proof file fetch
@enduml
```

## 6. Traceability to Code
- Routing/Auth shell: `client/src/App.jsx`
- Auth/session: `client/src/context/AuthContext.jsx`
- Public catalog + geolocation filters: `client/src/pages/Catalog.jsx`
- Map interactions: `client/src/pages/MapView.jsx`
- Booking + proof upload UI: `client/src/pages/Attractions.jsx`, `client/src/pages/Hotels.jsx`, `client/src/pages/Restaurants.jsx`, `client/src/pages/Bookings.jsx`
- Admin operations: `client/src/pages/Admin.jsx`
- API endpoints and business rules: `server/app.py`
- Data model relationships/constraints: `server/models.py`

## 7. Note on Extended v1 API
`server/v1_api.py` defines a richer `/v1/*` model (categories, destinations, opening hours, reports, audit logs, featured destinations), but it is currently not registered in `server/app.py`. If enabled later, extend diagrams with those entities and flows.
