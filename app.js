/**
 * GoverMate Main Application Controller
 * Works seamlessly across Mobile, Laptop/Desktop, and Car Infotainment Display.
 */

import {
  FINE_RATES,
  SEVERITY_META,
  DEMO_ROUTES,
  CLAIM_STAGES,
  formatINR,
  formatDuration,
  formatDateTime,
  formatCoords,
  getFineFor,
} from "./config.js";
import { api } from "./api.js";
import { GoverMateMap } from "./map.js";
import {
  AlertEngine,
  WaveformMonitor,
  MotionDetector,
  haversineKm,
  interpolateWaypoints,
  randomGForceFor,
  getDemoRoadName,
} from "./sensors.js";
import {
  buildReceiptHTML,
  buildClaimSummaryText,
  buildMailtoHref,
  exportReceiptJSON,
  exportReceiptCSV,
} from "./receipt.js";
import {
  renderSeverityBarChart,
  renderVehicleComparison,

} from "./charts.js";

const state = {
  vehicles: [],
  activeVehicle: null,
  activeTab: "drive",
  city: "New Delhi",
  gpsMode: "demo", // 'demo' | 'real'
  autoSim: false,
  carMode: false,

  // Active ride telemetry
  activeRide: null,
  ridePotholes: [],
  routePoints: [],
  distanceKm: 0,
  durationSec: 0,
  speedKmh: 0,
  maxSpeedKmh: 0,
  simProgress: 0,
  currentPos: [28.6315, 77.2167],
  currentRoad: "Outer Circle, Connaught Place",
  timerId: null,
  geoWatchId: null,
  autoSimCooldown: 0,
  wakeLock: null,

  // Receipt modal
  currentReceipt: null, // { ride, potholes, claim }
  uploadedPhotoName: null,

  // Lists
  claims: [],
  cityPotholes: [],
};

const alertEngine = new AlertEngine();
const waveform = new WaveformMonitor(null);
const driveMap = new GoverMateMap("drive-map", { dark: false });
const cityMap = new GoverMateMap("city-map", { dark: false });
const carHudMap = new GoverMateMap("car-hud-map", { dark: true });
let motionDetector = null;

function $(id) {
  return document.getElementById(id);
}

