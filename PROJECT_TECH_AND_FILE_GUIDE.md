# Travel Guide Online - Technology and File Guide

## 1. Technologies Used

### Frontend
- React 19 (`react`, `react-dom`)
- Vite 7 (`vite`, `@vitejs/plugin-react`)
- React Router (`react-router-dom`)
- HTTP client: Axios (`axios`)
- Maps: Leaflet + React Leaflet (`leaflet`, `react-leaflet`)
- Icons: Lucide React (`lucide-react`)
- PDF export: jsPDF + AutoTable (`jspdf`, `jspdf-autotable`)
- Styling: plain CSS (`client/src/App.css`, `client/src/index.css`)

### Backend
- Python 3.11+
- Flask (`flask`)
- Flask SQLAlchemy (`flask-sqlalchemy`)
- Flask JWT auth (`flask-jwt-extended`)
- Flask CORS (`flask-cors`)
- Password hashing: `bcrypt`
- Env config: `python-dotenv`
- DB driver: `psycopg2-binary` (for Postgres when used)
- DB engines used by app:
  - SQLite (default local DB in `instance/tourguide.db`)
  - PostgreSQL (when `DATABASE_URL` is set)

## 2. Frontend and Backend Used Here

### Frontend application
- Lives in `client/`
- SPA built with React + Vite
- Uses `/api/*` endpoints proxied by Vite dev server to Flask backend (`client/vite.config.js`)
- Main concerns:
  - Authentication/session handling
  - Listing browsing (attractions, hotels, restaurants)
  - Booking + payment proof upload
  - Admin management UI
  - Map view and public catalog

### Backend application
- Lives in `server/`
- Monolithic Flask API in `server/app.py`
- SQLAlchemy models in `server/models.py`
- Handles:
  - Auth (signup/login/profile/JWT)
  - Listings CRUD
  - Reviews/favorites/trips
  - Booking lifecycle
  - Payment proof upload/review
  - Admin statistics and moderation
  - Travel tips persistence

## 3. File Roles (By Folder)

### Root files
| File | Role |
|---|---|
| `.env.example` | Example backend environment variables (JWT secret, DB URL, payment settings, upload size). |
| `.gitignore` | Git ignore rules for env files, DB files, build artifacts, caches. |
| `main.py` | Minimal placeholder entry script (not the Flask API runtime). |
| `package.json` | Root npm manifest (mainly jsPDF deps at workspace root). |
| `package-lock.json` | Lock file for root npm dependencies. |
| `pyproject.toml` | Python project metadata and backend dependency list. |
| `uv.lock` | Locked Python dependency graph for reproducible installs. |
| `SYSTEM_DIAGRAMS.md` | Existing UML/system notes for the application architecture and flows. |
| `PROJECT_TECH_AND_FILE_GUIDE.md` | This documentation file. |

### Backend (`server/`)
| File | Role |
|---|---|
| `server/app.py` | Main Flask app, config, route definitions, upload handling, booking/payment workflows, admin endpoints. |
| `server/models.py` | SQLAlchemy schema/models (`User`, `Attraction`, `Hotel`, `Restaurant`, `Booking`, `PaymentProof`, etc.) and serialization helpers. |
| `server/seed.py` | Local seed routine for default admin/user-facing sample data. |
| `server/v1_api.py` | Extended `/v1` blueprint with richer destination domain model; currently present but not registered by `server/app.py`. |

### Frontend config (`client/`)
| File | Role |
|---|---|
| `client/package.json` | Frontend dependencies/scripts (`dev`, `build`, `lint`, `preview`). |
| `client/package-lock.json` | Lock file for frontend npm dependencies. |
| `client/vite.config.js` | Vite server config + proxy (`/api` -> `http://localhost:8000`). |
| `client/eslint.config.js` | ESLint flat config for JS/JSX and React hooks rules. |
| `client/index.html` | Vite HTML entry document mounting `#root`. |
| `client/README.md` | Default Vite README template. |
| `client/public/vite.svg` | Static Vite icon asset. |

### Frontend source (`client/src/`)
| File | Role |
|---|---|
| `client/src/main.jsx` | React bootstrap; renders `<App />`. |
| `client/src/App.jsx` | Route map and auth-protected/public route wrappers. |
| `client/src/App.css` | Main global UI styling (layout, cards, forms, modals, pages). |
| `client/src/index.css` | Base document-level CSS reset and root sizing. |
| `client/src/context/AuthContext.jsx` | Auth state/provider: login/signup/logout/profile update and token wiring for Axios. |
| `client/src/utils/currency.js` | Currency display helper (`formatCurrency`) using FCFA formatting. |
| `client/src/components/Layout.jsx` | Authenticated shell layout with sidebar navigation and logout. |
| `client/src/components/ListingModal.jsx` | Reusable create/edit modal for attractions/hotels/restaurants. |
| `client/src/pages/LandingPage.jsx` | Public marketing-style homepage. |
| `client/src/pages/Catalog.jsx` | Public catalog with search/filter and optional geolocation distance filtering. |
| `client/src/pages/Login.jsx` | Login form page. |
| `client/src/pages/Signup.jsx` | Signup/registration page. |
| `client/src/pages/Dashboard.jsx` | User dashboard with stats, favorites preview, and PDF export. Admin role renders admin dashboard component flow. |
| `client/src/pages/Attractions.jsx` | Attractions list, favorites, reviews, booking modal, admin listing edit/create access. |
| `client/src/pages/Hotels.jsx` | Hotels list, favorites, booking modal, admin listing edit/create access. |
| `client/src/pages/Restaurants.jsx` | Restaurants list, favorites, booking modal, admin listing edit/create access. |
| `client/src/pages/Bookings.jsx` | User booking management and payment proof uploads/retry/cancel flow. |
| `client/src/pages/MapView.jsx` | Interactive map with markers, geolocation tracking, and navigation links. |
| `client/src/pages/TravelTips.jsx` | Travel tips view and admin editing for categories/tips. |
| `client/src/pages/Profile.jsx` | User profile view/update page. |
| `client/src/pages/Admin.jsx` | Admin dashboard for users, reviews, payments, and listing management. |
| `client/src/assets/react.svg` | Default React/Vite asset. |

### Attached assets (`attached_assets/`)
| File | Role |
|---|---|
| `attached_assets/Pasted-*.txt` | Imported reference/prompt notes; not part of runtime app execution. |

## 4. Quick Architecture Summary

- The React app sends authenticated API calls with JWT bearer tokens.
- Flask validates JWT for protected routes and uses SQLAlchemy models for persistence.
- Booking flow:
  - User creates booking (`/api/bookings`)
  - User uploads payment proof image (`/api/bookings/<id>/payment-proof`)
  - Admin reviews proofs (`/api/admin/payment-proofs`) and approves/rejects
  - Booking status is updated accordingly (`paid` or `rejected`)
- Listing management:
  - Admin uses listing modals to create/update attractions, hotels, restaurants
  - Backend geocodes text locations and stores coordinates when provided

