"""
GoverMate - Road Pothole Penalty & Tax Offset Claim Platform
Zero-dependency Python 3.12 REST API + SQLite + PWA static server.
Run: python server.py
Open: http://localhost:8080
"""

from __future__ import annotations

import json
import mimetypes
import os
import socket
import sqlite3
import sys
import urllib.parse
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = ROOT_DIR / "public"
import hashlib
import secrets
import time
import re
import math
import threading
from contextlib import closing

DATA = ROOT_DIR / "private"
account = threading.local()
lock = threading.RLock()


def authenticate(path, headers, data):
    DATA.mkdir(exist_ok=True)
    with closing(sqlite3.connect(DATA / "accounts.db")) as db, db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE, salt BLOB, digest BLOB);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER, expires REAL);
        """)
        now = time.time()
        db.execute("DELETE FROM sessions WHERE expires <= ?", (now,))
        key = hashlib.sha256(headers.get("Authorization", "").encode()).digest()
        if path in ("/api/register", "/api/login"):
            name = str(data.get("username","")).strip().lower()
            password = data.get("password")
            if not re.fullmatch(r"[a-z0-9_.-]{3,40}",name) or not isinstance(password,str) or not 10 <= len(password) <= 128:
                raise ValueError("Use a 3–40 character username and 10–128 character password.")
            user = db.execute("SELECT * FROM users WHERE name=?", (name,)).fetchone()
            salt = user[2] if user else secrets.token_bytes(16)
            digest = hashlib.pbkdf2_hmac("sha256",password.encode(),salt,600000)
            if path == "/api/register":
                if user:
                    raise ValueError("Username unavailable.")
                uid = db.execute("INSERT INTO users(name,salt,digest) VALUES(?,?,?)",(name,salt,digest)).lastrowid
            elif user and secrets.compare_digest(user[3],digest):
                uid=user[0]
            else:
                raise ValueError("Invalid username or password.")
            token = secrets.token_urlsafe(32)
            db.execute("INSERT INTO sessions VALUES(?,?,?)",
                       (hashlib.sha256(("Bearer "+token).encode()).digest(),uid,now+86400))
            return {"token":token}
        row = db.execute("SELECT uid FROM sessions WHERE token=?", (key,)).fetchone()
        if not row:
            return False
        if path == "/api/logout":
            db.execute("DELETE FROM sessions WHERE token=?", (key,))
            return {"ok":True}
        account.path = DATA / f"profile-{row[0]}.db"
        if path == "/api/account":
            db.execute("DELETE FROM sessions WHERE uid=?",row)
            account.path.unlink(missing_ok=True)
            db.execute("DELETE FROM users WHERE id=?",row)
            return {"deleted":True}
        init_db()
        return True


def validate(data):
    if not isinstance(data,dict):
        raise ValueError("Expected a JSON object.")
    for k,v in data.items():
        if isinstance(v,str) and k!="password" and (len(v)>1000 or re.search(r"[<>\x00]",v)):
            raise ValueError("Invalid text or length.")
        if k!="route_points" and isinstance(v,(dict,list)):
            raise ValueError("Invalid field.")
    for key,low,high in (("lat",-90,90),("lng",-180,180),("speed_kmh",0,600),
                         ("max_speed_kmh",0,600),("distance_km",0,100000),
                         ("duration_sec",0,31536000),("road_tax_paid",0,100000000),("g_force",0,100)):
        if key in data and not low <= float(data[key]) <= high:
            raise ValueError("Invalid "+key)
    points=data.get("route_points",[])
    if not isinstance(points,list) or len(points)>50000:
        raise ValueError("Invalid route.")
    for point in points:
        if not isinstance(point,list) or len(point)!=2 or not (-90<=point[0]<=90 and -180<=point[1]<=180):
            raise ValueError("Invalid coordinates.")
    if "authority_code" in data:
        code=str(data["authority_code"]).strip().upper()
        data["authority_code"]="MoRTH" if code=="MORTH" else code
        if data["authority_code"] not in AUTHORITIES:
            raise ValueError("Unknown authority.")

PORT = int(os.environ.get("PORT", "8082"))

# Single source of truth for exact fine rates (in INR)
FINE_RATES: dict[str, dict[str, int]] = {
    "bike": {"small": 70, "medium": 100, "large": 150},
    "car": {"small": 100, "medium": 150, "large": 200},
}

AUTHORITIES: dict[str, dict[str, str]] = {
    "NHAI": {
        "name": "National Highways Authority of India (NHAI)",

        "portal": "https://nhai.gov.in",
    },
    "MoRTH": {
        "name": "Ministry of Road Transport & Highways (MoRTH)",

        "portal": "https://morth.nic.in",
    },
    "PWD": {
        "name": "State Public Works Department (PWD)",

        "portal": "https://pgportal.gov.in",
    },
    "MUNICIPAL": {
        "name": "Municipal Corporation Road Cell",

        "portal": "https://pgportal.gov.in",
    },
}




def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(account.path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    conn = get_db()
    with conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS vehicles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                type TEXT NOT NULL CHECK(type IN ('bike', 'car')),
                reg_number TEXT NOT NULL UNIQUE,
                owner_name TEXT NOT NULL DEFAULT 'Citizen Driver',
                fuel_type TEXT NOT NULL DEFAULT 'Petrol',
                road_tax_paid INTEGER NOT NULL DEFAULT 15000,
                connection_mode TEXT NOT NULL DEFAULT 'Manual',
                is_connected INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rides (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ride_code TEXT NOT NULL UNIQUE,
                vehicle_id INTEGER,
                vehicle_type TEXT NOT NULL CHECK(vehicle_type IN ('bike', 'car')),
                vehicle_name TEXT NOT NULL,
                reg_number TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                road_tax_paid INTEGER NOT NULL DEFAULT 0,
                city TEXT NOT NULL DEFAULT 'New Delhi',
                route_name TEXT NOT NULL DEFAULT 'Live GPS Route',
                status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed')),
                distance_km REAL NOT NULL DEFAULT 0,
                duration_sec INTEGER NOT NULL DEFAULT 0,
                max_speed_kmh REAL NOT NULL DEFAULT 0,
                small_count INTEGER NOT NULL DEFAULT 0,
                medium_count INTEGER NOT NULL DEFAULT 0,
                large_count INTEGER NOT NULL DEFAULT 0,
                total_fine INTEGER NOT NULL DEFAULT 0,
                route_points TEXT NOT NULL DEFAULT '[]',
                started_at TEXT NOT NULL,
                ended_at TEXT,
                FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS potholes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ride_id INTEGER,
                vehicle_type TEXT NOT NULL CHECK(vehicle_type IN ('bike', 'car')),
                severity TEXT NOT NULL CHECK(severity IN ('small', 'medium', 'large')),
                fine_amount INTEGER NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                g_force REAL NOT NULL DEFAULT 1.5,
                speed_kmh REAL NOT NULL DEFAULT 0,
                road_name TEXT NOT NULL DEFAULT 'Detected Road Segment',
                city TEXT NOT NULL DEFAULT 'New Delhi',
                source TEXT NOT NULL DEFAULT 'sensor',
                reported_at TEXT NOT NULL,
                FOREIGN KEY (ride_id) REFERENCES rides(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS claims (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_id TEXT NOT NULL UNIQUE,
                ride_id INTEGER NOT NULL UNIQUE,
                authority_code TEXT NOT NULL,
                authority_name TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'draft',
                total_potholes INTEGER NOT NULL DEFAULT 0,
                total_fine INTEGER NOT NULL DEFAULT 0,
                notes TEXT NOT NULL DEFAULT '',
                evidence_photo_name TEXT,
                status_history TEXT NOT NULL DEFAULT '[]',
                submitted_at TEXT,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (ride_id) REFERENCES rides(id) ON DELETE CASCADE
            );
            """
        )

    conn.close()