function toast(message, type = "ok") {
  const stack = $("toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
}

function populateCitySelect() {
  const select = $("city-select");
  if (!select) return;
  const groups = {};
  Object.values(DEMO_ROUTES).forEach((route) => {
    const grp = route.state || "India";
    if (!groups[grp]) groups[grp] = [];
    groups[grp].push(route);
  });
  select.innerHTML = Object.entries(groups)
    .map(
      ([stateName, list]) => `
        <optgroup label="${stateName}">
          ${list
            .map(
              (r) =>
                `<option value="${r.city}" ${r.city === state.city ? "selected" : ""}>${r.city} (${r.name})</option>`
            )
            .join("")}
        </optgroup>
      `
    )
    .join("");
}

async function init() {
  registerServiceWorker();
  await api.signIn();
  $("logout").onclick=()=>state.activeRide ? toast("End your ride first.","warn") : api.exit();
  $("erase").onclick=()=>{
    if(state.activeRide)return toast("End your ride first.","warn");
    if(confirm("Permanently delete this profile, all vehicles, routes and reports?"))api.exit(true);
  };
  window.addEventListener("beforeunload",e=>{if(state.activeRide){e.preventDefault();e.returnValue=""}});
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
  populateCitySelect();

  // Default is warm daylight civic theme; optional Matte Asphalt dark mode
  if (localStorage.getItem("gm_theme") === "dark") {
    document.body.classList.add("dark-theme");
    $("btn-theme-toggle").textContent = "☀️";
    driveMap.isDarkTiles = true;
    cityMap.isDarkTiles = true;
  } else {
    $("btn-theme-toggle").textContent = "🌙";
  }

  // Health check
  const health = await api.getHealth();
  const pill = $("backend-status");
  if (health.ok) {
    pill.innerHTML = `<span class="pulse-dot"></span> SQLite API Live`;
    $("lan-url-text").textContent = health.lan_url || location.origin;
  } else {
    pill.innerHTML = `<span class="pulse-dot" style="background:#f59e0b"></span> Offline PWA Mode`;
    $("lan-url-text").textContent = location.origin;
  }

  // Init waveform
  waveform.attach($("waveform-canvas"));
  waveform.start();

  // Init accelerometer detector
  motionDetector = new MotionDetector((severity, gForce, source) => {
    if (!state.activeRide || state.gpsMode!=="real") return;
    recordPothole(severity, { gForce, source });
  });

  // Recover recorded events after an interrupted ride without inventing distance.
  for(const r of await api.getRides()){
    if(r.status==="active" && confirm("Unfinished ride found. Save its recorded events as a partial report? Unsaved route and duration cannot be recovered. Cancel leaves it open.")){
      await api.endRide(r.id,{});
      await api.submitClaim({ride_id:r.id,notes:"Partial report after interruption. Distance and duration unavailable.",authority_code:"PWD"});
    }
  }
  // Load vehicles
  await refreshVehicles();

  // Init primary drive map
  const route = DEMO_ROUTES[state.city];
  state.currentPos = [...route.waypoints[0]];
  state.currentRoad = route.roads[0];
  driveMap.init(route.center, 14);
  driveMap.setPlannedRoute(route.waypoints);
  driveMap.updateVehicle(state.currentPos[0], state.currentPos[1], state.activeVehicle?.type || "bike", false);

  bindEvents();
  updateFineRateUI();
  updateRideTelemetryUI();
  startCarClock();
  if(!state.activeVehicle)switchTab("connect");

  // Preload claims & analytics in background
  refreshClaims();
  refreshAnalytics();
}

/* ==================== VEHICLES ==================== */
async function refreshVehicles() {
  state.vehicles = await api.getVehicles();
  state.activeVehicle = state.vehicles.find((v) => v.is_connected) || state.vehicles[0] || null;
  renderConnectedChip();
  renderVehiclesList();
  updateFineRateUI();
}

function renderConnectedChip() {
  const chip = $("connected-chip-text");
  const hudVeh = $("car-hud-vehicle");
  const hudMeta = $("car-hud-meta");
  if (!state.activeVehicle) {
    chip.textContent = "No vehicle connected";
    if (hudVeh) hudVeh.textContent = "No Vehicle";
    return;
  }
  const v = state.activeVehicle;
  const icon = v.type === "car" ? "🚗" : "🏍️";
  const shortType = v.type === "car" ? "Car" : "Bike";
  chip.textContent = `${icon} ${v.name} · ${shortType} (${v.reg_number})`;
  if (hudVeh) hudVeh.textContent = `${icon} ${v.name}`;
  const r = FINE_RATES[v.type];
  if (hudMeta) hudMeta.textContent = `${v.reg_number} · ${v.connection_mode} · ${r.small}/${r.medium}/${r.large}`;
}

function renderVehiclesList() {
  const el = $("vehicles-list");
  if (!el) return;
  if (!state.vehicles.length) {
    el.innerHTML = `<div class="empty-mini">No vehicles saved yet. Add your bike or car to begin.</div>`;
    return;
  }
  el.innerHTML = state.vehicles
    .map((v) => {
      const connected = Boolean(v.is_connected);
      const r = FINE_RATES[v.type];
      return `
        <div class="veh-card ${connected ? "connected" : ""}">
          <div class="veh-info">
            <div class="veh-ico">${v.type === "car" ? "🚗" : "🏍️"}</div>
            <div>
              <div class="veh-name">${v.name}</div>
              <div class="veh-meta mono">${v.reg_number} · ${v.fuel_type}</div>
              <div class="veh-meta">Points: ${r.small} / ${r.medium} / ${r.large} · ${v.connection_mode}</div>
            </div>
          </div>
          <div class="veh-actions">
            ${
              connected
                ? `<span class="badge-soft">✓ Connected</span>`
                : `<button class="btn btn-sm btn-primary" data-connect-id="${v.id}">Connect</button>`
            }
            ${
              state.vehicles.length > 1
                ? `<button class="icon-btn" title="Delete vehicle" data-delete-veh="${v.id}" style="width:32px;height:32px;font-size:0.85rem;">🗑</button>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");

  el.querySelectorAll("[data-connect-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (state.activeRide) {
        toast("End the active ride before switching vehicles.", "warn");
        return;
      }
      const id = Number(btn.dataset.connectId);
      const v = await api.connectVehicle(id);
      await refreshVehicles();
      driveMap.updateVehicle(state.currentPos[0], state.currentPos[1], v.type, false);
      carHudMap.updateVehicle(state.currentPos[0], state.currentPos[1], v.type, false);
      toast(`Connected ${v.name} (${FINE_RATES[v.type].shortLabel} points)`);
    });
  });

  el.querySelectorAll("[data-delete-veh]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if(starting || state.activeRide || !confirm("Remove this vehicle profile? Ride reports stay saved."))return;
      const id = Number(btn.dataset.deleteVeh);
      await api.deleteVehicle(id);
      await refreshVehicles();
      toast("Vehicle removed.");
    });
  });
}

function updateFineRateUI() {
  const vType = state.activeVehicle?.type || "bike";
  const r = FINE_RATES[vType];
  $("active-rate-badge").textContent = `${r.shortLabel} Points`;
  $("kpi-vehicle-rates").textContent = `${r.shortLabel}: ${r.small} / ${r.medium} / ${r.large}`;
  $("rate-small").textContent = formatINR(r.small);
  $("rate-medium").textContent = formatINR(r.medium);
  $("rate-large").textContent = formatINR(r.large);
  $("chp-rate-s").textContent = formatINR(r.small);
  $("chp-rate-m").textContent = formatINR(r.medium);
  $("chp-rate-l").textContent = formatINR(r.large);
}

