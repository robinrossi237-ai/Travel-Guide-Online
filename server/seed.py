import bcrypt

from models import db, User, Attraction, Hotel, Restaurant


def seed_database():
    seeded_any = False
    if not User.query.first():
        admin_password = bcrypt.hashpw('admin123'.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        admin = User(
            full_name='Admin User',
            email='admin@tourguide.com',
            password_hash=admin_password,
            role='admin',
        )
        db.session.add(admin)

        attractions = [
            Attraction(
                name='Eiffel Tower',
                description='Iconic iron lattice tower on the Champ de Mars in Paris. Built in 1889, it has become a global cultural icon of France.',
                city='Paris',
                entry_fee=26.80,
                best_time='Early morning or evening',
                image_url='https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=800',
                latitude=48.8584,
                longitude=2.2945,
            ),
            Attraction(
                name='Colosseum',
                description='Ancient amphitheatre in Rome, the largest ever built. Known for gladiatorial contests and public spectacles.',
                city='Rome',
                entry_fee=16.00,
                best_time='Morning to avoid crowds',
                image_url='https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800',
                latitude=41.8902,
                longitude=12.4922,
            ),
            Attraction(
                name='Big Ben',
                description='Iconic clock tower at the north end of the Palace of Westminster, officially Elizabeth Tower.',
                city='London',
                entry_fee=0,
                best_time='Evening for illuminated views',
                image_url='https://images.unsplash.com/photo-1529655683826-aba9b3e77383?w=800',
                latitude=51.5007,
                longitude=-0.1246,
            ),
            Attraction(
                name='Sagrada Familia',
                description='Massive unfinished Roman Catholic basilica designed by Antoni Gaudi, UNESCO World Heritage Site.',
                city='Barcelona',
                entry_fee=26.00,
                best_time='Afternoon for best lighting',
                image_url='https://images.unsplash.com/photo-1583779457334-74819fcdff05?w=800',
                latitude=41.4036,
                longitude=2.1744,
            ),
            Attraction(
                name='Acropolis',
                description='Ancient citadel on a rocky outcrop above Athens, containing the remains of the Parthenon.',
                city='Athens',
                entry_fee=20.00,
                best_time='Early morning',
                image_url='https://images.unsplash.com/photo-1555993539-1732b0258235?w=800',
                latitude=37.9715,
                longitude=23.7257,
            ),
        ]

        hotels = [
            Hotel(
                name='Le Grand Hotel Paris',
                description='Luxury 5-star hotel in the heart of Paris with stunning views of the city.',
                city='Paris',
                price_per_night=350.00,
                contact='+33 1 23 45 67 89',
                rating=4.8,
                image_url='https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
                latitude=48.8698,
                longitude=2.3311,
            ),
            Hotel(
                name='Roma Luxury Suites',
                description='Elegant boutique hotel near the Colosseum with modern amenities and Italian charm.',
                city='Rome',
                price_per_night=280.00,
                contact='+39 06 123 4567',
                rating=4.6,
                image_url='https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800',
                latitude=41.8919,
                longitude=12.4877,
            ),
            Hotel(
                name='The London Crown',
                description='Historic hotel in Westminster with traditional British elegance and modern comfort.',
                city='London',
                price_per_night=420.00,
                contact='+44 20 7123 4567',
                rating=4.7,
                image_url='https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=800',
                latitude=51.5014,
                longitude=-0.1419,
            ),
            Hotel(
                name='Barcelona Beach Resort',
                description='Beachfront resort with Mediterranean views and direct beach access.',
                city='Barcelona',
                price_per_night=220.00,
                contact='+34 93 123 4567',
                rating=4.5,
                image_url='https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
                latitude=41.3784,
                longitude=2.1892,
            ),
        ]

        restaurants = [
            Restaurant(
                name='Le Petit Bistro',
                description='Authentic French cuisine in a cozy atmosphere. Famous for escargot and coq au vin.',
                city='Paris',
                cuisine_type='French',
                price_range='$$$',
                contact='+33 1 98 76 54 32',
                menu_highlights='Escargot, Coq au Vin, CrÃ¨me BrÃ»lÃ©e',
                image_url='https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
                latitude=48.8566,
                longitude=2.3522,
            ),
            Restaurant(
                name='Trattoria Romana',
                description='Traditional Roman trattoria serving homemade pasta and classic Italian dishes.',
                city='Rome',
                cuisine_type='Italian',
                price_range='$$',
                contact='+39 06 987 6543',
                menu_highlights='Carbonara, Cacio e Pepe, Tiramisu',
                image_url='https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800',
                latitude=41.9028,
                longitude=12.4964,
            ),
            Restaurant(
                name='The British Pub',
                description='Classic English pub with traditional fish and chips and local ales.',
                city='London',
                cuisine_type='British',
                price_range='$$',
                contact='+44 20 7987 6543',
                menu_highlights="Fish and Chips, Sunday Roast, Shepherd's Pie",
                image_url='https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=800',
                latitude=51.5074,
                longitude=-0.1278,
            ),
            Restaurant(
                name='Casa Tapas',
                description='Lively tapas bar with an extensive selection of Spanish small plates and wines.',
                city='Barcelona',
                cuisine_type='Spanish',
                price_range='$$',
                contact='+34 93 987 6543',
                menu_highlights='Patatas Bravas, JamÃ³n IbÃ©rico, Paella',
                image_url='https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800',
                latitude=41.3851,
                longitude=2.1734,
            ),
        ]

        for attraction in attractions:
            db.session.add(attraction)
        for hotel in hotels:
            db.session.add(hotel)
        for restaurant in restaurants:
            db.session.add(restaurant)

        db.session.commit()
        seeded_any = True

    try:
        from seed_cameroon import seed_cameroon
    except ImportError:
        seed_cameroon = None

    if seed_cameroon:
        created, updated, _skipped = seed_cameroon(geocode_enabled=False)
        if sum(created.values()) > 0 or sum(updated.values()) > 0:
            seeded_any = True

    return seeded_any
