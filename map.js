/**
 * GoverMate Live GPS Map Manager.
 * Uses official OpenStreetMap tiles (100% FREE, NO API KEY REQUIRED)
 * with automatic offline Canvas road-grid fallback if internet is unavailable.
 */

import { SEVERITY_META, formatINR, formatCoords } from "./config.js";

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export class GoverMateMap {
  constructor(containerId, options = {}) {
    this.containerId = containerId;
    this.options = options;
    this.map = null;
    this.vehicleMarker = null;
    this.routeLine = null;
    this.plannedLine = null;
    this.potholeLayer = null;
    this.mode = "leaflet"; // 'leaflet' or 'canvas'
    this.routePoints = [];
    this.plannedWaypoints = [];
    this.potholes = [];
    this.currentPos = [28.6225, 77.2245];
    this.vehicleType = "bike";
    this.fallbackCanvas = null;
    this.isDarkTiles = Boolean(options.dark);
  }

  init(center = [28.6225, 77.2245], zoom = 14) {
    this.currentPos = center;
    const container = document.getElementById(this.containerId);
    if (!container) return;

    if (typeof window.L !== "undefined" && !this.map) {
      try {
        container.innerHTML = "";
        this.map = window.L.map(this.containerId, {
          center,
          zoom,
          zoomControl: true,
          attributionControl: true,
        });
        if (this.map.attributionControl) {
          this.map.attributionControl.setPrefix(false);
        }

        // Standard OpenStreetMap raster tiles — zero API key required
        this.tileLayer = window.L.tileLayer(OSM_TILE_URL, {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap contributors",
          className: this.isDarkTiles ? "gm-osm-dark" : "",
        }).addTo(this.map);

        let tileErrors = 0;
        this.tileLayer.on("tileerror", () => {
          tileErrors++;
          if (tileErrors >= 6 && this.mode === "leaflet") {
            container.classList.add("map-grid-fallback");
          }
        });

        this.plannedLine = window.L.polyline([], {
          color: "#1E3A5F",
          weight: 3,
          opacity: 0.55,
          dashArray: "6 8",
        }).addTo(this.map);

        this.routeLine = window.L.polyline([], {
          color: "#1B7F4E",
          weight: 5,
          opacity: 0.92,
        }).addTo(this.map);

        this.potholeLayer = window.L.layerGroup().addTo(this.map);
        this.mode = "leaflet";
        setTimeout(() => this.map && this.map.invalidateSize(), 150);
        return;
      } catch {}
    }

    this._initCanvasFallback(container);
  }

  _initCanvasFallback(container) {
    this.mode = "canvas";
    container.innerHTML = "";
    const canvas = document.createElement("canvas");
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.appendChild(canvas);
    this.fallbackCanvas = canvas;
    this._renderCanvas();
  }

  setTheme(isDark) {
    this.isDarkTiles = Boolean(isDark);
    if (this.map && this.tileLayer) {
      const tileContainer = this.tileLayer.getContainer();
      if (tileContainer) {
        tileContainer.classList.toggle("gm-osm-dark", this.isDarkTiles);
      }
      if (this.plannedLine) {
        this.plannedLine.setStyle({ color: this.isDarkTiles ? "#60a5fa" : "#1E3A5F" });
      }
    } else if (this.mode === "canvas") {
      this._renderCanvas();
    }
  }

  invalidate() {
    if (this.map) {
      setTimeout(() => this.map && this.map.invalidateSize(), 120);
    } else if (this.mode === "canvas") {
      this._renderCanvas();
    }
  }

  setPlannedRoute(waypoints) {
    this.plannedWaypoints = waypoints || [];
    if (this.map && this.plannedLine) {
      this.plannedLine.setLatLngs(this.plannedWaypoints);
      if (this.plannedWaypoints.length > 1) {
        this.map.fitBounds(window.L.latLngBounds(this.plannedWaypoints), { padding: [36, 36] });
      }
    } else if (this.mode === "canvas") {
      this._renderCanvas();
    }
  }

  setRoutePoints(points) {
    this.routePoints = points || [];
    if (this.map && this.routeLine) {
      this.routeLine.setLatLngs(this.routePoints);
    } else if (this.mode === "canvas") {
      this._renderCanvas();
    }
  }

  updateVehicle(lat, lng, vehicleType = "bike", pan = true) {
    this.currentPos = [lat, lng];
    this.vehicleType = vehicleType;

    if (this.map && typeof window.L !== "undefined") {
      const iconHtml =
        vehicleType === "car"
          ? `<div class="veh-pin car">🚗</div>`
          : `<div class="veh-pin bike">🏍️</div>`;
      const icon = window.L.divIcon({
        className: "veh-pin-wrap",
        html: iconHtml,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      if (!this.vehicleMarker) {
        this.vehicleMarker = window.L.marker([lat, lng], { icon, zIndexOffset: 1000 }).addTo(this.map);
      } else {
        this.vehicleMarker.setLatLng([lat, lng]);
        this.vehicleMarker.setIcon(icon);
      }
      if (pan) this.map.panTo([lat, lng], { animate: true, duration: 0.45 });
    } else if (this.mode === "canvas") {
      this._renderCanvas();
    }
  }

  setPotholes(potholes, fitToMarkers = false) {
    this.potholes = potholes || [];
    if (this.map && this.potholeLayer && typeof window.L !== "undefined") {
      this.potholeLayer.clearLayers();
      const bounds = [];
      this.potholes.forEach((p) => {
        const meta = SEVERITY_META[p.severity] || SEVERITY_META.small;
        const radius = p.severity === "large" ? 11 : p.severity === "medium" ? 8.5 : 6.5;
        const marker = window.L.circleMarker([p.lat, p.lng], {
          radius,
          color: "#ffffff",
          weight: 2,
          fillColor: meta.color,
          fillOpacity: 0.94,
        });
        marker.bindPopup(`
          <div class="map-popup">
            <strong style="color:${meta.color}">${meta.label} (${meta.hiLabel})</strong>
            <div class="mp-fine">${formatINR(p.fine_amount)} · ${p.vehicle_type.toUpperCase()}</div>
            <div class="mp-meta">${p.road_name || "Road segment"}</div>
            <div class="mp-meta">GPS: ${formatCoords(p.lat, p.lng)}</div>
            <div class="mp-meta">Impact: ${p.g_force?p.g_force+"G":"unmeasured"} · Speed: ${p.speed_kmh} km/h</div>
          </div>
        `);
        marker.addTo(this.potholeLayer);
        bounds.push([p.lat, p.lng]);
      });
      if (fitToMarkers && bounds.length > 0) {
        this.map.fitBounds(window.L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 15 });
      }
    } else if (this.mode === "canvas") {
      this._renderCanvas();
    }
  }

  addPothole(p) {
    this.potholes.push(p);
    this.setPotholes(this.potholes, false);
  }

  clearRideOverlays() {
    this.routePoints = [];
    this.potholes = [];
    if (this.routeLine) this.routeLine.setLatLngs([]);
    if (this.potholeLayer) this.potholeLayer.clearLayers();
    if (this.mode === "canvas") this._renderCanvas();
  }

  _renderCanvas() {
    const canvas = this.fallbackCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = this.isDarkTiles ? "#151b23" : "#efede7";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = this.isDarkTiles ? "rgba(255,255,255,0.07)" : "rgba(30,58,95,0.08)";
    ctx.lineWidth = dpr;
    const step = 38 * dpr;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const allPts = [
      ...this.plannedWaypoints,
      ...this.routePoints,
      ...this.potholes.map((p) => [p.lat, p.lng]),
      this.currentPos,
    ].filter((pt) => pt && pt.length === 2);

    if (allPts.length === 0) return;
    let minLat = Math.min(...allPts.map((p) => p[0]));
    let maxLat = Math.max(...allPts.map((p) => p[0]));
    let minLng = Math.min(...allPts.map((p) => p[1]));
    let maxLng = Math.max(...allPts.map((p) => p[1]));
    const padLat = Math.max(0.005, (maxLat - minLat) * 0.2);
    const padLng = Math.max(0.005, (maxLng - minLng) * 0.2);
    minLat -= padLat;
    maxLat += padLat;
    minLng -= padLng;
    maxLng += padLng;

    const toXY = (lat, lng) => [
      ((lng - minLng) / (maxLng - minLng)) * w,
      h - ((lat - minLat) / (maxLat - minLat)) * h,
    ];

    if (this.plannedWaypoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = this.isDarkTiles ? "rgba(96,165,250,0.55)" : "rgba(30,58,95,0.45)";
      ctx.lineWidth = 3 * dpr;
      ctx.setLineDash([8 * dpr, 8 * dpr]);
      ctx.beginPath();
      this.plannedWaypoints.forEach((pt, i) => {
        const [x, y] = toXY(pt[0], pt[1]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    if (this.routePoints.length > 1) {
      ctx.strokeStyle = "#1B7F4E";
      ctx.lineWidth = 4.5 * dpr;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      this.routePoints.forEach((pt, i) => {
        const [x, y] = toXY(pt[0], pt[1]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    this.potholes.forEach((p) => {
      const [x, y] = toXY(p.lat, p.lng);
      const meta = SEVERITY_META[p.severity] || SEVERITY_META.small;
      const r = (p.severity === "large" ? 9 : p.severity === "medium" ? 7 : 5.5) * dpr;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();
    });

    const [vx, vy] = toXY(this.currentPos[0], this.currentPos[1]);
    ctx.fillStyle = "rgba(27,127,78,0.22)";
    ctx.beginPath();
    ctx.arc(vx, vy, 15 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1B7F4E";
    ctx.beginPath();
    ctx.arc(vx, vy, 6.5 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2 * dpr;
    ctx.stroke();

    ctx.fillStyle = this.isDarkTiles ? "#9aa5b1" : "#4a5568";
    ctx.font = `${11 * dpr}px system-ui, sans-serif`;
    ctx.fillText("Offline Road Map · No API Key Needed", 12 * dpr, h - 12 * dpr);
  }
}