/* ==================== LIVE RIDE ENGINE ==================== */
let starting=false,ending=false,lastFix=0,pending=Promise.resolve();
async function startRide(){
  if(starting||ending||state.activeRide)return;
  starting=true;
  try{await beginRide()}finally{starting=false}
}
async function beginRide() {
  if (state.activeRide) return;
  if (!state.activeVehicle) {
    toast("Please connect a Bike or Car first!", "warn");
    switchTab("connect");
    return;
  }

  const route = DEMO_ROUTES[state.city] || DEMO_ROUTES["New Delhi"];
  let fix;
  if(state.gpsMode==="real"){
    if(!window.isSecureContext||!navigator.geolocation)return toast("GPS requires HTTPS or localhost and location access.","warn");
    try{
      fix=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:12000,maximumAge:0}));
      if(fix.coords.accuracy>60)throw Error();
    }catch{return toast("No reliable location. Allow location access and retry outdoors.","warn")}
  }
  const ride = await api.startRide({
    vehicle_id: state.activeVehicle.id,
    vehicle_type: state.activeVehicle.type,
    vehicle_name: state.activeVehicle.name,
    reg_number: state.activeVehicle.reg_number,
    owner_name: state.activeVehicle.owner_name,
    road_tax_paid: state.activeVehicle.road_tax_paid,
    city: fix ? "Device GPS" : "Demo · "+state.city,
    route_name: state.gpsMode === "real" ? "Live Device GPS" : route.name,
  });

  state.activeRide = ride;
  state.ridePotholes = [];
  state.routePoints = [];
  state.distanceKm = 0;
  state.durationSec = 0;
  state.speedKmh = 0;
  state.maxSpeedKmh = 0;
  state.simProgress = 0;
  state.autoSimCooldown = 5;

  driveMap.clearRideOverlays();
  carHudMap.clearRideOverlays();

  if (state.gpsMode === "demo") {
    state.currentPos = [...route.waypoints[0]];
    state.currentRoad = route.roads[0];
    state.routePoints.push([...state.currentPos]);
    driveMap.setPlannedRoute(route.waypoints);
    carHudMap.setPlannedRoute(route.waypoints);
    driveMap.updateVehicle(state.currentPos[0], state.currentPos[1], state.activeVehicle.type, true);
    carHudMap.updateVehicle(state.currentPos[0], state.currentPos[1], state.activeVehicle.type, true);
  } else {
    startRealGPS(fix);
  }

  state.timerId = setInterval(onRideTick, 1000);
  toggleRideButtons(true);
  renderLiveFeed();
  updateRideTelemetryUI();
  toast(fix?"GPS tracking started.":"Demo ride started. Simulated route only.");
}

