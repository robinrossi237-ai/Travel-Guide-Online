import argparse
import json
import sqlite3
import time
import urllib.parse
import urllib.request
from pathlib import Path


DEFAULT_DB = Path(__file__).resolve().parents[1] / "instance" / "tourguide.db"


def geocode(query, timeout=10):
    params = urllib.parse.urlencode({"format": "json", "limit": 1, "q": query})
    url = f"https://nominatim.openstreetmap.org/search?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "TourGuide/1.0 (backfill coords)"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.load(resp)
    if not data:
        return None
    try:
        lat = float(data[0].get("lat"))
        lng = float(data[0].get("lon"))
    except (TypeError, ValueError):
        return None
    return lat, lng


def build_query(name, city, country):
    parts = [p.strip() for p in [name, city, country] if p and str(p).strip()]
    return ", ".join(parts)


def fetch_missing(conn, table):
    return conn.execute(
        f"SELECT id, name, city FROM {table} WHERE latitude IS NULL OR longitude IS NULL"
    ).fetchall()


def main():
    parser = argparse.ArgumentParser(
        description="Backfill missing latitude/longitude using Nominatim geocoding."
    )
    parser.add_argument(
        "--db",
        default=str(DEFAULT_DB),
        help="Path to SQLite database (default: server/instance/tourguide.db)",
    )
    parser.add_argument(
        "--tables",
        default="attractions,hotels,restaurants",
        help="Comma-separated tables to process.",
    )
    parser.add_argument(
        "--country",
        default="Cameroon",
        help="Country name appended to the search query.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=200,
        help="Maximum number of rows to geocode across all tables.",
    )
    parser.add_argument(
        "--sleep",
        type=float,
        default=1.1,
        help="Seconds to sleep between requests.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print updates without writing to the database.",
    )
    args = parser.parse_args()

    db_path = Path(args.db)
    if not db_path.exists():
        raise SystemExit(f"Database not found: {db_path}")

    tables = [t.strip() for t in args.tables.split(",") if t.strip()]
    if not tables:
        raise SystemExit("No tables provided.")

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    total_updates = 0
    total_attempts = 0
    remaining = args.limit

    for table in tables:
        if remaining <= 0:
            break
        rows = fetch_missing(conn, table)
        if not rows:
            continue

        for row in rows:
            if remaining <= 0:
                break
            name = row["name"] or ""
            city = row["city"] or ""
            query = build_query(name, city, args.country)
            if not query:
                continue

            total_attempts += 1
            print(f"[{table}] {row['id']} -> {query}")
            try:
                coords = geocode(query)
            except Exception as exc:
                print(f"  failed: {exc}")
                coords = None

            if coords:
                lat, lng = coords
                print(f"  resolved: {lat}, {lng}")
                if not args.dry_run:
                    conn.execute(
                        f"UPDATE {table} SET latitude = ?, longitude = ? WHERE id = ?",
                        (lat, lng, row["id"]),
                    )
                    conn.commit()
                total_updates += 1
            else:
                print("  not found")

            remaining -= 1
            if remaining > 0:
                time.sleep(max(args.sleep, 0))

    conn.close()

    print("")
    print(f"Done. Attempts: {total_attempts}, Updated: {total_updates}")


if __name__ == "__main__":
    main()