def compute_ride_totals(conn: sqlite3.Connection, ride_id: int) -> dict[str, int]:
    rows = conn.execute(
        "SELECT severity, fine_amount FROM potholes WHERE ride_id = ?", (ride_id,)
    ).fetchall()
    counts = {"small": 0, "medium": 0, "large": 0}
    total = 0
    for r in rows:
        counts[r["severity"]] += 1
        total += int(r["fine_amount"])
    return {
        "small_count": counts["small"],
        "medium_count": counts["medium"],
        "large_count": counts["large"],
        "total_fine": total,
    }


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    d = dict(row)
    if "route_points" in d and isinstance(d["route_points"], str):
        try:
            d["route_points"] = json.loads(d["route_points"])
        except json.JSONDecodeError:
            d["route_points"] = []
    if "status_history" in d and isinstance(d["status_history"], str):
        try:
            d["status_history"] = json.loads(d["status_history"])
        except json.JSONDecodeError:
            d["status_history"] = []
    return d


def get_lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


class GoverMateHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write(f"[GoverMate] {self.address_string()} - {format % args}\n")

    def _send_json(self, payload: Any, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _request(self):
        parsed=urllib.parse.urlsplit(self.path)
        path=parsed.path
        if not path.startswith("/api/"):
            if self.command=="GET":
                mimetypes.add_type("application/javascript",".js")
                return super().do_GET()
            return self._send_json({"error":"Not found"},404)
        if self.command!="POST" and path in ("/api/login","/api/register","/api/logout","/api/account"):
            return self._send_json({"error":"POST required"},405)
        try:
            self.data={}
            if self.command=="POST":
                length=int(self.headers.get("Content-Length",0))
                if not 0 < length <= 4000000 or self.headers.get_content_type()!="application/json":
                    raise ValueError("Expected JSON under 4 MB.")
                self.data=json.loads(self.rfile.read(length))
                validate(self.data)
            with lock:
                auth=authenticate(path,self.headers,self.data)
                if auth is False:
                    return self._send_json({"error":"Please sign in again."},401)
                if isinstance(auth,dict):
                    return self._send_json(auth)
                if self.command=="GET":
                    return self._handle_api_get(path,urllib.parse.parse_qs(parsed.query))
                if self.command=="DELETE":
                    return self._handle_api_delete(path)
                return self._handle_api_post(path)
        except (ValueError,TypeError,OverflowError) as err:
            self._send_json({"error":str(err) if type(err)==ValueError else "Invalid request."},400)

    do_GET=do_POST=do_DELETE=_request

    def list_directory(self,path):
        self.send_error(404)

    # ---------- GET Handlers ----------
    def _handle_api_get(self, path: str, query: dict[str, list[str]]) -> None:
        conn = get_db()
        try:
            if path == "/api/health":
                self._send_json({
                    "ok": True,
                    "app": "GoverMate",
                    "fine_rates": FINE_RATES,
                    "authorities": AUTHORITIES,
                    "version": "2.0.0",
                    "timestamp": utc_now(),
                })
                return

            if path == "/api/vehicles":
                rows = conn.execute("SELECT * FROM vehicles ORDER BY is_connected DESC, id ASC").fetchall()
                self._send_json([dict(r) for r in rows])
                return

            if path == "/api/rides":
                rows = conn.execute(
                    """
                    SELECT r.*, c.claim_id, c.status AS claim_status, c.authority_code, c.authority_name, c.submitted_at
                    FROM rides r
                    LEFT JOIN claims c ON c.ride_id = r.id
                    ORDER BY r.id DESC
                    """
                ).fetchall()
                self._send_json([row_to_dict(r) for r in rows])
                return

            if path.startswith("/api/rides/") and path.count("/") == 3:
                ride_id = int(path.split("/")[3])
                ride = row_to_dict(conn.execute("SELECT * FROM rides WHERE id = ?", (ride_id,)).fetchone())
                if not ride:
                    self._send_json({"error": "Ride not found"}, 404)
                    return
                potholes = [
                    dict(p)
                    for p in conn.execute(
                        "SELECT * FROM potholes WHERE ride_id = ? ORDER BY id ASC", (ride_id,)
                    ).fetchall()
                ]
                claim = row_to_dict(
                    conn.execute("SELECT * FROM claims WHERE ride_id = ?", (ride_id,)).fetchone()
                )
                self._send_json({"ride": ride, "potholes": potholes, "claim": claim})
                return

            if path == "/api/potholes":
                v_type = query.get("vehicle_type", [None])[0]
                severity = query.get("severity", [None])[0]
                sql = "SELECT * FROM potholes WHERE 1=1"
                params: list[Any] = []
                if v_type in ("bike", "car"):
                    sql += " AND vehicle_type = ?"
                    params.append(v_type)
                if severity in ("small", "medium", "large"):
                    sql += " AND severity = ?"
                    params.append(severity)
                sql += " ORDER BY id DESC LIMIT 500"
                rows = conn.execute(sql, params).fetchall()
                self._send_json([dict(r) for r in rows])
                return

            if path == "/api/claims":
                rows = conn.execute(
                    """
                    SELECT c.*, r.ride_code, r.vehicle_type, r.vehicle_name, r.reg_number,
                           r.owner_name, r.road_tax_paid, r.city, r.route_name, r.distance_km,
                           r.duration_sec, r.small_count, r.medium_count, r.large_count,
                           r.started_at, r.ended_at
                    FROM claims c
                    JOIN rides r ON r.id = c.ride_id
                    ORDER BY c.id DESC
                    """
                ).fetchall()
                self._send_json([row_to_dict(r) for r in rows])
                return

            if path == "/api/summary":
                totals = conn.execute(
                    """
                    SELECT COUNT(*) AS total_rides,
                           COALESCE(SUM(distance_km), 0) AS total_distance_km,
                           COALESCE(SUM(small_count), 0) AS small_count,
                           COALESCE(SUM(medium_count), 0) AS medium_count,
                           COALESCE(SUM(large_count), 0) AS large_count,
                           COALESCE(SUM(total_fine), 0) AS total_fine
                    FROM rides WHERE status = 'completed'
                    """
                ).fetchone()
                by_type = conn.execute(
                    """
                    SELECT vehicle_type, COUNT(*) AS rides, COALESCE(SUM(total_fine), 0) AS fine,
                           COALESCE(SUM(small_count + medium_count + large_count), 0) AS potholes
                    FROM rides WHERE status = 'completed'
                    GROUP BY vehicle_type
                    """
                ).fetchall()
                tax_sum = conn.execute(
                    "SELECT COALESCE(SUM(road_tax_paid), 0) AS total_tax FROM vehicles"
                ).fetchone()["total_tax"]
                claims_by_status = conn.execute(
                    "SELECT status, COUNT(*) AS count, COALESCE(SUM(total_fine), 0) AS fine FROM claims GROUP BY status"
                ).fetchall()
                self._send_json({
                    "totals": dict(totals),
                    "by_vehicle_type": [dict(r) for r in by_type],
                    "total_road_tax_paid": tax_sum,
                    "claims_by_status": [dict(r) for r in claims_by_status],
                })
                return

            self._send_json({"error": "Endpoint not found"}, 404)
        except (ValueError, TypeError, OverflowError) as err:
            self._send_json({"error": str(err) if type(err)==ValueError else "Invalid input."},400)
        except Exception as exc:
            self._send_json({"error": "Unable to complete request."}, 500)
        finally:
            conn.close()

    # ---------- POST Handlers ----------
    def _handle_api_post(self, path: str) -> None:
        conn = get_db()
        try:
            data = self.data

            if path == "/api/vehicles":
                v_type = data.get("type", "bike")
                if v_type not in FINE_RATES:
                    self._send_json({"error": "Invalid vehicle type (must be 'bike' or 'car')"}, 400)
                    return
                name = str(data.get("name", "")).strip()
                reg_number = str(data.get("reg_number", "")).strip().upper()
                if not name or not reg_number:
                    self._send_json({"error": "Vehicle name and registration number are required"}, 400)
                    return
                owner_name = str(data.get("owner_name", "Citizen Driver")).strip() or "Citizen Driver"
                fuel_type = str(data.get("fuel_type", "Petrol")).strip()
                road_tax_paid = max(0, int(data.get("road_tax_paid", 0)))
                conn_mode = str("Manual").strip()
                connect_now = bool(data.get("connect_now", True))
                with conn:
                    if connect_now:
                        conn.execute("UPDATE vehicles SET is_connected = 0")
                    cur = conn.execute(
                        """
                        INSERT INTO vehicles (name, type, reg_number, owner_name, fuel_type, road_tax_paid, connection_mode, is_connected, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (name, v_type, reg_number, owner_name, fuel_type, road_tax_paid, conn_mode, 1 if connect_now else 0, utc_now()),
                    )
                    vehicle = dict(conn.execute("SELECT * FROM vehicles WHERE id = ?", (cur.lastrowid,)).fetchone())
                self._send_json(vehicle, 201)
                return

            if path.startswith("/api/vehicles/") and path.endswith("/connect"):
                vehicle_id = int(path.split("/")[3])
                conn_mode = "Manual"
                with conn:
                    exists = conn.execute("SELECT * FROM vehicles WHERE id = ?", (vehicle_id,)).fetchone()
                    if not exists:
                        self._send_json({"error": "Vehicle not found"}, 404)
                        return
                    conn.execute("UPDATE vehicles SET is_connected = 0")
                    if conn_mode:
                        conn.execute(
                            "UPDATE vehicles SET is_connected = 1, connection_mode = ? WHERE id = ?",
                            (str(conn_mode), vehicle_id),
                        )
                    else:
                        conn.execute("UPDATE vehicles SET is_connected = 1 WHERE id = ?", (vehicle_id,))
                    vehicle = dict(conn.execute("SELECT * FROM vehicles WHERE id = ?", (vehicle_id,)).fetchone())
                self._send_json(vehicle)
                return

            if path == "/api/rides/start":
                with conn:
                    vehicle = conn.execute("SELECT * FROM vehicles WHERE id=?", (data.get("vehicle_id"),)).fetchone()
                    if not vehicle:
                        raise ValueError("Select a saved vehicle.")
                    v_type=vehicle["type"]
                    data.update(vehicle_name=vehicle["name"],reg_number=vehicle["reg_number"],
                                owner_name=vehicle["owner_name"],road_tax_paid=vehicle["road_tax_paid"])
                    ride_code = "GM-"+secrets.token_hex(6).upper()
                    cur = conn.execute(
                        """
                        INSERT INTO rides (
                            ride_code, vehicle_id, vehicle_type, vehicle_name, reg_number, owner_name,
                            road_tax_paid, city, route_name, status, started_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
                        """,
                        (
                            ride_code,
                            data.get("vehicle_id"),
                            v_type,
                            str(data.get("vehicle_name", "Connected Vehicle")),
                            str(data.get("reg_number", "IN 00 GM 0000")).upper(),
                            str(data.get("owner_name", "Citizen Driver")),
                            max(0, int(data.get("road_tax_paid", 0))),
                            str(data.get("city", "New Delhi")),
                            str(data.get("route_name", "Live GPS Tracking")),
                            utc_now(),
                        ),
                    )
                    ride = row_to_dict(conn.execute("SELECT * FROM rides WHERE id = ?", (cur.lastrowid,)).fetchone())
                self._send_json(ride, 201)
                return

            if path.startswith("/api/rides/") and path.endswith("/potholes"):
                ride_id = int(path.split("/")[3])
                severity = data.get("severity", "small")
                if severity not in ("small", "medium", "large"):
                    self._send_json({"error": "Invalid severity"}, 400)
                    return
                with conn:
                    ride = conn.execute("SELECT * FROM rides WHERE id = ?", (ride_id,)).fetchone()
                    if not ride:
                        self._send_json({"error": "Ride not found"}, 404)
                        return
                    if ride["status"] != "active":
                        return self._send_json({"error":"Ride already ended."},409)
                    if "lat" not in data or "lng" not in data:
                        raise ValueError("Location required.")
                    if ride["route_name"]=="Live Device GPS" and data.get("source") not in ("manual","hotkey","accelerometer"):
                        raise ValueError("Simulation is disabled in GPS mode.")
                    if data.get("source") not in ("manual","hotkey","sensor-sim","accelerometer"):
                        raise ValueError("Invalid observation source.")
                    v_type = ride["vehicle_type"]
                    fine_amount = FINE_RATES[v_type][severity]  # Always verified server-side!
                    lat = float(data.get("lat", 28.6139))
                    lng = float(data.get("lng", 77.2090))
                    g_force = round(float(data.get("g_force", 2.0)), 2)
                    speed_kmh = round(float(data.get("speed_kmh", 0)), 1)
                    road_name = str(data.get("road_name", "Live GPS Segment"))
                    city = str(data.get("city", ride["city"]))
                    source = str(data.get("source", "sensor"))
                    cur = conn.execute(
                        """
                        INSERT INTO potholes (ride_id, vehicle_type, severity, fine_amount, lat, lng, g_force, speed_kmh, road_name, city, source, reported_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (ride_id, v_type, severity, fine_amount, lat, lng, g_force, speed_kmh, road_name, city, source, utc_now()),
                    )
                    totals = compute_ride_totals(conn, ride_id)
                    conn.execute(
                        """
                        UPDATE rides
                        SET small_count = ?, medium_count = ?, large_count = ?, total_fine = ?
                        WHERE id = ?
                        """,
                        (totals["small_count"], totals["medium_count"], totals["large_count"], totals["total_fine"], ride_id),
                    )
                    pothole = dict(conn.execute("SELECT * FROM potholes WHERE id = ?", (cur.lastrowid,)).fetchone())
                    updated_ride = row_to_dict(conn.execute("SELECT * FROM rides WHERE id = ?", (ride_id,)).fetchone())
                self._send_json({"pothole": pothole, "ride": updated_ride}, 201)
                return

            if path.startswith("/api/rides/") and path.endswith("/end"):
                ride_id = int(path.split("/")[3])
                with conn:
                    ride = conn.execute("SELECT * FROM rides WHERE id = ?", (ride_id,)).fetchone()
                    if not ride:
                        self._send_json({"error": "Ride not found"}, 404)
                        return
                    if ride["status"] != "active":
                        return self._send_json({"error":"Ride already ended."},409)
                    totals = compute_ride_totals(conn, ride_id)
                    distance_km = round(max(0.0, float(data.get("distance_km", ride["distance_km"]))), 2)
                    duration_sec = max(0, int(data.get("duration_sec", ride["duration_sec"])))
                    max_speed = round(max(0.0, float(data.get("max_speed_kmh", ride["max_speed_kmh"]))), 1)
                    route_points = data.get("route_points", [])
                    ended_at = utc_now()
                    conn.execute(
                        """
                        UPDATE rides
                        SET status = 'completed', distance_km = ?, duration_sec = ?, max_speed_kmh = ?,
                            small_count = ?, medium_count = ?, large_count = ?, total_fine = ?,
                            route_points = ?, ended_at = ?
                        WHERE id = ?
                        """,
                        (
                            distance_km, duration_sec, max_speed,
                            totals["small_count"], totals["medium_count"], totals["large_count"], totals["total_fine"],
                            json.dumps(route_points), ended_at, ride_id,
                        ),
                    )
                    # Create draft claim receipt automatically if not exists
                    existing_claim = conn.execute("SELECT * FROM claims WHERE ride_id = ?", (ride_id,)).fetchone()
                    if not existing_claim:
                        c_count = conn.execute("SELECT COUNT(*) FROM claims").fetchone()[0]
                        claim_code = "GM-"+secrets.token_hex(6).upper()
                        authority_code = data.get("authority_code", "PWD")
                        if authority_code not in AUTHORITIES:
                            authority_code = "PWD"
                        history = [
                            {"status": "draft", "label": "Receipt Generated", "time": ended_at}
                        ]
                        total_potholes = totals["small_count"] + totals["medium_count"] + totals["large_count"]
                        conn.execute(
                            """
                            INSERT INTO claims (claim_id, ride_id, authority_code, authority_name, status, total_potholes, total_fine, status_history, updated_at)
                            VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?)
                            """,
                            (
                                claim_code, ride_id, authority_code, AUTHORITIES[authority_code]["name"],
                                total_potholes, totals["total_fine"], json.dumps(history), ended_at,
                            ),
                        )
                    updated_ride = row_to_dict(conn.execute("SELECT * FROM rides WHERE id = ?", (ride_id,)).fetchone())
                    potholes = [
                        dict(p)
                        for p in conn.execute("SELECT * FROM potholes WHERE ride_id = ? ORDER BY id ASC", (ride_id,)).fetchall()
                    ]
                    claim = row_to_dict(conn.execute("SELECT * FROM claims WHERE ride_id = ?", (ride_id,)).fetchone())
                self._send_json({"ride": updated_ride, "potholes": potholes, "claim": claim})
                return

            if path == "/api/claims/submit":
                ride_id = int(data.get("ride_id", 0))
                authority_code = data.get("authority_code","PWD")
                notes = str(data.get("notes", "")).strip()
                evidence_name = data.get("evidence_photo_name")
                now = utc_now()
                with conn:
                    ride = conn.execute("SELECT * FROM rides WHERE id = ?", (ride_id,)).fetchone()
                    if not ride:
                        self._send_json({"error": "Ride not found"}, 404)
                        return
                    claim = conn.execute("SELECT * FROM claims WHERE ride_id = ?", (ride_id,)).fetchone()
                    if not claim:
                        self._send_json({"error": "Claim receipt not found for ride"}, 404)
                        return
                    history = json.loads(claim["status_history"] or "[]")
                    history.append({"status":"saved","label":"Saved locally","time":now})
                    total_potholes = ride["small_count"] + ride["medium_count"] + ride["large_count"]
                    conn.execute(
                        """
                        UPDATE claims
                        SET authority_code = ?, authority_name = ?, status = 'saved',
                            total_potholes = ?, total_fine = ?, notes = ?,
                            evidence_photo_name = ?, status_history = ?,
                            updated_at = ?
                        WHERE ride_id = ?
                        """,
                        (
                            authority_code, AUTHORITIES[authority_code]["name"],
                            total_potholes, ride["total_fine"], notes,
                            evidence_name, json.dumps(history), now, ride_id,
                        ),
                    )
                    updated_claim = row_to_dict(conn.execute("SELECT * FROM claims WHERE ride_id = ?", (ride_id,)).fetchone())
                self._send_json(updated_claim)
                return



            self._send_json({"error": "Endpoint not found"}, 404)
        except sqlite3.IntegrityError as exc:
            self._send_json({"error": "Duplicate or invalid entry"}, 409)
        except (ValueError, TypeError, OverflowError) as err:
            self._send_json({"error": str(err) if type(err)==ValueError else "Invalid input."},400)
        except Exception as exc:
            self._send_json({"error": "Unable to complete request."}, 500)
        finally:
            conn.close()


    def _handle_api_delete(self, path: str) -> None:
        conn = get_db()
        try:
            if path.startswith("/api/vehicles/") and path.count("/") == 3:
                vehicle_id = int(path.split("/")[3])
                with conn:
                    conn.execute("DELETE FROM vehicles WHERE id = ?", (vehicle_id,))
                self._send_json({"deleted": True})
                return
            if path.startswith("/api/rides/") and path.count("/") == 3:
                ride_id = int(path.split("/")[3])
                with conn:
                    conn.execute("DELETE FROM rides WHERE id = ?", (ride_id,))
                self._send_json({"deleted": True})
                return
            self._send_json({"error": "Endpoint not found"}, 404)
        except (ValueError, TypeError, OverflowError) as err:
            self._send_json({"error": str(err) if type(err)==ValueError else "Invalid input."},400)
        except Exception as exc:
            self._send_json({"error": "Unable to complete request."}, 500)
        finally:
            conn.close()


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), GoverMateHandler)
    print(f"GoverMate 2.0.0  http://127.0.0.1:{PORT}",flush=True)
    print("=" * 60)
    if "--open" in sys.argv:
        import webbrowser
        webbrowser.open(f"http://127.0.0.1:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down GoverMate server...")
        server.server_close()


if __name__ == "__main__":
    main()