function startRealGPS(first) {
  const id=state.activeRide.id;
  function update(pos){
      if(state.activeRide?.id!==id||ending||pos.coords.accuracy>60)return;
      lastFix=pos.timestamp;
      const { latitude, longitude, speed } = pos.coords;
      const prev = state.routePoints[state.routePoints.length - 1];
      if (prev) {
        state.distanceKm += haversineKm(prev[0], prev[1], latitude, longitude);
      }
      state.currentPos = [latitude, longitude];
      state.currentRoad = `Live GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
      state.speedKmh = speed != null ? Math.max(0, speed * 3.6) : 0;
      state.maxSpeedKmh = Math.max(state.maxSpeedKmh, state.speedKmh);
      state.routePoints.push([latitude, longitude]);
      driveMap.setRoutePoints(state.routePoints);
      driveMap.updateVehicle(latitude, longitude, state.activeVehicle.type, true);
      carHudMap.setRoutePoints(state.routePoints);
      carHudMap.updateVehicle(latitude, longitude, state.activeVehicle.type, true);
  }
  driveMap.setPlannedRoute([]);
  carHudMap.setPlannedRoute([]);
  if(first)update(first);
  state.geoWatchId=navigator.geolocation.watchPosition(update,()=>{
      if(state.activeRide?.id!==id)return;
      lastFix=0;
      toast("Location lost. Logging paused until GPS returns.","warn");
    },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
  );
}

function onRideTick() {
  if (!state.activeRide) return;
  state.durationSec += 1;

  if (state.gpsMode === "demo") {
    const route = DEMO_ROUTES[state.city] || DEMO_ROUTES["New Delhi"];
    state.simProgress = Math.min(0.999, state.simProgress + 0.011);
    const pt = interpolateWaypoints(route.waypoints, state.simProgress);
    const prev = state.routePoints[state.routePoints.length - 1];
    if (prev) {
      state.distanceKm += haversineKm(prev[0], prev[1], pt.lat, pt.lng);
    }
    state.currentPos = [pt.lat, pt.lng];
    state.currentRoad = getDemoRoadName(state.city, state.simProgress);
    const baseSpeed = state.activeRide.vehicle_type === "car" ? 44 : 35;
    state.speedKmh = Number((baseSpeed + Math.sin(state.durationSec * 0.45) * 9 + Math.random() * 4).toFixed(1));
    state.maxSpeedKmh = Math.max(state.maxSpeedKmh, state.speedKmh);

    state.routePoints.push([pt.lat, pt.lng]);
    driveMap.setRoutePoints(state.routePoints);
    driveMap.updateVehicle(pt.lat, pt.lng, state.activeRide.vehicle_type, true);
    carHudMap.setRoutePoints(state.routePoints);
    carHudMap.updateVehicle(pt.lat, pt.lng, state.activeRide.vehicle_type, true);

    if (state.simProgress >= 0.995) {
      state.simProgress = 0; // loop route seamlessly until user ends ride
    }
  }

  // Optional auto road-bump simulation during demo ride
  if (state.gpsMode==="demo" && state.autoSim) {
    state.autoSimCooldown -= 1;
    if (state.autoSimCooldown <= 0) {
      const roll = Math.random();
      const sev = roll < 0.52 ? "small" : roll < 0.84 ? "medium" : "large";
      recordPothole(sev, { source: "sensor-sim" });
      state.autoSimCooldown = 6 + Math.floor(Math.random() * 6);
    }
  }

  updateRideTelemetryUI();
}

function recordPothole(severity,opts={}){
  if(ending||starting)return;
  if(!state.activeRide)return toast("Start a ride first.","warn");
  if(state.gpsMode==="real" && (opts.source==="sensor-sim"||Date.now()-lastFix>15000))
    return toast("Waiting for a fresh GPS fix.","warn");
  const sample={pos:[...state.currentPos],speed:state.speedKmh,road:state.currentRoad};
  pending=pending.then(()=>saveEvent(severity,opts,sample)).catch(err=>toast("Observation not saved. "+err.message,"danger"));
  return pending;
}
async function saveEvent(severity,opts,sample){
  const gForce = opts.gForce ?? (state.gpsMode==="demo" ? randomGForceFor(severity):0);
  const fineExpected = getFineFor(state.activeRide.vehicle_type, severity);
  const meta = SEVERITY_META[severity];

  const { pothole, ride } = await api.logPothole(state.activeRide.id, {
    severity,
    lat: sample.pos[0],
    lng: sample.pos[1],
    g_force:gForce,
    speed_kmh:sample.speed,
    road_name:state.gpsMode==="demo"?"Demo · "+sample.road:sample.road,
    city:state.activeRide.city,
    source: opts.source || "manual",
  });

  state.activeRide = ride;
  state.ridePotholes.unshift(pothole);

  // Spike waveform + audio + map marker
  waveform.triggerSpike(gForce, meta.color);
  $("live-g-readout").textContent = gForce ? `${gForce.toFixed(2)} G` : "Unmeasured";
  $("live-g-readout").style.color = meta.color;
  setTimeout(() => {
    $("live-g-readout").textContent = "—";
    $("live-g-readout").style.color = "";
  }, 1500);

  driveMap.addPothole(pothole);
  carHudMap.addPothole(pothole);

  alertEngine.playImpact(
    severity,
    FINE_RATES[ride.vehicle_type].shortLabel,
    pothole.fine_amount || fineExpected
  );

  renderLiveFeed();
  updateRideTelemetryUI();

  toast(
    `${meta.label} · +${formatINR(pothole.fine_amount)}`,
    severity === "large" ? "danger" : "warn"
  );
}

async function endRide(){
  if(ending||!state.activeRide)return;
  ending=true;
  try{await pending;await finishRide()}
  catch(err){
    if(state.activeRide){
      state.timerId=setInterval(onRideTick,1000);
      if(state.gpsMode==="real")startRealGPS(null);
    }
    throw err;
  }finally{ending=false}
}
async function finishRide() {
  if (!state.activeRide) return;
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  if (state.geoWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(state.geoWatchId);
    state.geoWatchId = null;
  }

  const finishedId = state.activeRide.id;
  const result = await api.endRide(finishedId, {
    distance_km: Number(state.distanceKm.toFixed(2)),
    duration_sec: state.durationSec,
    max_speed_kmh: Number(state.maxSpeedKmh.toFixed(1)),
    route_points: state.routePoints,
    authority_code: state.city === "New Delhi" ? "PWD" : "MUNICIPAL",
  });

  state.activeRide = null;
  motionDetector.disable();
  $("btn-accel-toggle").textContent="Phone Sensor";
  state.speedKmh = 0;
  toggleRideButtons(false);
  updateRideTelemetryUI();

  // Exit Car HUD automatically so user can review & send receipt clearly
  if (state.carMode) toggleCarMode(false);

  openReceiptModal(result.ride, result.potholes, result.claim);
  await Promise.all([refreshClaims(), refreshAnalytics()]);
  toast(`Ride ended! Receipt ${result.claim.claim_id} generated (${formatINR(result.ride.total_fine)}).`);
}

function toggleRideButtons(isLive) {
  $("btn-start-ride").classList.toggle("hidden", isLive);
  $("btn-end-ride").classList.toggle("hidden", !isLive);
  $("car-btn-start").classList.toggle("hidden", isLive);
  $("car-btn-end").classList.toggle("hidden", !isLive);
  $("live-banner").classList.toggle("hidden", !isLive);
  $("city-select").disabled=isLive||state.gpsMode==="real";
}

function updateRideTelemetryUI() {
  const r = state.activeRide;
  const totalFine = r?.total_fine || 0;
  const s = r?.small_count || 0;
  const m = r?.medium_count || 0;
  const l = r?.large_count || 0;
  const count = s + m + l;

  $("kpi-total-fine").textContent = formatINR(totalFine);
  $("kpi-pothole-count").textContent = String(count);
  $("kpi-sml-breakdown").textContent = `S:${s} · M:${m} · L:${l}`;
  $("kpi-speed").textContent = String(Math.round(state.speedKmh));
  $("kpi-distance").textContent = state.distanceKm.toFixed(2);
  $("kpi-duration").textContent = formatDuration(state.durationSec);
  $("kpi-gps").textContent=state.gpsMode==="real" && (!r||Date.now()-lastFix>15000)?"No fix":formatCoords(...state.currentPos);
  $("kpi-road-name").textContent = state.currentRoad;
  $("banner-stats").textContent = `${formatDuration(state.durationSec)} · ${state.distanceKm.toFixed(2)} km · ${formatINR(totalFine)}`;

  // Car HUD sync
  $("chm-speed").textContent = String(Math.round(state.speedKmh));
  $("chm-fine").textContent = formatINR(totalFine);
  $("chm-count").textContent = String(count);
  $("chm-time").textContent = formatDuration(state.durationSec);
  $("chm-dist").textContent = state.distanceKm.toFixed(1);
  $("car-hud-road").textContent = r ? `📍 ${state.currentRoad}` : "Ready · Press Start Ride";
}

function renderLiveFeed() {
  const el = $("live-feed");
  $("feed-count").textContent = `${state.ridePotholes.length} events`;
  if (!state.ridePotholes.length) {
    el.innerHTML = `<div class="empty-mini">Start a ride and hit or tap a pothole to begin live tracking.</div>`;
    return;
  }
  el.innerHTML = state.ridePotholes
    .slice(0, 30)
    .map((p) => {
      const meta = SEVERITY_META[p.severity] || SEVERITY_META.small;
      return `
        <div class="feed-item">
          <div class="feed-left">
            <span class="sev-dot" style="background:${meta.color}"></span>
            <div style="min-width:0">
              <div class="feed-title">${meta.label} <span class="muted tiny">(${p.g_force?p.g_force+"G":"unmeasured"})</span></div>
              <div class="feed-meta">${p.road_name} · ${formatCoords(p.lat, p.lng)}</div>
            </div>
          </div>
          <div class="feed-fine mono" style="color:${meta.color}">${formatINR(p.fine_amount)}</div>
        </div>
      `;
    })
    .join("");
}

/* ==================== CITY LIVE TRACKING MAP ==================== */
async function refreshCityMap() {
  const vType = $("map-filter-vehicle").value;
  const sev = $("map-filter-severity").value;
  state.cityPotholes = await api.getPotholes({ vehicle_type: vType, severity: sev });

  if (!cityMap.map && cityMap.mode !== "canvas") {
    cityMap.init([22.5, 77.2], 5);
  }
  cityMap.invalidate();
  cityMap.setPotholes(state.cityPotholes, true);

  $("city-map-count").textContent = `${state.cityPotholes.length} pins`;
  const list = $("city-pothole-list");
  if (!state.cityPotholes.length) {
    list.innerHTML = `<div class="empty-mini">No potholes match the selected filters.</div>`;
    return;
  }
  list.innerHTML = state.cityPotholes
    .map((p) => {
      const meta = SEVERITY_META[p.severity] || SEVERITY_META.small;
      return `
        <div class="feed-item" style="cursor:pointer" data-pan-lat="${p.lat}" data-pan-lng="${p.lng}">
          <div class="feed-left">
            <span class="sev-dot" style="background:${meta.color}"></span>
            <div style="min-width:0">
              <div class="feed-title">${meta.label} · ${p.vehicle_type.toUpperCase()}</div>
              <div class="feed-meta">${p.city} — ${p.road_name}</div>
              <div class="feed-meta mono">${formatCoords(p.lat, p.lng)} · ${p.g_force?p.g_force+"G":"unmeasured"}</div>
            </div>
          </div>
          <div class="feed-fine mono" style="color:${meta.color}">${formatINR(p.fine_amount)}</div>
        </div>
      `;
    })
    .join("");

  list.querySelectorAll("[data-pan-lat]").forEach((row) => {
    row.addEventListener("click", () => {
      const lat = Number(row.dataset.panLat);
      const lng = Number(row.dataset.panLng);
      cityMap.updateVehicle(lat, lng, "car", true);
    });
  });
}

/* ==================== CLAIMS & RECEIPTS ==================== */
async function refreshClaims() {
  state.claims = await api.getClaims();
  renderClaimsList();
}

function renderClaimsList() {
  const container = $("claims-list");
  const filterStatus = $("claims-filter-status").value;
  const rows = filterStatus ? state.claims.filter((c) => c.status === filterStatus) : state.claims;

  if (!rows.length) {
    container.innerHTML = `<div class="card empty-mini">Complete a ride to create your first personal report.</div>`;
    return;
  }

  container.innerHTML = rows
    .map((c) => {
      const st = CLAIM_STAGES.find((s) => s.key === c.status) || CLAIM_STAGES[0];
      return `
        <div class="claim-row">
          <div class="claim-main">
            <div class="claim-top">
              <span class="claim-id mono">${c.claim_id}</span>
              <span class="status-badge status-${c.status}">${st.label}</span>
              <span class="tiny muted">${c.vehicle_type === "car" ? "🚗 Car" : "🏍️ Bike"} · ${c.reg_number}</span>
            </div>
            <div class="claim-meta">
              ${c.city} (${c.route_name}) · ${c.total_potholes} potholes (S:${c.small_count} M:${c.medium_count} L:${c.large_count}) · ${c.authority_name}
            </div>
            <div class="tiny muted">${formatDateTime(c.submitted_at || c.ended_at)}</div>
          </div>
          <div class="claim-right">
            <div class="claim-amt mono">${formatINR(c.total_fine)}</div>
            <button class="btn btn-sm btn-primary" data-open-ride="${c.ride_id}">View Receipt</button>
            <button class="btn btn-sm btn-outline" data-del-ride="${c.ride_id}" title="Delete ride & claim">🗑</button>
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll("[data-open-ride]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const detail = await api.getRideDetail(Number(btn.dataset.openRide));
      if (detail.ride) openReceiptModal(detail.ride, detail.potholes, detail.claim);
    });
  });

  container.querySelectorAll("[data-del-ride]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if(!confirm("Delete this report and its GPS history?"))return;
      await api.deleteRide(Number(btn.dataset.delRide));
      await Promise.all([refreshClaims(), refreshAnalytics()]);
      toast("Ride & receipt deleted.");
    });
  });
}


