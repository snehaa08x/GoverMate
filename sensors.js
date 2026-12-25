/**
 * GoverMate Sensor, GPS, Audio Alert & Waveform Engine.
 * Supports real mobile Geolocation + DeviceMotion API AND smooth laptop/demo simulation.
 */

import { DEMO_ROUTES, SEVERITY_META } from "./config.js";

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function interpolateWaypoints(waypoints, progress) {
  if (!waypoints || waypoints.length === 0) return { lat: 28.6139, lng: 77.209, segIdx: 0 };
  if (waypoints.length === 1) return { lat: waypoints[0][0], lng: waypoints[0][1], segIdx: 0 };
  const clamped = Math.max(0, Math.min(0.9999, progress));
  const scaled = clamped * (waypoints.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = waypoints[idx];
  const b = waypoints[idx + 1] || a;
  return {
    lat: a[0] + (b[0] - a[0]) * frac,
    lng: a[1] + (b[1] - a[1]) * frac,
    segIdx: idx,
  };
}

export function randomGForceFor(severity) {
  const [min, max] = SEVERITY_META[severity]?.gRange || [1.6, 2.2];
  return Number((min + Math.random() * (max - min)).toFixed(2));
}

/** Crisp Web Audio chime + Web Speech announcement for car/bike drivers */
export class AlertEngine {
  constructor() {
    this.muted = false;
    this.voiceEnabled = true;
    this.audioCtx = null;
  }

  _ctx() {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    return this.audioCtx;
  }

  playImpact(severity, vehicleLabel, fineAmount) {
    if (!this.muted) {
      try {
        const ctx = this._ctx();
        if (ctx) {
          if (ctx.state === "suspended") ctx.resume().catch(() => {});
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const freqMap = { small: 520, medium: 360, large: 210 };
          osc.type = severity === "large" ? "sawtooth" : "triangle";
          osc.frequency.setValueAtTime(freqMap[severity] || 440, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.18);
          gain.gain.setValueAtTime(0.14, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
          osc.connect(gain).connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.23);
        }
      } catch {}
    }

    if (this.voiceEnabled && !this.muted && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const name = severity === "large" ? "Large" : severity === "medium" ? "Medium" : "Small";
        const utter = new SpeechSynthesisUtterance(
          `${name} road impact recorded.`
        );
        utter.lang = "en-IN";
        utter.rate = 1.08;
        utter.volume = 0.9;
        window.speechSynthesis.speak(utter);
      } catch {}
    }
  }
}

/** Real-time suspension / G-force oscilloscope canvas */
export class WaveformMonitor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.samples = new Array(90).fill(1.0);
    this.spike = 0;
    this.spikeColor = "#10b981";
    this.rafId = null;
    this.running = false;
  }

  attach(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
  }

  triggerSpike(gForce, color) {
    this.spike = Math.max(this.spike, Math.min(4.8, gForce));
    this.spikeColor = color || "#ef4444";
  }

  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      this._pushSample();
      this._draw();
      this.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  _pushSample() {
    let val = 1.0;
    if (this.spike > 0.08) {
      val = Math.max(1,this.spike);
      this.spike *= 0.84;
    } else {
      this.spike = 0;
    }
    this.samples.push(Math.max(0.2, Math.min(4.9, val)));
    if (this.samples.length > 90) this.samples.shift();
  }

  _draw() {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(rect.width * dpr) || this.canvas.height !== Math.round(rect.height * dpr)) {
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
    }
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle threshold guide lines
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = dpr;
    [0.25, 0.5, 0.75].forEach((f) => {
      ctx.beginPath();
      ctx.moveTo(0, h * f);
      ctx.lineTo(w, h * f);
      ctx.stroke();
    });

    // Draw line
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "rgba(16, 185, 129, 0.35)");
    grad.addColorStop(0.75, "#10b981");
    grad.addColorStop(1, this.spike > 0.6 ? this.spikeColor : "#06b6d4");

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2 * dpr;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    this.samples.forEach((s, i) => {
      const x = (i / (this.samples.length - 1)) * w;
      const y = h - ((s - 0.1) / 4.8) * (h - 8 * dpr) - 4 * dpr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

/** Real Phone Accelerometer hook (optional on mobile) */
export class MotionDetector {
  constructor(onPothole) {
    this.onPothole = onPothole;
    this.enabled = false;
    this.lastTrigger = 0;
    this._handler = this._onMotion.bind(this);
  }

  async enable() {
    if (typeof DeviceMotionEvent === "undefined") {
      throw new Error("Motion sensor not available on this device (use Demo Simulation or manual taps).");
    }
    if (typeof DeviceMotionEvent.requestPermission === "function") {
      const state = await DeviceMotionEvent.requestPermission();
      if (state !== "granted") {
        throw new Error("Motion sensor permission denied.");
      }
    }
    window.addEventListener("devicemotion", this._handler);
    this.enabled = true;
    return true;
  }

  disable() {
    window.removeEventListener("devicemotion", this._handler);
    this.enabled = false;
  }

  _onMotion(event) {
    const acc = event.accelerationIncludingGravity || event.acceleration;
    if (!acc) return;
    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;
    const totalG = Math.sqrt(x * x + y * y + z * z) / 9.81;
    const now = Date.now();
    if (now - this.lastTrigger < 2200) return;

    if (totalG >= 3.4) {
      this.lastTrigger = now;
      this.onPothole("large", Number(totalG.toFixed(2)), "accelerometer");
    } else if (totalG >= 2.3) {
      this.lastTrigger = now;
      this.onPothole("medium", Number(totalG.toFixed(2)), "accelerometer");
    } else if (totalG >= 1.7) {
      this.lastTrigger = now;
      this.onPothole("small", Number(totalG.toFixed(2)), "accelerometer");
    }
  }
}

export function getDemoRoadName(city, progress) {
  const route = DEMO_ROUTES[city] || DEMO_ROUTES["New Delhi"];
  const idx = Math.min(route.roads.length - 1, Math.floor(progress * route.roads.length));
  return route.roads[idx];
}
