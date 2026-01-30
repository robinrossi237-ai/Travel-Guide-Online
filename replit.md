# TourGuide - Online Touristic Guide Web Application

## Overview
A full-stack web application serving as an online touristic guide system where users can explore tourist attractions, hotels, restaurants, and plan trips. Features secure user authentication, admin management dashboard, PostgreSQL database, and a modern responsive UI.

## Technology Stack
- **Frontend**: React + Vite (port 5000)
- **Backend**: Python Flask (port 8000)
- **Database**: PostgreSQL
- **Maps**: Leaflet.js (OpenStreetMap)
- **Authentication**: JWT tokens
- **Styling**: Custom CSS

## Project Structure
```
/client                  # React frontend
  /src
    /components          # Reusable components
    /context             # Auth context
    /pages               # Page components
  vite.config.js         # Vite configuration

/server                  # Flask backend
  app.py                 # Main Flask application
  models.py              # Database models
  seed_data.py           # Database seeding script
```

## Features Implemented
1. **Authentication System**
   - User signup with validation
   - Secure login with JWT
   - Role-based access (user/admin)
   - Password hashing with bcrypt

2. **User Dashboard**
   - Welcome section
   - Statistics overview
   - Quick navigation
   - Favorites management

3. **Touristic Modules**
   - Attractions with CRUD
   - Hotels listing
   - Restaurants directory

4. **Interactive Map**
   - Leaflet.js integration
   - Color-coded markers
   - Filter by type

5. **Reviews & Ratings**
   - User reviews
   - Admin approval workflow

6. **Admin Dashboard**
   - User management
   - Content management
   - Review moderation
   - Analytics

## Default Credentials
- **Admin**: admin@tourguide.com / admin123

## Running the Application
- Frontend runs on port 5000 (proxies to backend)
- Backend runs on port 8000