function openReceiptModal(ride, potholes, claim) {
  state.currentReceipt = { ride, potholes, claim };
  state.uploadedPhotoName = claim?.evidence_photo_name || null;
  $("receipt-container").innerHTML = buildReceiptHTML(ride, potholes, claim);

  $("dispatch-authority").value = claim?.authority_code || "PWD";
  $("dispatch-notes").value = claim?.notes || "";
  $("dispatch-photo").value = "";
  $("dispatch-photo-preview").classList.add("hidden");
  $("dispatch-photo-preview").innerHTML = "";

  $("btn-submit-govt").textContent="Save report locally";
  $("btn-mailto-draft").href = buildMailtoHref(ride, potholes, claim, $("dispatch-authority").value);

  $("receipt-modal").classList.remove("hidden");
}

/* ==================== ANALYTICS ==================== */
async function refreshAnalytics() {
  const summary = await api.getSummary();
  const t = summary.totals || {};
  const totalPotholes = Number(t.small_count || 0) + Number(t.medium_count || 0) + Number(t.large_count || 0);
  const rides = Number(t.total_rides || 0);
  const fine = Number(t.total_fine || 0);

  $("stat-total-fine").textContent = formatINR(fine);
  $("stat-total-rides").textContent = String(rides);
  $("stat-total-dist").textContent = `${Number(t.total_distance_km || 0).toFixed(1)} km tracked`;
  $("stat-total-potholes").textContent = String(totalPotholes);
  $("stat-avg-fine").textContent = formatINR(rides > 0 ? Math.round(fine / rides) : 0);

  $("chart-tax-ring").textContent="Points compare impact categories using fixed bike and car weights. They do not measure actual damage or monetary value.";
  renderSeverityBarChart($("chart-severity-bars"), t);
  renderVehicleComparison($("chart-vehicle-compare"), summary.by_vehicle_type || []);
}

/* ==================== NAVIGATION & CAR DISPLAY MODE ==================== */
function switchTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
  document.querySelectorAll(".nav-btn, .bnav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  const target = $(`tab-${tab}`);
  if (target) target.classList.add("active");

  if (tab === "drive") driveMap.invalidate();
  if (tab === "livemap") refreshCityMap();
  if (tab === "claims") refreshClaims();
  if (tab === "analytics") refreshAnalytics();
}

async function toggleCarMode(enable) {
  state.carMode = enable;
  $("car-hud").classList.toggle("hidden", !enable);
  if (enable) {
    if (!carHudMap.map && carHudMap.mode !== "canvas") {
      carHudMap.init(state.currentPos, 15);
    }
    const route = DEMO_ROUTES[state.city];
    carHudMap.setPlannedRoute(route.waypoints);
    carHudMap.setRoutePoints(state.routePoints);
    carHudMap.setPotholes(state.ridePotholes);
    carHudMap.updateVehicle(state.currentPos[0], state.currentPos[1], state.activeVehicle?.type || "car", true);
    carHudMap.invalidate();
    updateRideTelemetryUI();
    try {
      if ("wakeLock" in navigator) {
        state.wakeLock = await navigator.wakeLock.request("screen");
      }
    } catch {}
    toast("Car Display Mode active — large HUD & voice alerts ready.");
  } else {
    if (state.wakeLock) {
      state.wakeLock.release().catch(() => {});
      state.wakeLock = null;
    }
    driveMap.invalidate();
  }
}

function startCarClock() {
  const tick = () => {
    const el = $("car-hud-clock");
    if (el) {
      el.textContent = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }
  };
  tick();
  setInterval(tick, 15000);
}

/* ==================== EVENT BINDINGS ==================== */
function bindEvents() {
  // Navigation
  document.querySelectorAll(".nav-btn, .bnav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  $("connected-chip").addEventListener("click", () => switchTab("connect"));

  // Theme & Sound
  $("btn-theme-toggle").addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark-theme");
    $("btn-theme-toggle").textContent = isDark ? "☀️" : "🌙";
    localStorage.setItem("gm_theme", isDark ? "dark" : "light");
    driveMap.setTheme(isDark);
    cityMap.setTheme(isDark);
  });

  const syncSoundBtns = () => {
    const icon = alertEngine.muted ? "🔇" : "🔊";
    $("btn-sound-toggle").textContent = icon;
    $("car-hud-sound").textContent = alertEngine.muted ? "🔇 Muted" : "🔊 Audio";
  };
  $("btn-sound-toggle").addEventListener("click", () => {
    alertEngine.muted = !alertEngine.muted;
    syncSoundBtns();
  });
  $("car-hud-sound").addEventListener("click", () => {
    alertEngine.muted = !alertEngine.muted;
    syncSoundBtns();
  });

  // Car Mode
  $("btn-car-mode-side").addEventListener("click", () => toggleCarMode(true));
  $("btn-car-mode-top").addEventListener("click", () => toggleCarMode(true));
  $("car-hud-exit").addEventListener("click", () => toggleCarMode(false));

  // City & GPS controls
  $("city-select").addEventListener("change", (e) => {
    state.city = e.target.value;
    const route = DEMO_ROUTES[state.city];
    state.currentPos = [...route.waypoints[0]];
    state.currentRoad = route.roads[0];
    driveMap.setPlannedRoute(route.waypoints);
    driveMap.updateVehicle(state.currentPos[0], state.currentPos[1], state.activeVehicle?.type || "bike", true);
    updateRideTelemetryUI();
  });

  $("btn-gps-mode").addEventListener("click", () => {
    if(state.activeRide||starting){
      toast("Finish the ride before changing GPS source.","warn");
      return;
    }
    state.gpsMode = state.gpsMode === "demo" ? "real" : "demo";
    $("btn-gps-mode").textContent = state.gpsMode === "real" ? "📡 Real GPS" : "🛰️ Demo GPS";
    motionDetector.disable();
    $("btn-accel-toggle").textContent="Phone Sensor";
    const live=state.gpsMode==="real";
    state.autoSim=false;
    $("chk-auto-sim").checked=false;
    $("chk-auto-sim").disabled=live;
    $("city-select").disabled=live;
    state.currentRoad=live?"Start ride to acquire GPS":"Demo route";
    updateRideTelemetryUI();
  });

  $("chk-auto-sim").addEventListener("change", (e) => {
    state.autoSim = e.target.checked;
  });

  $("btn-accel-toggle").addEventListener("click", async () => {
    try {
      if (motionDetector.enabled) {
        motionDetector.disable();
        $("btn-accel-toggle").textContent = "📱 Phone Sensor";
        toast("Phone accelerometer sensor turned off.");
      } else {
        if(state.gpsMode!=="real")return toast("Choose Real GPS before enabling the sensor.","warn");
        await motionDetector.enable();
        $("btn-accel-toggle").textContent = "✅ Sensor Active";
        toast("Motion detection enabled. Bumps may be misclassified.");
      }
    } catch (err) {
      toast(err.message, "warn");
    }
  });

  // Start / End Ride
  $("btn-start-ride").addEventListener("click", startRide);
  $("car-btn-start").addEventListener("click", startRide);
  $("btn-end-ride").addEventListener("click", endRide);
  $("banner-end-btn").addEventListener("click", endRide);
  $("car-btn-end").addEventListener("click", endRide);

  // One-tap pothole logging (Drive + Car HUD)
  document.querySelectorAll("[data-sev]").forEach((btn) => {
    btn.addEventListener("click", () => recordPothole(btn.dataset.sev, { source: "manual" }));
  });

  // Add vehicle form
  $("add-vehicle-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if(state.activeRide||starting)return toast("Finish your ride before adding a vehicle.","warn");
    const fd = new FormData(e.target);
    try {
      const v = await api.addVehicle({
        type: fd.get("vtype"),
        name: fd.get("name"),
        reg_number: fd.get("reg_number"),
        owner_name:"Driver",
        road_tax_paid: Number(fd.get("road_tax_paid") || 0),
        fuel_type: fd.get("fuel_type"),
        connection_mode: fd.get("connection_mode"),
        connect_now: true,
      });
      e.target.reset();
      await refreshVehicles();
      toast("Vehicle profile selected.");switchTab("drive");
    } catch (err) {
      toast(err.message, "danger");
    }
  });


  // City map filters
  $("map-filter-vehicle").addEventListener("change", refreshCityMap);
  $("map-filter-severity").addEventListener("change", refreshCityMap);
  $("btn-refresh-city-map").addEventListener("click", refreshCityMap);

  // Claims filter
  $("claims-filter-status").addEventListener("change", renderClaimsList);

  // Receipt modal actions
  $("btn-close-receipt").addEventListener("click", () => $("receipt-modal").classList.add("hidden"));
  $("receipt-modal").addEventListener("click", (e) => {
    if (e.target === $("receipt-modal")) $("receipt-modal").classList.add("hidden");
  });

  $("dispatch-authority").addEventListener("change", () => {
    if (!state.currentReceipt) return;
    const { ride, potholes, claim } = state.currentReceipt;
    $("btn-mailto-draft").href = buildMailtoHref(ride, potholes, claim, $("dispatch-authority").value);
  });

  $("dispatch-photo").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    const preview = $("dispatch-photo-preview");
    if (!file) {
      state.uploadedPhotoName = null;
      preview.classList.add("hidden");
      return;
    }
    state.uploadedPhotoName = file.name;
    const url = URL.createObjectURL(file);
    const img=document.createElement("img");
    img.alt="Photo preview";
    img.onload=img.onerror=()=>URL.revokeObjectURL(url);
    img.src=url;
    preview.replaceChildren(img,document.createTextNode(file.name));
    preview.classList.remove("hidden");
  });

  $("btn-submit-govt").addEventListener("click", async () => {
    if (!state.currentReceipt) return;
    const { ride, potholes } = state.currentReceipt;
    const current=state.currentReceipt;
    const updatedClaim = await api.submitClaim({
      ride_id: ride.id,
      authority_code: $("dispatch-authority").value,
      notes: $("dispatch-notes").value,
      evidence_photo_name:null,
    });
    if(state.currentReceipt!==current)return refreshClaims();
    state.currentReceipt.claim = updatedClaim;
    $("receipt-container").innerHTML = buildReceiptHTML(ride, potholes, updatedClaim);
    $("btn-mailto-draft").href=buildMailtoHref(ride,potholes,updatedClaim,updatedClaim.authority_code);
    await refreshClaims();
    toast("Saved locally. No message sent.");
  });

  $("btn-print-receipt").addEventListener("click", () => window.print());
  $("btn-export-csv").addEventListener("click", () => {
    if (!state.currentReceipt) return;
    exportReceiptCSV(state.currentReceipt.ride, state.currentReceipt.potholes, state.currentReceipt.claim);
    toast("CSV evidence exported.");
  });
  $("btn-export-json").addEventListener("click", () => {
    if (!state.currentReceipt) return;
    exportReceiptJSON(state.currentReceipt.ride, state.currentReceipt.potholes, state.currentReceipt.claim);
    toast("JSON claim packet exported.");
  });
  $("btn-share-receipt").addEventListener("click", async () => {
    if (!state.currentReceipt) return;
    const text = buildClaimSummaryText(
      state.currentReceipt.ride,
      state.currentReceipt.potholes,
      state.currentReceipt.claim
    );
    if (navigator.share) {
      try {
        await navigator.share({title:"GoverMate road report",text});
        return;
      } catch(err) { if(err.name==="AbortError")return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast("Receipt summary copied to clipboard!");
    } catch {
      toast("Use Print / PDF or Export buttons to save receipt.", "warn");
    }
  });

  // Keyboard shortcuts (great for Laptop & Car Display controllers!)
  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (e.key === "1") recordPothole("small", { source: "hotkey" });
    if (e.key === "2") recordPothole("medium", { source: "hotkey" });
    if (e.key === "3") recordPothole("large", { source: "hotkey" });
    if ((e.key === "e" || e.key === "E") && state.activeRide) endRide();
    if ((e.key === "c" || e.key === "C") && $("receipt-modal").classList.contains("hidden")) {
      toggleCarMode(!state.carMode);
    }
    if (e.key === "Escape" && state.carMode) toggleCarMode(false);
  });
}

window.addEventListener("unhandledrejection",e=>toast(e.reason?.message||"Request failed.","danger"));
document.addEventListener("DOMContentLoaded",()=>init().catch(err=>{
  toast(err.message,"danger");
  $("backend-status").textContent="Connection failed. Reload to retry.";
}));
