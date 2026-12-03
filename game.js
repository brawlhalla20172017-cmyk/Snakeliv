/* ==========================================================================
   TikTok Live Interactive Snake — Pro Engine, Dynamic Backgrounds,
   "Never Loses" AI, ASMR Audio & TikFinity WebSocket Integration
   ========================================================================== */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // Constants & Configuration
  // --------------------------------------------------------------------------
  const STAGE_WIDTH = 1080;
  const STAGE_HEIGHT = 1920;
  const GRID_SIZE = 18;
  const TOTAL_CELLS = GRID_SIZE * GRID_SIZE; // 324
  const CELL_SIZE = 52; // 18 * 52 = 936px
  const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

  const BOMB_DAMAGE = 15;
  const MIN_SURVIVAL_LENGTH = 2;
  const LIKES_PER_APPLE = 30;
  const ROUND_RESTART_SECONDS = 6;
  const MAX_VISIBLE_TOASTS = 2;

  // Speed levels 1..12 -> tick interval in ms
  const SPEED_TICK_MS = [
    185, // 1
    160, // 2
    136, // 3
    114, // 4 (default manual)
    96,  // 5
    80,  // 6
    66,  // 7
    54,  // 8 (default AI)
    44,  // 9
    36,  // 10
    29,  // 11
    22   // 12
  ];

  const DIRS = {
    up:    { x: 0,  y: -1, name: "up" },
    down:  { x: 0,  y: 1,  name: "down" },
    left:  { x: -1, y: 0,  name: "left" },
    right: { x: 1,  y: 0,  name: "right" }
  };

  const DIR_LIST = [DIRS.up, DIRS.right, DIRS.down, DIRS.left];

  // Board & Snake Theme Palettes
  const BOARD_THEMES = {
    sand: {
      id: "sand",
      boardLight: "#F4ECD9",
      boardDark: "#EAE0C8",
      gridLine: "rgba(155, 138, 108, 0.14)",
      snakeShadow: "rgba(6, 44, 32, 0.2)",
      snakeOuter: "#064E3B",
      snakeMid: "#059669",
      snakeCore: "#10B981",
      snakeAccent: "#2DD4BF",
      snakeStripe: "#A7F3D0"
    },
    grass: {
      id: "grass",
      boardLight: "#6EC34B",
      boardDark: "#60B240",
      gridLine: "rgba(28, 76, 20, 0.14)",
      snakeShadow: "rgba(32, 8, 56, 0.28)",
      snakeOuter: "#3B0764",
      snakeMid: "#7E22CE",
      snakeCore: "#A855F7",
      snakeAccent: "#C084FC",
      snakeStripe: "#F3E8FF"
    }
  };

  const BG_MODE_LABELS = {
    campfire: "Fogata",
    video: "Video local",
    grid: "Grilla oscura",
    transparent: "Transparente"
  };

  // Gift Definitions
  const GIFT_DEFS = {
    rose: {
      key: "rose",
      label: "Rosa",
      type: "apple",
      count: 3,
      coins: 1
    },
    bouquet: {
      key: "bouquet",
      label: "Ramo",
      type: "apple",
      count: 30,
      coins: 10
    },
    dino: {
      key: "dino",
      label: "Dinosaurio",
      type: "bomb",
      count: 30,
      coins: 10
    },
    donut: {
      key: "donut",
      label: "Dona",
      type: "apple",
      count: 90,
      coins: 30
    },
    capybara: {
      key: "capybara",
      label: "Capibara",
      type: "bomb",
      count: 90,
      coins: 30
    },
    galaxy: {
      key: "galaxy",
      label: "Galaxia",
      type: "apple",
      count: 300,
      coins: 100
    }
  };

  // Mock users for offline simulator testing (zero external dependencies)
  const MOCK_USERS = [
    { uniqueId: "oppa_live", nickname: "OPPA", colors: ["#6366F1", "#EC4899"] },
    { uniqueId: "hamdan_gg", nickname: "hamdan", colors: ["#10B981", "#0EA5E9"] },
    { uniqueId: "wakyi_gu", nickname: "Wakyi 👑", colors: ["#F59E0B", "#EF4444"] },
    { uniqueId: "asoft_zocker", nickname: "aSoft_derzockerツ", colors: ["#8B5CF6", "#06B6D4"] },
    { uniqueId: "miguel_c", nickname: "Miguel Caravina", colors: ["#14B8A6", "#3B82F6"] },
    { uniqueId: "akun_galau", nickname: "akun galau", colors: ["#F43F5E", "#FB923C"] },
    { uniqueId: "si_idol", nickname: "Si Idol Magdato", colors: ["#22C55E", "#15803D"] },
    { uniqueId: "kg_stream", nickname: "KG Live", colors: ["#EAB308", "#F97316"] }
  ];

  // --------------------------------------------------------------------------
  // Safe LocalStorage Helpers
  // --------------------------------------------------------------------------
  function readStorage(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (_) {
      // Ignore quota / privacy mode errors
    }
  }

  // --------------------------------------------------------------------------
  // Avatar Generator (Offline SVG Data URI + Graceful Fallback)
  // --------------------------------------------------------------------------
  const avatarCache = new Map();

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function escapeXml(str) {
    return String(str).replace(/[<>&'"]/g, (ch) => {
      switch (ch) {
        case "<": return "&lt;";
        case ">": return "&gt;";
        case "&": return "&amp;";
        case "'": return "&apos;";
        case '"': return "&quot;";
        default: return ch;
      }
    });
  }

  function makeSvgAvatar(name, customColors) {
    const clean = (name || "U").trim();
    const key = clean + (customColors ? customColors.join(",") : "");
    if (avatarCache.has(key)) return avatarCache.get(key);

    const palettes = [
      ["#06B6D4", "#3B82F6"],
      ["#8B5CF6", "#EC4899"],
      ["#10B981", "#059669"],
      ["#F59E0B", "#EF4444"],
      ["#EC4899", "#F43F5E"],
      ["#38BDF8", "#6366F1"]
    ];
    const h = hashString(clean);
    const [c1, c2] = customColors || palettes[h % palettes.length];
    const words = clean.replace(/[^\p{L}\p{N}\s]/gu, "").trim().split(/\s+/);
    let initials = "★";
    if (words[0]) {
      const chars = Array.from(words[0]);
      initials = words.length > 1
        ? (Array.from(words[0])[0] + Array.from(words[1])[0]).toUpperCase()
        : chars.slice(0, 2).join("").toUpperCase();
    } else if (clean.length > 0) {
      initials = Array.from(clean)[0].toUpperCase();
    }

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${c2}"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g)"/>
        <circle cx="64" cy="48" r="22" fill="rgba(255,255,255,0.22)"/>
        <path d="M26 114c6-22 22-34 38-34s32 12 38 34" fill="rgba(255,255,255,0.18)"/>
        <text x="64" y="75" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif"
              font-size="42" font-weight="800" fill="#FFFFFF">${escapeXml(initials)}</text>
      </svg>
    `.trim();

    const uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    avatarCache.set(key, uri);
    return uri;
  }

  function setImgWithFallback(imgEl, url, fallbackName, customColors) {
    if (!imgEl) return;
    const fallbackUri = makeSvgAvatar(fallbackName, customColors);
    imgEl.onerror = () => {
      if (imgEl.src !== fallbackUri) imgEl.src = fallbackUri;
    };
    imgEl.src = url || fallbackUri;
  }

  // --------------------------------------------------------------------------
  // Dynamic Background Renderer (Campfire Embers / Animated Grid / Video / Transparent)
  // --------------------------------------------------------------------------
  class BackgroundRenderer {
    constructor(canvasEl, videoEl, dimEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext("2d") : null;
      this.video = videoEl;
      this.dimEl = dimEl;

      this.w = canvasEl ? canvasEl.width : 540;
      this.h = canvasEl ? canvasEl.height : 960;

      this.mode = "campfire";
      this.hasLocalVideo = false;
      this.videoObjectUrl = null;
      this.dimOpacity = 0.35;

      // Campfire ember particles (low CPU, smooth 60 FPS)
      this.embers = [];
      for (let i = 0; i < 66; i++) {
        this.embers.push(this.createEmber(true));
      }
    }

    createEmber(randomY) {
      const layer = Math.random();
      return {
        x: Math.random() * this.w,
        y: randomY ? Math.random() * this.h : this.h + 10 + Math.random() * 90,
        vx: (Math.random() - 0.5) * 14,
        vy: -(18 + layer * 44),
        r: 1.2 + layer * 2.8,
        swayAmp: 10 + Math.random() * 24,
        swayFreq: 0.0008 + Math.random() * 0.0014,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + layer * 0.65,
        hue: 16 + Math.random() * 28 // deep ember red-orange to warm gold
      };
    }

    setMode(mode) {
      if (!BG_MODE_LABELS[mode]) mode = "campfire";
      this.mode = mode;

      document.documentElement.classList.toggle("bg-transparent", mode === "transparent");
      document.body.classList.remove("bg-mode-campfire", "bg-mode-video", "bg-mode-grid", "bg-mode-transparent");
      document.body.classList.add("bg-mode-" + mode);

      const useCanvas = mode === "campfire" || mode === "grid" || (mode === "video" && !this.hasLocalVideo);
      const useVideo = mode === "video" && this.hasLocalVideo;

      if (this.canvas) this.canvas.classList.toggle("hidden", !useCanvas);
      if (this.video) {
        this.video.classList.toggle("hidden", !useVideo);
        if (useVideo) {
          this.video.muted = true;
          this.video.loop = true;
          this.video.play().catch(() => {});
        } else {
          try { this.video.pause(); } catch (_) {}
        }
      }
      if (this.dimEl) {
        this.dimEl.classList.toggle("hidden", !useVideo);
      }
    }

    setVideoFile(file) {
      if (!file || !this.video) return false;
      if (this.videoObjectUrl) {
        try { URL.revokeObjectURL(this.videoObjectUrl); } catch (_) {}
      }
      this.videoObjectUrl = URL.createObjectURL(file);
      this.hasLocalVideo = true;
      this.video.src = this.videoObjectUrl;
      this.video.muted = true;
      this.video.loop = true;
      this.video.playsInline = true;
      this.setMode("video");
      return true;
    }

    setVideoDim(percent) {
      const clamped = Math.max(0, Math.min(85, Number(percent) || 0));
      this.dimOpacity = clamped / 100;
      if (this.dimEl) {
        this.dimEl.style.opacity = String(this.dimOpacity);
      }
    }

    render(now, dtSec) {
      if (!this.ctx || this.mode === "transparent") return;
      if (this.mode === "video" && this.hasLocalVideo) return;

      if (this.mode === "campfire") {
        this.renderCampfire(now, dtSec);
      } else if (this.mode === "grid") {
        this.renderDarkGrid(now);
      } else if (this.mode === "video") {
        // Clean dark fallback until user loads a video file
        const ctx = this.ctx;
        ctx.fillStyle = "#090d14";
        ctx.fillRect(0, 0, this.w, this.h);
      }
    }

    renderCampfire(now, dtSec) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      // 1. Warm nocturnal base gradient
      const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
      baseGrad.addColorStop(0, "#100807");
      baseGrad.addColorStop(0.42, "#190c08");
      baseGrad.addColorStop(0.78, "#261009");
      baseGrad.addColorStop(1, "#331409");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Slow breathing hearth glow behind & beneath board
      const breath1 = 0.5 + 0.5 * Math.sin(now * 0.00105);
      const breath2 = 0.5 + 0.5 * Math.sin(now * 0.0023 + 1.4);
      const intensity = 0.72 + breath1 * 0.22 + breath2 * 0.08;

      // Primary lower hearth glow
      const glowBottom = ctx.createRadialGradient(
        w * 0.5, h * 0.92, 18,
        w * 0.5, h * 0.86, w * 0.96
      );
      glowBottom.addColorStop(0, `rgba(255, 118, 36, ${0.34 * intensity})`);
      glowBottom.addColorStop(0.38, `rgba(218, 68, 22, ${0.18 * intensity})`);
      glowBottom.addColorStop(0.75, `rgba(120, 32, 14, ${0.07 * intensity})`);
      glowBottom.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glowBottom;
      ctx.fillRect(0, 0, w, h);

      // Secondary warm halo gently breathing behind the board center
      const glowCenter = ctx.createRadialGradient(
        w * 0.5 + Math.sin(now * 0.0007) * 18, h * 0.48, 20,
        w * 0.5, h * 0.48, w * 0.78
      );
      glowCenter.addColorStop(0, `rgba(245, 132, 42, ${0.16 * intensity})`);
      glowCenter.addColorStop(0.55, `rgba(170, 56, 18, ${0.07 * intensity})`);
      glowCenter.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glowCenter;
      ctx.fillRect(0, 0, w, h);

      // 3. Ascending subtle glowing embers & sparks
      for (let i = 0; i < this.embers.length; i++) {
        const e = this.embers[i];
        e.y += e.vy * dtSec;
        e.x += e.vx * dtSec;

        if (e.y < -20 || e.x < -30 || e.x > w + 30) {
          this.embers[i] = this.createEmber(false);
          continue;
        }

        const swayX = e.x + Math.sin(now * e.swayFreq + e.phase) * e.swayAmp;
        const heightRatio = Math.max(0, Math.min(1, e.y / h));
        const flicker = 0.65 + 0.35 * Math.sin(now * 0.008 + e.phase * 3);
        const alpha = e.alpha * flicker * (0.18 + 0.82 * Math.sin(heightRatio * Math.PI));

        // Soft outer ember halo
        ctx.fillStyle = `hsla(${e.hue}, 96%, 56%, ${alpha * 0.28})`;
        ctx.beginPath();
        ctx.arc(swayX, e.y, e.r * 3.1, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glowing ember core
        ctx.fillStyle = `hsla(${e.hue + 14}, 100%, 76%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(swayX, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Soft dark vignette at edges so foreground HUD & board pop
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.28, w * 0.5, h * 0.5, h * 0.72);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(5, 2, 2, 0.52)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    renderDarkGrid(now) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      // 1. Deep slate midnight backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#07101d");
      bg.addColorStop(0.5, "#0b1729");
      bg.addColorStop(1, "#060c16");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Slow-drifting dark grid
      const spacing = 36;
      const offX = ((now * 0.009) % spacing);
      const offY = ((now * 0.013) % spacing);

      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.085)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -spacing + offX; x <= w + spacing; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = -spacing + offY; y <= h + spacing; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Subtle glowing pulse at every 3rd intersection
      const pulse = 0.45 + 0.55 * Math.sin(now * 0.0018);
      ctx.fillStyle = `rgba(52, 211, 153, ${0.14 * pulse})`;
      for (let gx = -1; gx <= Math.ceil(w / spacing) + 1; gx += 3) {
        for (let gy = -1; gy <= Math.ceil(h / spacing) + 1; gy += 3) {
          const px = gx * spacing + offX;
          const py = gy * spacing + offY;
          ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        }
      }
      ctx.restore();

      // 3. Soft center accent glow
      const centerGlow = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, w * 0.72);
      centerGlow.addColorStop(0, "rgba(16, 185, 129, 0.08)");
      centerGlow.addColorStop(0.55, "rgba(56, 189, 248, 0.04)");
      centerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, w, h);

      // 4. Elegant edge vignette
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.25, w * 0.5, h * 0.5, h * 0.72);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(2, 6, 14, 0.72)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // --------------------------------------------------------------------------
  // Procedural ASMR Sound Engine (Web Audio API + Compressor + Master Volume)
  // --------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.muted = false;
      this.volume = 0.75; // 0.0 .. 1.0
      this.lastEatAt = 0;
      this.lastBombAt = 0;
      this.noiseBuffer = null;

      // Pentatonic marimba/pop scale for pleasant rapid streaks
      this.scale = [
        440.0, 493.88, 554.37, 659.25, 739.99,
        880.0, 987.77, 1108.73, 1318.51, 1479.98
      ];
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 8;
        this.compressor.attack.value = 0.002;
        this.compressor.release.value = 0.12;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;

        this.master.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        const len = Math.floor(this.ctx.sampleRate * 0.25);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }

      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      return this.ensureContext();
    }

    applyGain() {
      if (this.master && this.ctx) {
        const target = this.muted ? 0 : this.volume;
        this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
      }
    }

    setVolume(vol01) {
      this.volume = Math.max(0, Math.min(1, Number(vol01) || 0));
      this.applyGain();
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.applyGain();
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    // Crisp ASMR pop/marimba crunch with ascending pitch on combos
    playEat(combo) {
      if (this.muted || this.volume <= 0 || !this.ctx || this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now - this.lastEatAt < 0.022) return;
      this.lastEatAt = now;

      const idx = Math.max(0, combo - 1) % this.scale.length;
      const octaveBoost = combo > this.scale.length ? 1.12 : 1.0;
      const freq = this.scale[idx] * octaveBoost * (0.985 + Math.random() * 0.03);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * 0.78, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.14, now + 0.012);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.046);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.088);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.095);

      // Subtle marimba wooden overtone
      const harm = ctx.createOscillator();
      const hGain = ctx.createGain();
      harm.type = "triangle";
      harm.frequency.setValueAtTime(freq * 2.0, now);
      hGain.gain.setValueAtTime(0.08, now);
      hGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.044);

      harm.connect(hGain);
      hGain.connect(this.master);
      harm.start(now);
      harm.stop(now + 0.05);

      // Crisp micro crunch transient
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 3400;
        bp.Q.value = 1.4;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.09, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.master);
        src.start(now);
        src.stop(now + 0.02);
      }
    }

    // Punchy low boom + electric spark crackle for bombs
    playBomb() {
      if (this.muted || this.volume <= 0 || !this.ctx || this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now - this.lastBombAt < 0.055) return;
      this.lastBombAt = now;

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.26);

      subGain.gain.setValueAtTime(0.48, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.3);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1900, now);
        bp.frequency.exponentialRampToValueAtTime(380, now + 0.16);
        bp.Q.value = 0.85;

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.35, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.master);
        src.start(now);
        src.stop(now + 0.18);
      }
    }

    playGift(coins) {
      if (this.muted || this.volume <= 0 || !this.ctx || this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = coins >= 90
        ? [523.25, 659.25, 783.99, 987.77, 1174.66]
        : coins >= 10
          ? [523.25, 659.25, 783.99, 1046.5]
          : [587.33, 739.99, 880.0];

      notes.forEach((freq, i) => {
        const t = now + i * 0.04;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.34);
      });
    }

    playRoundEnd(isWin) {
      if (this.muted || this.volume <= 0 || !this.ctx || this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = isWin
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [392.0, 349.23, 311.13, 261.63];

      notes.forEach((freq, i) => {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isWin ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.17, t + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.52);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.56);
      });
    }

    playCountdownTick(isGo) {
      if (this.muted || this.volume <= 0 || !this.ctx || this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(isGo ? 880 : 520, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (isGo ? 0.22 : 0.1));

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  // --------------------------------------------------------------------------
  // "Never Loses" Snake AI
  // Virtual BFS + Strict Tail-Safety + Single-Component Preservation +
  // Dynamic Hamiltonian Cycle Zigzag/Spiral Fallback + Bomb Avoidance
  // --------------------------------------------------------------------------
  class SnakeAI {
    constructor(gridSize) {
      this.size = gridSize;
      this.total = gridSize * gridSize;
      this.dist = new Int16Array(this.total);
      this.parent = new Int16Array(this.total);
      this.visited = new Uint8Array(this.total);
      this.blocked = new Uint8Array(this.total);
      this.queue = new Int16Array(this.total);

      // Precompute clean Hamiltonian cycle over even-by-even 18x18 grid
      this.cycleOrder = new Int16Array(this.total);
      this.cycleNext = new Int16Array(this.total);
      this.buildHamiltonianCycle();
    }

    idx(x, y) {
      return y * this.size + x;
    }

    inBounds(x, y) {
      return x >= 0 && y >= 0 && x < this.size && y < this.size;
    }

    buildHamiltonianCycle() {
      const s = this.size;
      const path = [];

      // Row 0: left -> right (0..s-1)
      for (let x = 0; x < s; x++) path.push(this.idx(x, 0));

      // Rows 1..s-1: alternating right->left and left->right across cols 1..s-1
      for (let y = 1; y < s; y++) {
        if (y % 2 === 1) {
          for (let x = s - 1; x >= 1; x--) path.push(this.idx(x, y));
        } else {
          for (let x = 1; x < s; x++) path.push(this.idx(x, y));
        }
      }

      // Column 0: bottom -> top (s-1..1) closing cleanly back to (0,0)
      for (let y = s - 1; y >= 1; y--) path.push(this.idx(0, y));

      for (let i = 0; i < path.length; i++) {
        const cur = path[i];
        const nxt = path[(i + 1) % path.length];
        this.cycleOrder[cur] = i;
        this.cycleNext[cur] = nxt;
      }
    }

    cycleDistance(fromIdx, toIdx) {
      const d = this.cycleOrder[toIdx] - this.cycleOrder[fromIdx];
      return d >= 0 ? d : d + this.total;
    }

    buildBlockedGrid(snakeArr, bombSet, includeTail) {
      this.blocked.fill(0);
      const limit = includeTail ? snakeArr.length : Math.max(0, snakeArr.length - 1);
      for (let i = 0; i < limit; i++) {
        const seg = snakeArr[i];
        this.blocked[this.idx(seg.x, seg.y)] = 1;
      }
      bombSet.forEach((key) => {
        const comma = key.indexOf(",");
        const bx = parseInt(key.slice(0, comma), 10);
        const by = parseInt(key.slice(comma + 1), 10);
        if (this.inBounds(bx, by)) {
          this.blocked[this.idx(bx, by)] = 1;
        }
      });
    }

    adjacencyScore(x, y) {
      let score = 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIR_LIST[d].x;
        const ny = y + DIR_LIST[d].y;
        if (!this.inBounds(nx, ny) || this.blocked[this.idx(nx, ny)] === 1) {
          score++;
        }
      }
      return score;
    }

    countFreeNonBombCells(snakeArr, bombSet) {
      this.buildBlockedGrid(snakeArr, bombSet, false);
      let free = 0;
      for (let i = 0; i < this.total; i++) {
        if (this.blocked[i] === 0) free++;
      }
      return free;
    }

    // BFS to nearest apples while avoiding body and bombs
    bfsToApples(snakeArr, bombSet, appleSet, currentDir) {
      this.buildBlockedGrid(snakeArr, bombSet, true);
      const head = snakeArr[0];
      const startIdx = this.idx(head.x, head.y);

      this.dist.fill(-1);
      this.parent.fill(-1);
      this.dist[startIdx] = 0;

      let qHead = 0;
      let qTail = 0;
      this.queue[qTail++] = startIdx;

      const foundTargets = [];

      while (qHead < qTail) {
        const cur = this.queue[qHead++];
        const cx = cur % this.size;
        const cy = (cur / this.size) | 0;

        if (cur !== startIdx && appleSet.has(cx + "," + cy)) {
          foundTargets.push(cur);
          if (foundTargets.length >= 8) break;
        }

        const neighbors = [];
        for (let d = 0; d < 4; d++) {
          const dir = DIR_LIST[d];
          const nx = cx + dir.x;
          const ny = cy + dir.y;
          if (!this.inBounds(nx, ny)) continue;
          const nIdx = this.idx(nx, ny);
          if (this.blocked[nIdx] === 1 || this.dist[nIdx] !== -1) continue;

          const adj = this.adjacencyScore(nx, ny);
          const straightBonus = (cur === startIdx && dir.x === currentDir.x && dir.y === currentDir.y) ? 0.55 : 0;
          const cycleBonus = (nIdx === this.cycleNext[cur]) ? 0.35 : 0;
          neighbors.push({ nIdx, score: adj + straightBonus + cycleBonus });
        }

        neighbors.sort((a, b) => b.score - a.score);

        for (let i = 0; i < neighbors.length; i++) {
          const nIdx = neighbors[i].nIdx;
          this.dist[nIdx] = this.dist[cur] + 1;
          this.parent[nIdx] = cur;
          this.queue[qTail++] = nIdx;
        }
      }

      return foundTargets.map((targetIdx) => {
        const path = [];
        let cur = targetIdx;
        while (cur !== startIdx && cur !== -1) {
          path.push(cur);
          cur = this.parent[cur];
        }
        path.reverse();
        return path;
      });
    }

    canReachTail(virtualSnake, bombSet) {
      if (virtualSnake.length <= 2) return true;
      this.buildBlockedGrid(virtualSnake, bombSet, false);

      const head = virtualSnake[0];
      const tail = virtualSnake[virtualSnake.length - 1];
      const startIdx = this.idx(head.x, head.y);
      const tailIdx = this.idx(tail.x, tail.y);

      // Tail cell is reachable as target (unless a bomb occupies it, which can't happen)
      this.blocked[tailIdx] = 0;
      this.visited.fill(0);
      this.visited[startIdx] = 1;

      let qHead = 0;
      let qTail = 0;
      this.queue[qTail++] = startIdx;

      while (qHead < qTail) {
        const cur = this.queue[qHead++];
        if (cur === tailIdx) return true;
        const cx = cur % this.size;
        const cy = (cur / this.size) | 0;

        for (let d = 0; d < 4; d++) {
          const nx = cx + DIR_LIST[d].x;
          const ny = cy + DIR_LIST[d].y;
          if (!this.inBounds(nx, ny)) continue;
          const nIdx = this.idx(nx, ny);
          if (this.visited[nIdx] === 1 || this.blocked[nIdx] === 1) continue;
          this.visited[nIdx] = 1;
          this.queue[qTail++] = nIdx;
        }
      }
      return false;
    }

    floodFillCount(sx, sy, snakeArr, bombSet) {
      this.buildBlockedGrid(snakeArr, bombSet, false);
      const startIdx = this.idx(sx, sy);
      // Allow starting from head position even though head is in snakeArr[0]
      this.blocked[startIdx] = 0;

      this.visited.fill(0);
      this.visited[startIdx] = 1;
      let qHead = 0;
      let qTail = 0;
      this.queue[qTail++] = startIdx;

      while (qHead < qTail) {
        const cur = this.queue[qHead++];
        const cx = cur % this.size;
        const cy = (cur / this.size) | 0;
        for (let d = 0; d < 4; d++) {
          const nx = cx + DIR_LIST[d].x;
          const ny = cy + DIR_LIST[d].y;
          if (!this.inBounds(nx, ny)) continue;
          const nIdx = this.idx(nx, ny);
          if (this.visited[nIdx] === 1 || this.blocked[nIdx] === 1) continue;
          this.visited[nIdx] = 1;
          this.queue[qTail++] = nIdx;
        }
      }
      return Math.max(0, qTail - 1);
    }

    distanceToTail(sx, sy, snakeArr, bombSet) {
      this.buildBlockedGrid(snakeArr, bombSet, false);
      const tail = snakeArr[snakeArr.length - 1];
      const startIdx = this.idx(sx, sy);
      const tailIdx = this.idx(tail.x, tail.y);
      this.blocked[startIdx] = 0;
      this.blocked[tailIdx] = 0;

      this.dist.fill(-1);
      this.dist[startIdx] = 0;
      let qHead = 0;
      let qTail = 0;
      this.queue[qTail++] = startIdx;

      while (qHead < qTail) {
        const cur = this.queue[qHead++];
        if (cur === tailIdx) return this.dist[cur];
        const cx = cur % this.size;
        const cy = (cur / this.size) | 0;
        for (let d = 0; d < 4; d++) {
          const nx = cx + DIR_LIST[d].x;
          const ny = cy + DIR_LIST[d].y;
          if (!this.inBounds(nx, ny)) continue;
          const nIdx = this.idx(nx, ny);
          if (this.dist[nIdx] !== -1 || this.blocked[nIdx] === 1) continue;
          this.dist[nIdx] = this.dist[cur] + 1;
          this.queue[qTail++] = nIdx;
        }
      }
      return -1;
    }

    simulatePath(snakeArr, path, appleSet) {
      const sim = snakeArr.map((p) => ({ x: p.x, y: p.y }));
      const eaten = new Set();
      for (let i = 0; i < path.length; i++) {
        const cellIdx = path[i];
        const cx = cellIdx % this.size;
        const cy = (cellIdx / this.size) | 0;
        const key = cx + "," + cy;
        sim.unshift({ x: cx, y: cy });
        if (appleSet.has(key) && !eaten.has(key)) {
          eaten.add(key);
        } else {
          sim.pop();
        }
      }
      return sim;
    }

    // Check if snake body is currently strictly monotonic along the Hamiltonian cycle
    isCycleAligned(snakeArr) {
      if (snakeArr.length <= 2) return true;
      const headIdx = this.idx(snakeArr[0].x, snakeArr[0].y);
      let prevDist = 0;
      for (let i = 1; i < snakeArr.length; i++) {
        const segIdx = this.idx(snakeArr[i].x, snakeArr[i].y);
        // Walking backwards from head -> tail should have strictly increasing backward cycle distance
        const backDist = this.cycleDistance(segIdx, headIdx);
        if (backDist <= prevDist) return false;
        prevDist = backDist;
      }
      return true;
    }

    // Try a provably safe Hamiltonian cycle step (with safe forward shortcuts toward apples)
    chooseHamiltonianMove(snakeArr, currentDir, appleSet, bombSet) {
      const head = snakeArr[0];
      const tail = snakeArr[snakeArr.length - 1];
      const headIdx = this.idx(head.x, head.y);
      const tailIdx = this.idx(tail.x, tail.y);
      const distToTailCycle = this.cycleDistance(headIdx, tailIdx);

      // Find nearest apple ahead along the cycle
      let bestAppleDist = Infinity;
      appleSet.forEach((key) => {
        const comma = key.indexOf(",");
        const ax = parseInt(key.slice(0, comma), 10);
        const ay = parseInt(key.slice(comma + 1), 10);
        const aIdx = this.idx(ax, ay);
        const d = this.cycleDistance(headIdx, aIdx);
        if (d > 0 && d < bestAppleDist) {
          bestAppleDist = d;
        }
      });

      this.buildBlockedGrid(snakeArr, bombSet, false);

      // Safety margin scales up as snake gets closer to filling the board
      const occupancy = snakeArr.length / this.total;
      const allowShortcuts = occupancy < 0.78 && bombSet.size === 0;
      const safeMargin = Math.max(2, Math.min(8, Math.floor(appleSet.size * 0.4) + 2));

      let bestDir = null;
      let bestStepGain = -1;

      for (let d = 0; d < 4; d++) {
        const dir = DIR_LIST[d];
        if (dir.x === -currentDir.x && dir.y === -currentDir.y) continue;
        const nx = head.x + dir.x;
        const ny = head.y + dir.y;
        if (!this.inBounds(nx, ny)) continue;
        const nIdx = this.idx(nx, ny);
        if (this.blocked[nIdx] === 1) continue;

        const stepForward = this.cycleDistance(headIdx, nIdx);
        if (stepForward === 1) {
          // Canonical Hamiltonian cycle next step — always valid fallback
          if (bestStepGain < 1) {
            bestStepGain = 1;
            bestDir = dir;
          }
        } else if (
          allowShortcuts &&
          stepForward > 1 &&
          stepForward <= bestAppleDist &&
          stepForward < distToTailCycle - safeMargin
        ) {
          // Verify virtual 1-step still keeps tail reachable
          const isApple = appleSet.has(nx + "," + ny);
          const nextSnake = [{ x: nx, y: ny }, ...snakeArr];
          if (!isApple) nextSnake.pop();
          if (this.canReachTail(nextSnake, bombSet)) {
            if (stepForward > bestStepGain) {
              bestStepGain = stepForward;
              bestDir = dir;
            }
          }
        }
      }

      return bestDir;
    }

    chooseDirection(snakeArr, currentDir, appleSet, bombSet) {
      const head = snakeArr[0];
      const occupancy = snakeArr.length / this.total;

      // 0. When board is very full (>62%) and snake is cycle-aligned with no bombs blocking,
      //    lock into clean Hamiltonian cycle / shortcuts for a guaranteed 324/324 YOU WIN!
      if (occupancy >= 0.62 && bombSet.size === 0 && this.isCycleAligned(snakeArr)) {
        const hamDir = this.chooseHamiltonianMove(snakeArr, currentDir, appleSet, bombSet);
        if (hamDir) return hamDir;
      }

      // 1. Safe Virtual BFS to nearest apples (avoiding all bombs)
      const candidatePaths = this.bfsToApples(snakeArr, bombSet, appleSet, currentDir);
      for (let i = 0; i < candidatePaths.length; i++) {
        const path = candidatePaths[i];
        if (path.length === 0) continue;

        const simSnake = this.simulatePath(snakeArr, path, appleSet);
        // Immediate full-board win move!
        if (simSnake.length >= this.total) {
          const nextIdx = path[0];
          return this.dirTo(head, nextIdx % this.size, (nextIdx / this.size) | 0);
        }

        if (!this.canReachTail(simSnake, bombSet)) continue;

        // Ensure eating this apple does not trap the snake in a disconnected pocket
        const simHead = simSnake[0];
        const totalFreeAfter = this.countFreeNonBombCells(simSnake, bombSet);
        const reachableAfter = this.floodFillCount(simHead.x, simHead.y, simSnake, bombSet);

        // Require high connectivity (stricter as snake grows longer)
        const minRatio = occupancy > 0.45 ? 0.94 : occupancy > 0.25 ? 0.85 : 0.72;
        if (totalFreeAfter > 4 && reachableAfter < totalFreeAfter * minRatio) {
          continue;
        }

        const nextIdx = path[0];
        return this.dirTo(head, nextIdx % this.size, (nextIdx / this.size) | 0);
      }

      // 2. If cycle-aligned and no safe BFS path, try clean Hamiltonian move
      if (this.isCycleAligned(snakeArr)) {
        const hamDir = this.chooseHamiltonianMove(snakeArr, currentDir, appleSet, bombSet);
        if (hamDir) return hamDir;
      }

      // 3. Smart Spiral / Tail-Chasing Survival (avoids bombs & dead-ends, hugs walls/body)
      this.buildBlockedGrid(snakeArr, bombSet, false);
      const headIdx = this.idx(head.x, head.y);
      const canonicalNextIdx = this.cycleNext[headIdx];
      const safeMoves = [];

      for (let d = 0; d < 4; d++) {
        const dir = DIR_LIST[d];
        if (dir.x === -currentDir.x && dir.y === -currentDir.y) continue;
        const nx = head.x + dir.x;
        const ny = head.y + dir.y;
        if (!this.inBounds(nx, ny)) continue;
        const nIdx = this.idx(nx, ny);
        if (this.blocked[nIdx] === 1) continue;

        const isApple = appleSet.has(nx + "," + ny);
        const nextSnake = [{ x: nx, y: ny }, ...snakeArr];
        if (!isApple) nextSnake.pop();

        const tailDist = this.distanceToTail(nx, ny, nextSnake, bombSet);
        const area = this.floodFillCount(nx, ny, nextSnake, bombSet);
        const totalFree = this.countFreeNonBombCells(nextSnake, bombSet);

        this.buildBlockedGrid(snakeArr, bombSet, false);
        const adj = this.adjacencyScore(nx, ny);
        const straightBonus = (dir.x === currentDir.x && dir.y === currentDir.y) ? 2.5 : 0;
        const cycleAlignBonus = (nIdx === canonicalNextIdx) ? 40 : 0;
        const fullConnBonus = (totalFree > 0 && area >= totalFree - 1) ? 20000 : 0;

        // Avoid stepping into a 1-exit dead-end unless it's our own tail
        const freeExits = 4 - adj;
        const deadEndPenalty = (freeExits <= 0 && tailDist < 0) ? -50000 : 0;

        const score =
          (tailDist >= 0 ? 120000 : 0) +
          fullConnBonus +
          area * 160 +
          (tailDist >= 0 ? tailDist * 6 : 0) +
          adj * 24 +
          cycleAlignBonus +
          straightBonus +
          deadEndPenalty;

        safeMoves.push({ dir, score });
      }

      if (safeMoves.length > 0) {
        safeMoves.sort((a, b) => b.score - a.score);
        return safeMoves[0].dir;
      }

      // 4. Last-resort bomb sacrifice (ONLY when completely boxed in by bombs and survivable)
      if (snakeArr.length - BOMB_DAMAGE >= MIN_SURVIVAL_LENGTH) {
        const bodySet = new Set();
        for (let i = 0; i < snakeArr.length - 1; i++) {
          bodySet.add(snakeArr[i].x + "," + snakeArr[i].y);
        }
        let bestBombDir = null;
        let bestScore = -Infinity;
        for (let d = 0; d < 4; d++) {
          const dir = DIR_LIST[d];
          if (dir.x === -currentDir.x && dir.y === -currentDir.y) continue;
          const nx = head.x + dir.x;
          const ny = head.y + dir.y;
          if (!this.inBounds(nx, ny)) continue;
          if (bodySet.has(nx + "," + ny)) continue;

          const trimmed = snakeArr.slice(0, snakeArr.length - BOMB_DAMAGE);
          const nextSnake = [{ x: nx, y: ny }, ...trimmed];
          nextSnake.pop();
          const tempBombs = new Set(bombSet);
          tempBombs.delete(nx + "," + ny);

          const reachTail = this.canReachTail(nextSnake, tempBombs) ? 10000 : 0;
          const area = this.floodFillCount(nx, ny, nextSnake, tempBombs);
          const score = reachTail + area;
          if (score > bestScore) {
            bestScore = score;
            bestBombDir = dir;
          }
        }
        if (bestBombDir) return bestBombDir;
      }

      return currentDir;
    }

    dirTo(from, tx, ty) {
      const dx = tx - from.x;
      const dy = ty - from.y;
      if (dx === 1) return DIRS.right;
      if (dx === -1) return DIRS.left;
      if (dy === 1) return DIRS.down;
      return DIRS.up;
    }
  }

  // --------------------------------------------------------------------------
  // TikTok Live WebSocket Client (TikFinity Compatible — ws://localhost:21213)
  // --------------------------------------------------------------------------
  class TikTokClient {
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.ws = null;
      this.url = readStorage("snake_ws_url", "ws://localhost:21213");
      this.autoReconnect = readStorage("snake_ws_autoreconnect", "true") !== "false";
      this.manualDisconnect = false;
      this.reconnectTimer = null;
      this.activeStreaks = new Map();
    }

    connect(url) {
      if (url) {
        this.url = url.trim();
        writeStorage("snake_ws_url", this.url);
      }
      this.manualDisconnect = false;
      this.clearReconnect();

      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
        this.ws = null;
      }

      this.callbacks.onStatus("connecting", "Conectando...");
      try {
        this.ws = new WebSocket(this.url);
      } catch (_) {
        this.callbacks.onStatus("off", "Desconectado");
        this.scheduleReconnect();
        return;
      }

      this.ws.onopen = () => {
        this.callbacks.onStatus("on", "Conectado");
        this.callbacks.onLog("WS conectado a " + this.url);
      };

      this.ws.onmessage = (evt) => {
        this.handleRawMessage(evt.data);
      };

      this.ws.onerror = () => {
        // Handled cleanly on onclose without console noise
      };

      this.ws.onclose = () => {
        this.ws = null;
        this.callbacks.onStatus("off", "Desconectado");
        if (!this.manualDisconnect) {
          this.scheduleReconnect();
        }
      };
    }

    disconnect() {
      this.manualDisconnect = true;
      this.clearReconnect();
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
        this.ws = null;
      }
      this.callbacks.onStatus("off", "Desconectado");
    }

    clearReconnect() {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
    }

    scheduleReconnect() {
      if (!this.autoReconnect || this.manualDisconnect) return;
      this.clearReconnect();
      this.reconnectTimer = setTimeout(() => {
        if (!this.ws && !this.manualDisconnect && this.autoReconnect) {
          this.connect(this.url);
        }
      }, 4500);
    }

    handleRawMessage(raw) {
      let msg;
      try {
        msg = typeof raw === "string" ? JSON.parse(raw) : raw;
      } catch (_) {
        return;
      }
      if (!msg || typeof msg !== "object") return;

      const eventName = String(msg.event || msg.type || "").toLowerCase();
      const d = msg.data && typeof msg.data === "object" ? msg.data : msg;

      if (eventName === "gift") {
        this.processGiftPayload(d);
      } else if (eventName === "like") {
        this.processLikePayload(d);
      } else if (eventName === "chat") {
        this.processChatPayload(d);
      }
    }

    extractUser(d) {
      const uniqueId = String(d.uniqueId || d.userId || d.username || "viewer");
      const nickname = String(d.nickname || d.displayName || d.uniqueId || "Viewer");
      const profilePictureUrl = d.profilePictureUrl || d.avatarUrl || d.userProfilePicture || "";
      return { uniqueId, nickname, profilePictureUrl };
    }

    processGiftPayload(d) {
      const user = this.extractUser(d);
      const giftName = String(d.giftName || d.gift || "").trim();
      const diamondCount = Math.max(0, Number(d.diamondCount ?? d.coins ?? d.coinCount ?? 1) || 0);
      const repeatCount = Math.max(1, Number(d.repeatCount ?? d.count ?? 1) || 1);
      const giftType = Number(d.giftType || 0);
      const repeatEnd = Boolean(d.repeatEnd);

      // Deduplicate TikFinity streak updates (repeatEnd false -> true)
      let delta = repeatCount;
      if (giftType === 1) {
        const streakKey = `${user.uniqueId}:${d.giftId || giftName}:${d.groupId || "g"}`;
        const prev = this.activeStreaks.get(streakKey) || 0;
        delta = Math.max(0, repeatCount - prev);
        if (repeatEnd) {
          this.activeStreaks.delete(streakKey);
        } else {
          this.activeStreaks.set(streakKey, repeatCount);
        }
      }

      if (delta <= 0) return;

      const mapped = mapGiftEvent(giftName, diamondCount);
      this.callbacks.onGift({
        user,
        giftKey: mapped.key,
        giftName: giftName || mapped.label,
        type: mapped.type,
        amount: mapped.count * delta,
        coins: (diamondCount || mapped.coins) * delta,
        repeatDelta: delta
      });
    }

    processLikePayload(d) {
      const user = this.extractUser(d);
      const likeCount = Math.max(1, Number(d.likeCount ?? d.count ?? 1) || 1);
      this.callbacks.onLike({ user, likeCount });
    }

    processChatPayload(d) {
      const user = this.extractUser(d);
      const comment = String(d.comment || d.message || "");
      if (comment) {
        this.callbacks.onLog(`💬 ${user.nickname}: ${comment}`);
      }
    }
  }

  function mapGiftEvent(giftName, diamondCount) {
    const n = (giftName || "").toLowerCase();

    if (n.includes("capy") || n.includes("capibara") || n.includes("90bomb")) {
      return GIFT_DEFS.capybara;
    }
    if (n.includes("dino") || n.includes("dinosaur") || n.includes("30bomb")) {
      return GIFT_DEFS.dino;
    }
    if (n.includes("galaxy") || n.includes("galaxia") || n.includes("coraz") || n.includes("heart") || n.includes("universe") || n.includes("300apple")) {
      return GIFT_DEFS.galaxy;
    }
    if (n.includes("donut") || n.includes("doughnut") || n.includes("dona") || n.includes("90apple")) {
      return GIFT_DEFS.donut;
    }
    if (n.includes("ramo") || n.includes("bouquet") || n.includes("rosa grande") || n.includes("30apple")) {
      return GIFT_DEFS.bouquet;
    }
    if (n.includes("rose") || n.includes("rosa") || n.includes("3apple")) {
      return GIFT_DEFS.rose;
    }

    if (diamondCount >= 100) {
      return { key: "galaxy", label: giftName || "Galaxia", type: "apple", count: 300, coins: diamondCount };
    }
    if (diamondCount >= 30) {
      return { key: "donut", label: giftName || "Dona", type: "apple", count: 90, coins: diamondCount };
    }
    if (diamondCount >= 10) {
      return { key: "bouquet", label: giftName || "Ramo", type: "apple", count: 30, coins: diamondCount };
    }
    const apples = Math.max(1, (diamondCount || 1) * 3);
    return { key: "rose", label: giftName || "Rosa", type: "apple", count: apples, coins: Math.max(1, diamondCount || 1) };
  }

  // --------------------------------------------------------------------------
  // Main Snake Game Engine
  // --------------------------------------------------------------------------
  class SnakeGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
      this.stage = document.getElementById("stage");

      // Background DOM references
      this.bgRenderer = new BackgroundRenderer(
        document.getElementById("bg-canvas"),
        document.getElementById("bg-video"),
        document.getElementById("bg-video-dim")
      );

      // Top HUD & Guides DOM references
      this.elStatWins = document.getElementById("stat-wins");
      this.elStatLoss = document.getElementById("stat-loss");
      this.elStatApples = document.getElementById("stat-apples");
      this.elStatBombs = document.getElementById("stat-bombs");
      this.elQueuePill = document.getElementById("queue-pill");
      this.elQueuePillText = document.getElementById("queue-pill-text");
      this.elCameraGuide = document.getElementById("camera-guide");
      this.elToastFeed = document.getElementById("toast-feed");
      this.elGiftLegendCard = document.getElementById("gift-legend-card");

      // Overlays & Modal DOM references
      this.elReadyOverlay = document.getElementById("ready-overlay");
      this.elReadyText = document.getElementById("ready-text");
      this.elRoundModal = document.getElementById("round-modal");
      this.elModalCard = this.elRoundModal ? this.elRoundModal.querySelector(".modal-card") : null;
      this.elModalTitleText = document.getElementById("modal-title-text");
      this.elModalWinsCount = document.getElementById("modal-wins-count");
      this.elModalApplesCount = document.getElementById("modal-apples-count");
      this.elModalBombsCount = document.getElementById("modal-bombs-count");
      this.elModalTimeCount = document.getElementById("modal-time-count");
      this.elTopApplesList = document.getElementById("top-apples-list");
      this.elTopBombsList = document.getElementById("top-bombs-list");
      this.elRestartCountdown = document.getElementById("restart-countdown");

      // D-Pad buttons
      this.dpadBtns = {
        up: document.querySelector('.dpad-btn[data-dir="up"]'),
        down: document.querySelector('.dpad-btn[data-dir="down"]'),
        left: document.querySelector('.dpad-btn[data-dir="left"]'),
        right: document.querySelector('.dpad-btn[data-dir="right"]')
      };

      // Panel 'D' DOM references
      this.elDebugPanel = document.getElementById("debug-panel");
      this.elWsStatusBadge = document.getElementById("ws-status-badge");
      this.elWsUrlInput = document.getElementById("ws-url-input");
      this.elBtnWsToggle = document.getElementById("btn-ws-toggle");
      this.elWsAutoReconnect = document.getElementById("ws-auto-reconnect");
      this.elDbgBgLabel = document.getElementById("dbg-bg-label");
      this.elBgVideoInput = document.getElementById("bg-video-input");
      this.elBtnPickVideo = document.getElementById("btn-pick-video");
      this.elBgVideoFilename = document.getElementById("bg-video-filename");
      this.elBgVideoDimSlider = document.getElementById("bg-video-dim-slider");
      this.elBgVideoDimVal = document.getElementById("bg-video-dim-val");
      this.elChkCameraGuide = document.getElementById("chk-camera-guide");
      this.elChkGiftLegend = document.getElementById("chk-gift-legend");
      this.elDbgToggleAi = document.getElementById("dbg-toggle-ai");
      this.elDbgToggleMute = document.getElementById("dbg-toggle-mute");
      this.elDbgSpeedLabel = document.getElementById("dbg-speed-label");
      this.elDbgVolumeSlider = document.getElementById("dbg-volume-slider");
      this.elDbgVolumeVal = document.getElementById("dbg-volume-val");
      this.elChkDynamicSpeed = document.getElementById("chk-dynamic-speed");
      this.elDbgWasdMode = document.getElementById("dbg-wasd-mode");
      this.elDbgLikeProgress = document.getElementById("dbg-like-progress");
      this.elDebugLog = document.getElementById("debug-log");

      // Subsystems
      this.sound = new SoundEngine();
      this.ai = new SnakeAI(GRID_SIZE);

      // Query param & persisted settings
      const params = new URLSearchParams(window.location.search);
      this.aiMode = params.get("ai") !== "0" && params.get("mode") !== "manual";
      this.wasdSteerMode = false;
      this.speedLevel = this.aiMode ? 8 : 4;
      this.speedCustomized = false;
      this.dynamicSpeed = readStorage("snake_dynamic_speed", "true") !== "false";
      this.currentTickMs = SPEED_TICK_MS[this.speedLevel - 1];

      this.boardTheme = readStorage("snake_board_theme", "sand");
      if (!BOARD_THEMES[this.boardTheme]) this.boardTheme = "sand";

      const savedBg = readStorage("snake_bg_mode", "campfire");
      this.bgMode = BG_MODE_LABELS[savedBg] ? savedBg : "campfire";
      if (this.bgMode === "video") this.bgMode = "campfire"; // Local file cannot persist across reloads

      this.videoDimPercent = Number(readStorage("snake_video_dim", "35")) || 35;
      this.showCameraGuide = readStorage("snake_camera_guide", "false") === "true";
      this.showGiftLegend = readStorage("snake_gift_legend", "false") === "true";

      const savedVol = Number(readStorage("snake_volume", "75"));
      this.volumePercent = Number.isFinite(savedVol) ? Math.max(0, Math.min(100, savedVol)) : 75;
      this.sound.setVolume(this.volumePercent / 100);

      // Session Counters
      this.wins = 0;
      this.losses = 0;
      this.roundNumber = 0;
      this.phase = "ready"; // 'ready' | 'playing' | 'ended'
      this.roundStartTime = 0;
      this.roundDurationSec = 0;

      // Grid & Snake State
      this.snake = [];
      this.prevTail = { x: 0, y: 0 };
      this.grewThisTick = false;
      this.direction = DIRS.right;
      this.inputQueue = [];
      this.apples = new Set();
      this.bombs = new Set();
      this.spawnQueue = [];
      this.spawnQueueHead = 0;

      // Per-round Stats & Leaderboards (TOP APPLES & TOP BOMBS)
      this.applesEaten = 0;
      this.bombsTriggered = 0;
      this.likesBuffer = 0;
      this.roundAppleDonors = new Map();
      this.roundBombDonors = new Map();

      // Combo, Rainbow Streak & Visual FX
      this.comboCount = 0;
      this.lastAppleEatMs = 0;
      this.rainbowAuraUntil = 0;
      this.damageFlashUntil = 0;
      this.shakeUntil = 0;
      this.floatingTexts = [];
      this.particles = [];
      this.shockwaves = [];
      this.spawnPopAnims = new Map();
      this.activeToasts = [];

      // Timing
      this.lastFrameTime = performance.now();
      this.tickAccumulator = 0;
      this.spawnAccumulator = 0;
      this.readyTimerIds = [];
      this.countdownInterval = null;
      this.countdownRemaining = ROUND_RESTART_SECONDS;

      // TikTok WebSocket (preserved intact)
      this.tiktok = new TikTokClient({
        onStatus: (state, text) => this.updateWsStatusUI(state, text),
        onGift: (giftEvt) => this.handleIncomingGift(giftEvt),
        onLike: (likeEvt) => this.handleIncomingLike(likeEvt),
        onLog: (msg) => this.appendLog(msg)
      });

      this.initCanvasDpr();
      this.applyVisualSettings();
      this.bindEvents();
      this.updateStageScale();
      this.syncControlLabels();

      // Initialize WebSocket UI & connect silently (auto-reconnect enabled)
      if (this.elWsUrlInput) this.elWsUrlInput.value = this.tiktok.url;
      if (this.elWsAutoReconnect) this.elWsAutoReconnect.checked = this.tiktok.autoReconnect;
      this.tiktok.connect(this.tiktok.url);

      // Start Round 1
      this.startNewRound();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    initCanvasDpr() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = CANVAS_SIZE * dpr;
      this.canvas.height = CANVAS_SIZE * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    updateStageScale() {
      if (!this.stage) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(vw / STAGE_WIDTH, vh / STAGE_HEIGHT);
      this.stage.style.transform = `scale(${scale})`;
    }

    applyVisualSettings() {
      this.setBackgroundMode(this.bgMode, false);
      this.bgRenderer.setVideoDim(this.videoDimPercent);
      this.setBoardTheme(this.boardTheme, false);
      this.setCameraGuide(this.showCameraGuide, false);
      this.setGiftLegend(this.showGiftLegend, false);

      if (this.elBgVideoDimSlider) this.elBgVideoDimSlider.value = String(this.videoDimPercent);
      if (this.elBgVideoDimVal) this.elBgVideoDimVal.textContent = `${this.videoDimPercent}%`;
      if (this.elDbgVolumeSlider) this.elDbgVolumeSlider.value = String(this.volumePercent);
      if (this.elDbgVolumeVal) this.elDbgVolumeVal.textContent = `${this.volumePercent}%`;
      if (this.elChkDynamicSpeed) this.elChkDynamicSpeed.checked = this.dynamicSpeed;
    }

    setBackgroundMode(mode, persist = true) {
      if (!BG_MODE_LABELS[mode]) return;
      this.bgMode = mode;
      this.bgRenderer.setMode(mode);
      if (persist && mode !== "video") {
        writeStorage("snake_bg_mode", mode);
      }
      if (this.elDbgBgLabel) {
        this.elDbgBgLabel.textContent = BG_MODE_LABELS[mode];
      }
      document.querySelectorAll("[data-bg-mode]").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-bg-mode") === mode);
      });
    }

    setBoardTheme(themeKey, persist = true) {
      if (!BOARD_THEMES[themeKey]) return;
      this.boardTheme = themeKey;
      document.body.classList.remove("theme-sand", "theme-grass");
      document.body.classList.add("theme-" + themeKey);
      if (persist) writeStorage("snake_board_theme", themeKey);

      document.querySelectorAll("[data-board-theme]").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-board-theme") === themeKey);
      });
    }

    setCameraGuide(visible, persist = true) {
      this.showCameraGuide = Boolean(visible);
      if (this.elCameraGuide) this.elCameraGuide.classList.toggle("hidden", !this.showCameraGuide);
      if (this.elChkCameraGuide) this.elChkCameraGuide.checked = this.showCameraGuide;
      if (persist) writeStorage("snake_camera_guide", this.showCameraGuide);
    }

    setGiftLegend(visible, persist = true) {
      this.showGiftLegend = Boolean(visible);
      if (this.elGiftLegendCard) this.elGiftLegendCard.classList.toggle("hidden", !this.showGiftLegend);
      if (this.elChkGiftLegend) this.elChkGiftLegend.checked = this.showGiftLegend;
      if (persist) writeStorage("snake_gift_legend", this.showGiftLegend);
    }

    bindEvents() {
      window.addEventListener("resize", () => this.updateStageScale());

      const unlockAudio = () => this.sound.unlock();
      window.addEventListener("pointerdown", unlockAudio, { once: true });
      window.addEventListener("keydown", unlockAudio, { once: true });

      // Keyboard controls & hotkeys (A, M, D, +, -)
      window.addEventListener("keydown", (e) => {
        const active = document.activeElement;
        if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
          if (active.type === "text" || active.type === "url") {
            if (e.key === "Escape") active.blur();
            return;
          }
        }

        const key = e.key.toLowerCase();
        let handledDir = null;

        if (e.key === "ArrowUp" || (key === "w" && !e.shiftKey)) {
          handledDir = DIRS.up;
        } else if (e.key === "ArrowDown" || (key === "s" && !e.shiftKey)) {
          handledDir = DIRS.down;
        } else if (e.key === "ArrowLeft" || (this.wasdSteerMode && key === "a" && !e.shiftKey)) {
          handledDir = DIRS.left;
        } else if (e.key === "ArrowRight" || (this.wasdSteerMode && key === "d" && !e.shiftKey)) {
          handledDir = DIRS.right;
        }

        if (handledDir) {
          e.preventDefault();
          this.queueManualDirection(handledDir);
          return;
        }

        if (key === "a" && (!this.wasdSteerMode || e.shiftKey)) {
          e.preventDefault();
          this.toggleAI();
          return;
        }

        if (key === "d" && (!this.wasdSteerMode || e.shiftKey)) {
          e.preventDefault();
          this.toggleDebugPanel();
          return;
        }

        if (key === "m") {
          e.preventDefault();
          this.toggleMute();
          return;
        }

        if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") {
          e.preventDefault();
          this.changeSpeed(1);
          return;
        }

        if (e.key === "-" || e.key === "_" || e.code === "NumpadSubtract") {
          e.preventDefault();
          this.changeSpeed(-1);
          return;
        }

        if ((e.key === "Enter" || e.key === " ") && this.phase === "ended") {
          e.preventDefault();
          this.startNewRound();
        }
      });

      // D-Pad manual click support
      Object.entries(this.dpadBtns).forEach(([dirName, btn]) => {
        if (!btn) return;
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          this.sound.unlock();
          this.queueManualDirection(DIRS[dirName]);
        });
      });

      // Close Panel D
      const btnClose = document.getElementById("btn-close-debug");
      if (btnClose) {
        btnClose.addEventListener("click", () => this.toggleDebugPanel(false));
      }

      // WebSocket controls
      if (this.elBtnWsToggle) {
        this.elBtnWsToggle.addEventListener("click", () => {
          if (this.tiktok.ws) {
            this.tiktok.disconnect();
          } else {
            this.tiktok.connect(this.elWsUrlInput ? this.elWsUrlInput.value : this.tiktok.url);
          }
        });
      }

      if (this.elWsAutoReconnect) {
        this.elWsAutoReconnect.addEventListener("change", () => {
          this.tiktok.autoReconnect = this.elWsAutoReconnect.checked;
          writeStorage("snake_ws_autoreconnect", this.tiktok.autoReconnect);
        });
      }

      // Dynamic Background Selector buttons
      document.querySelectorAll("[data-bg-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-bg-mode");
          this.setBackgroundMode(mode, true);
          this.appendLog(`Fondo cambiado a: ${BG_MODE_LABELS[mode] || mode}`);
        });
      });

      // Local Video File Picker
      if (this.elBtnPickVideo && this.elBgVideoInput) {
        this.elBtnPickVideo.addEventListener("click", () => {
          this.elBgVideoInput.click();
        });
        this.elBgVideoInput.addEventListener("change", () => {
          const file = this.elBgVideoInput.files && this.elBgVideoInput.files[0];
          if (!file) return;
          if (this.bgRenderer.setVideoFile(file)) {
            this.bgMode = "video";
            if (this.elDbgBgLabel) this.elDbgBgLabel.textContent = BG_MODE_LABELS.video;
            if (this.elBgVideoFilename) this.elBgVideoFilename.textContent = file.name;
            document.querySelectorAll("[data-bg-mode]").forEach((b) => {
              b.classList.toggle("active", b.getAttribute("data-bg-mode") === "video");
            });
            this.appendLog(`🎬 Video cargado: ${file.name}`);
          }
        });
      }

      // Video Dim Slider
      if (this.elBgVideoDimSlider) {
        this.elBgVideoDimSlider.addEventListener("input", () => {
          const val = Number(this.elBgVideoDimSlider.value) || 0;
          this.videoDimPercent = val;
          this.bgRenderer.setVideoDim(val);
          if (this.elBgVideoDimVal) this.elBgVideoDimVal.textContent = `${val}%`;
          writeStorage("snake_video_dim", val);
        });
      }

      // Board Theme Selector buttons
      document.querySelectorAll("[data-board-theme]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const themeKey = btn.getAttribute("data-board-theme");
          this.setBoardTheme(themeKey, true);
          this.appendLog(`Tema tablero: ${themeKey === "grass" ? "Césped / Morada" : "Arena / Verde"}`);
        });
      });

      // Camera Guide & Gift Legend Checkboxes
      if (this.elChkCameraGuide) {
        this.elChkCameraGuide.addEventListener("change", () => {
          this.setCameraGuide(this.elChkCameraGuide.checked, true);
        });
      }

      if (this.elChkGiftLegend) {
        this.elChkGiftLegend.addEventListener("change", () => {
          this.setGiftLegend(this.elChkGiftLegend.checked, true);
        });
      }

      // AI, Audio, Volume & Speed controls
      if (this.elDbgToggleAi) this.elDbgToggleAi.addEventListener("click", () => this.toggleAI());
      if (this.elDbgToggleMute) this.elDbgToggleMute.addEventListener("click", () => this.toggleMute());

      const btnSpeedDown = document.getElementById("dbg-speed-down");
      const btnSpeedUp = document.getElementById("dbg-speed-up");
      if (btnSpeedDown) btnSpeedDown.addEventListener("click", () => this.changeSpeed(-1));
      if (btnSpeedUp) btnSpeedUp.addEventListener("click", () => this.changeSpeed(1));

      if (this.elDbgVolumeSlider) {
        this.elDbgVolumeSlider.addEventListener("input", () => {
          const val = Number(this.elDbgVolumeSlider.value) || 0;
          this.volumePercent = val;
          this.sound.unlock();
          this.sound.setVolume(val / 100);
          if (this.sound.muted && val > 0) {
            this.sound.setMuted(false);
            this.syncControlLabels();
          }
          if (this.elDbgVolumeVal) this.elDbgVolumeVal.textContent = `${val}%`;
          writeStorage("snake_volume", val);
        });
      }

      if (this.elChkDynamicSpeed) {
        this.elChkDynamicSpeed.addEventListener("change", () => {
          this.dynamicSpeed = this.elChkDynamicSpeed.checked;
          writeStorage("snake_dynamic_speed", this.dynamicSpeed);
          this.appendLog(`Velocidad dinámica: ${this.dynamicSpeed ? "ON" : "OFF"}`);
        });
      }

      if (this.elDbgWasdMode) {
        this.elDbgWasdMode.addEventListener("change", () => {
          this.wasdSteerMode = this.elDbgWasdMode.checked;
          this.appendLog(`WASD puro: ${this.wasdSteerMode ? "ON (Shift+A/D)" : "OFF"}`);
        });
      }

      // Quick round controls: Restart, Force Win, Force Loss
      const btnRestart = document.getElementById("dbg-restart");
      const btnForceWin = document.getElementById("dbg-force-win");
      const btnForceLoss = document.getElementById("dbg-force-loss");
      if (btnRestart) btnRestart.addEventListener("click", () => this.startNewRound());
      if (btnForceWin) btnForceWin.addEventListener("click", () => this.endRound(true));
      if (btnForceLoss) btnForceLoss.addEventListener("click", () => this.endRound(false));

      // Simulator Gift Buttons (all 6)
      document.querySelectorAll("[data-sim-gift]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sound.unlock();
          const giftKey = btn.getAttribute("data-sim-gift");
          this.simulateGift(giftKey);
        });
      });

      // Simulator Like Buttons
      document.querySelectorAll("[data-sim-likes]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sound.unlock();
          const count = parseInt(btn.getAttribute("data-sim-likes"), 10) || 15;
          this.simulateLikes(count);
        });
      });
    }

    // ------------------------------------------------------------------------
    // Mode, Speed, Mute & Panel Toggles
    // ------------------------------------------------------------------------
    toggleAI(force) {
      this.aiMode = typeof force === "boolean" ? force : !this.aiMode;
      this.inputQueue = [];
      if (!this.speedCustomized) {
        this.speedLevel = this.aiMode ? 8 : 4;
      }
      this.syncControlLabels();
      this.appendLog(`Modo cambiado a ${this.aiMode ? "PILOTO IA" : "MANUAL"}`);
    }

    changeSpeed(delta) {
      this.speedCustomized = true;
      this.speedLevel = Math.max(1, Math.min(SPEED_TICK_MS.length, this.speedLevel + delta));
      this.syncControlLabels();
    }

    toggleMute() {
      const muted = this.sound.toggleMute();
      this.syncControlLabels();
      if (!muted) this.sound.unlock();
    }

    toggleDebugPanel(forceOpen) {
      if (!this.elDebugPanel) return;
      const willOpen = typeof forceOpen === "boolean"
        ? forceOpen
        : this.elDebugPanel.classList.contains("hidden");
      this.elDebugPanel.classList.toggle("hidden", !willOpen);
    }

    syncControlLabels() {
      if (this.elDbgToggleAi) {
        this.elDbgToggleAi.textContent = `Modo: ${this.aiMode ? "IA" : "Manual"} (A)`;
      }
      if (this.elDbgSpeedLabel) {
        this.elDbgSpeedLabel.textContent = String(this.speedLevel);
      }
      if (this.elDbgToggleMute) {
        this.elDbgToggleMute.textContent = `Audio: ${this.sound.muted ? "Silencio" : "Activo"} (M)`;
      }
    }

    // ------------------------------------------------------------------------
    // Round Lifecycle
    // ------------------------------------------------------------------------
    clearTimers() {
      this.readyTimerIds.forEach((id) => clearTimeout(id));
      this.readyTimerIds = [];
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
        this.countdownInterval = null;
      }
    }

    startNewRound() {
      this.clearTimers();
      this.roundNumber += 1;

      this.snake = [
        { x: 5, y: 9 },
        { x: 4, y: 9 },
        { x: 3, y: 9 }
      ];
      this.prevTail = { x: 3, y: 9 };
      this.grewThisTick = false;
      this.direction = DIRS.right;
      this.inputQueue = [];

      this.apples.clear();
      this.bombs.clear();
      this.spawnQueue = [];
      this.spawnQueueHead = 0;

      this.applesEaten = 0;
      this.bombsTriggered = 0;
      this.likesBuffer = 0;
      this.roundAppleDonors.clear();
      this.roundBombDonors.clear();

      this.comboCount = 0;
      this.lastAppleEatMs = 0;
      this.rainbowAuraUntil = 0;
      this.damageFlashUntil = 0;
      this.shakeUntil = 0;
      this.floatingTexts = [];
      this.particles = [];
      this.shockwaves = [];
      this.spawnPopAnims.clear();

      this.tickAccumulator = 0;
      this.spawnAccumulator = 0;
      this.roundDurationSec = 0;
      this.currentTickMs = SPEED_TICK_MS[this.speedLevel - 1] || 54;

      // Spawn initial apple
      this.spawnItemImmediate("apple");

      if (this.elRoundModal) this.elRoundModal.classList.add("hidden");
      this.phase = "ready";
      this.updateDpadUI();
      this.updateHudCountersUI();
      this.updateLikeProgressUI();
      this.updateQueuePillUI();

      if (this.elReadyOverlay && this.elReadyText) {
        this.elReadyOverlay.classList.remove("hidden");
        this.elReadyText.classList.remove("go-state");
        this.elReadyText.textContent = "GET READY";
        this.retriggerAnimation(this.elReadyText);
      }
      this.sound.playCountdownTick(false);

      const t1 = setTimeout(() => {
        if (this.phase !== "ready") return;
        if (this.elReadyText) {
          this.elReadyText.textContent = "GO!";
          this.elReadyText.classList.add("go-state");
          this.retriggerAnimation(this.elReadyText);
        }
        this.sound.playCountdownTick(true);
      }, 750);

      const t2 = setTimeout(() => {
        if (this.phase !== "ready") return;
        if (this.elReadyOverlay) this.elReadyOverlay.classList.add("hidden");
        this.phase = "playing";
        this.roundStartTime = performance.now();
        this.tickAccumulator = 0;
      }, 1250);

      this.readyTimerIds.push(t1, t2);
    }

    retriggerAnimation(el) {
      if (!el) return;
      el.style.animation = "none";
      void el.offsetWidth;
      el.style.animation = "";
    }

    endRound(isWin) {
      if (this.phase === "ended") return;
      this.clearTimers();
      this.phase = "ended";
      if (this.elReadyOverlay) this.elReadyOverlay.classList.add("hidden");

      if (isWin) {
        this.wins += 1;
      } else {
        this.losses += 1;
      }

      if (this.roundStartTime > 0) {
        this.roundDurationSec = Math.max(0, Math.floor((performance.now() - this.roundStartTime) / 1000));
      }

      this.updateHudCountersUI();
      this.sound.playRoundEnd(isWin);
      this.populateRoundModal(isWin);

      if (this.elRoundModal) this.elRoundModal.classList.remove("hidden");

      this.countdownRemaining = ROUND_RESTART_SECONDS;
      if (this.elRestartCountdown) {
        this.elRestartCountdown.textContent = String(this.countdownRemaining);
      }

      this.countdownInterval = setInterval(() => {
        this.countdownRemaining -= 1;
        if (this.countdownRemaining <= 0) {
          this.clearTimers();
          this.startNewRound();
        } else if (this.elRestartCountdown) {
          this.elRestartCountdown.textContent = String(this.countdownRemaining);
        }
      }, 1000);

      this.appendLog(isWin ? `🏆 YOU WIN! (WINS: ${this.wins})` : `💀 ROUND OVER (LOSS: ${this.losses})`);
    }

    // ------------------------------------------------------------------------
    // Manual Input Queue
    // ------------------------------------------------------------------------
    queueManualDirection(dir) {
      if (this.aiMode) return;
      if (this.phase !== "playing" && this.phase !== "ready") return;

      const lastPlanned = this.inputQueue.length > 0
        ? this.inputQueue[this.inputQueue.length - 1]
        : this.direction;

      if (dir.x === lastPlanned.x && dir.y === lastPlanned.y) return;
      if (dir.x === -lastPlanned.x && dir.y === -lastPlanned.y) return;

      if (this.inputQueue.length < 2) {
        this.inputQueue.push(dir);
      }
    }

    // ------------------------------------------------------------------------
    // Smart Spawn Queue (batches large waves & never places bombs in front of head)
    // ------------------------------------------------------------------------
    enqueueItems(type, count) {
      for (let i = 0; i < count; i++) {
        this.spawnQueue.push(type);
      }
      this.updateQueuePillUI();
    }

    getRemainingQueueCount() {
      return Math.max(0, this.spawnQueue.length - this.spawnQueueHead);
    }

    compactSpawnQueue() {
      if (this.spawnQueueHead > 256) {
        this.spawnQueue = this.spawnQueue.slice(this.spawnQueueHead);
        this.spawnQueueHead = 0;
      }
    }

    getFreeCells(minHeadDistForBomb) {
      const occupied = new Set();
      for (let i = 0; i < this.snake.length; i++) {
        occupied.add(this.snake[i].x + "," + this.snake[i].y);
      }
      this.apples.forEach((k) => occupied.add(k));
      this.bombs.forEach((k) => occupied.add(k));

      const head = this.snake[0];
      const forwardSafe = new Set();
      if (head && minHeadDistForBomb > 0) {
        for (let step = 1; step <= 3; step++) {
          forwardSafe.add(`${head.x + this.direction.x * step},${head.y + this.direction.y * step}`);
        }
      }

      const cells = [];
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const key = x + "," + y;
          if (occupied.has(key)) continue;
          if (minHeadDistForBomb > 0 && head) {
            if (forwardSafe.has(key)) continue;
            const md = Math.abs(x - head.x) + Math.abs(y - head.y);
            if (md < minHeadDistForBomb) continue;
          }
          cells.push({ x, y, key });
        }
      }
      return cells;
    }

    spawnItemImmediate(type) {
      let candidates = this.getFreeCells(type === "bomb" ? 3 : 0);
      if (type === "bomb" && candidates.length === 0) {
        candidates = this.getFreeCells(2);
      }
      if (candidates.length === 0) return false;

      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (type === "apple") {
        this.apples.add(pick.key);
      } else {
        this.bombs.add(pick.key);
      }
      this.spawnPopAnims.set(pick.key, performance.now());
      return true;
    }

    processSpawnQueueWave(dtMs) {
      const remaining = this.getRemainingQueueCount();
      if (remaining === 0) {
        if (this.apples.size === 0 && this.snake.length + this.bombs.size < TOTAL_CELLS) {
          this.spawnItemImmediate("apple");
          this.updateHudCountersUI();
        }
        return;
      }

      this.spawnAccumulator += dtMs;
      if (this.spawnAccumulator < 48) return;
      this.spawnAccumulator = 0;

      const batchSize = remaining > 120 ? 9 : remaining > 40 ? 6 : 4;
      let spawnedAny = false;

      for (let i = 0; i < batchSize && this.spawnQueueHead < this.spawnQueue.length; i++) {
        const nextType = this.spawnQueue[this.spawnQueueHead];
        if (!this.spawnItemImmediate(nextType)) {
          break;
        }
        this.spawnQueueHead++;
        spawnedAny = true;
      }

      this.compactSpawnQueue();
      if (spawnedAny) {
        this.updateQueuePillUI();
        this.updateHudCountersUI();
      }
    }

    // ------------------------------------------------------------------------
    // Dynamic Speed Calculation
    // ------------------------------------------------------------------------
    getTargetTickMs() {
      let effectiveLevel = this.speedLevel;
      if (this.dynamicSpeed) {
        const activeApples = this.apples.size;
        if (activeApples >= 45) effectiveLevel += 3;
        else if (activeApples >= 18) effectiveLevel += 2;
        else if (activeApples >= 6) effectiveLevel += 1;
      }
      const clamped = Math.max(1, Math.min(SPEED_TICK_MS.length, effectiveLevel));
      return SPEED_TICK_MS[clamped - 1];
    }

    // ------------------------------------------------------------------------
    // Simulation Tick
    // ------------------------------------------------------------------------
    stepSimulation(now) {
      if (this.phase !== "playing") return;

      if (this.aiMode) {
        this.direction = this.ai.chooseDirection(this.snake, this.direction, this.apples, this.bombs);
      } else if (this.inputQueue.length > 0) {
        this.direction = this.inputQueue.shift();
      }

      this.updateDpadUI();

      const head = this.snake[0];
      const nx = head.x + this.direction.x;
      const ny = head.y + this.direction.y;

      // Wall collision
      if (nx < 0 || ny < 0 || nx >= GRID_SIZE || ny >= GRID_SIZE) {
        this.spawnBombExplosion(head.x, head.y, 26);
        this.shakeUntil = now + 260;
        this.endRound(false);
        return;
      }

      const nextKey = nx + "," + ny;
      const willEatApple = this.apples.has(nextKey);
      const willHitBomb = this.bombs.has(nextKey);

      this.prevTail = { ...this.snake[this.snake.length - 1] };

      // Self-collision check (tail vacates unless eating)
      const checkLen = willEatApple ? this.snake.length : this.snake.length - 1;
      for (let i = 0; i < checkLen; i++) {
        if (this.snake[i].x === nx && this.snake[i].y === ny) {
          this.spawnBombExplosion(nx, ny, 26);
          this.shakeUntil = now + 260;
          this.endRound(false);
          return;
        }
      }

      this.snake.unshift({ x: nx, y: ny });
      this.grewThisTick = willEatApple;

      if (willEatApple) {
        this.apples.delete(nextKey);
        this.applesEaten += 1;

        // Streak / combo tracking for rainbow aura & rising marimba tone
        if (now - this.lastAppleEatMs <= 1650) {
          this.comboCount += 1;
        } else {
          this.comboCount = 1;
        }
        this.lastAppleEatMs = now;

        if (this.comboCount >= 2) {
          this.rainbowAuraUntil = now + 1500;
        }

        this.sound.playEat(this.comboCount);
        this.spawnAppleParticles(nx, ny, this.comboCount >= 3);

        const textColor = this.comboCount >= 5 ? "#FDE047" : "#4ADE80";
        this.addFloatingText(nx, ny, `+${this.comboCount}`, textColor, "#052E16", this.comboCount >= 5);

        // Full board victory check!
        if (this.snake.length >= TOTAL_CELLS) {
          this.updateHudCountersUI();
          this.endRound(true);
          return;
        }

        if (this.apples.size === 0 && this.getRemainingQueueCount() === 0) {
          this.spawnItemImmediate("apple");
        }
      } else {
        this.snake.pop();
      }

      // Bomb collision check
      if (willHitBomb) {
        this.bombs.delete(nextKey);
        this.bombsTriggered += 1;
        this.comboCount = 0;
        this.rainbowAuraUntil = 0;

        this.sound.playBomb();
        this.damageFlashUntil = now + 520;
        this.shakeUntil = now + 340;

        // Double luminous shockwave (orange core + red outer halo)
        this.shockwaves.push({
          x: (nx + 0.5) * CELL_SIZE,
          y: (ny + 0.5) * CELL_SIZE,
          start: now,
          duration: 420
        });
        this.spawnBombExplosion(nx, ny, 38);
        this.addFloatingText(nx, ny, `-${BOMB_DAMAGE}`, "#FF3B30", "#450A0A", true);

        const actualCut = Math.min(BOMB_DAMAGE, this.snake.length);
        if (this.snake.length - BOMB_DAMAGE < MIN_SURVIVAL_LENGTH) {
          this.snake = this.snake.slice(0, Math.max(2, this.snake.length - actualCut));
          this.prevTail = { ...this.snake[this.snake.length - 1] };
          this.updateHudCountersUI();
          this.endRound(false);
          return;
        }

        const cutStart = this.snake.length - BOMB_DAMAGE;
        for (let i = cutStart; i < this.snake.length; i += 2) {
          this.spawnSmokePuffs(this.snake[i].x, this.snake[i].y, 3);
        }
        this.snake = this.snake.slice(0, cutStart);
        this.prevTail = { ...this.snake[this.snake.length - 1] };
      }

      this.updateHudCountersUI();
    }

    // ------------------------------------------------------------------------
    // TikTok Gifts, Likes & Offline Simulator Handlers
    // ------------------------------------------------------------------------
    recordDonorTotal(map, user, amount) {
      if (amount <= 0) return;
      const userKey = user.uniqueId.toLowerCase();
      const existing = map.get(userKey);
      if (existing) {
        existing.total += amount;
        existing.nickname = user.nickname || existing.nickname;
        if (user.profilePictureUrl) existing.avatar = user.profilePictureUrl;
      } else {
        map.set(userKey, {
          uniqueId: user.uniqueId,
          nickname: user.nickname,
          avatar: user.profilePictureUrl || makeSvgAvatar(user.nickname, user.colors),
          total: amount
        });
      }
    }

    handleIncomingGift(evt) {
      const { user, giftName, type, amount, coins } = evt;
      const avatarUrl = user.profilePictureUrl || makeSvgAvatar(user.nickname, user.colors);

      if (type === "apple") {
        this.recordDonorTotal(this.roundAppleDonors, user, amount);
      } else {
        this.recordDonorTotal(this.roundBombDonors, user, amount);
      }

      this.sound.playGift(coins);
      this.enqueueItems(type, amount);

      const emoji = type === "apple" ? "🍎" : "💣";
      this.pushToast({
        avatar: avatarUrl,
        name: user.nickname,
        actionText: `sent ${giftName}`,
        highlightText: `(+${amount} ${emoji})`,
        kind: type
      });

      this.appendLog(`🎁 ${user.nickname} → ${giftName} (+${amount} ${emoji})`);
    }

    handleIncomingLike({ user, likeCount }) {
      const avatarUrl = user.profilePictureUrl || makeSvgAvatar(user.nickname, user.colors);

      this.likesBuffer += likeCount;
      let spawnedApples = 0;
      while (this.likesBuffer >= LIKES_PER_APPLE) {
        this.likesBuffer -= LIKES_PER_APPLE;
        spawnedApples += 1;
      }

      if (spawnedApples > 0) {
        this.recordDonorTotal(this.roundAppleDonors, user, spawnedApples);
        this.enqueueItems("apple", spawnedApples);
        this.sound.playGift(1);
        this.pushToast({
          avatar: avatarUrl,
          name: user.nickname,
          actionText: `sent ${likeCount} Taps`,
          highlightText: `(+${spawnedApples} 🍎)`,
          kind: "like"
        });
        this.appendLog(`❤ ${user.nickname} (${likeCount} taps) → +${spawnedApples} 🍎`);
      } else {
        this.appendLog(`❤ ${user.nickname} +${likeCount} taps`);
      }

      this.updateLikeProgressUI();
    }

    pickRandomMockUser() {
      const u = MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)];
      return {
        uniqueId: u.uniqueId,
        nickname: u.nickname,
        profilePictureUrl: makeSvgAvatar(u.nickname, u.colors),
        colors: u.colors
      };
    }

    simulateGift(giftKey) {
      const def = GIFT_DEFS[giftKey];
      if (!def) return;
      const user = this.pickRandomMockUser();
      this.handleIncomingGift({
        user,
        giftKey: def.key,
        giftName: def.label,
        type: def.type,
        amount: def.count,
        coins: def.coins,
        repeatDelta: 1
      });
    }

    simulateLikes(count) {
      const user = this.pickRandomMockUser();
      this.handleIncomingLike({ user, likeCount: count });
    }

    // ------------------------------------------------------------------------
    // Floating Toasts Feed (Top-Right, Max 2 Visible)
    // ------------------------------------------------------------------------
    pushToast({ avatar, name, actionText, highlightText, kind }) {
      if (!this.elToastFeed) return;

      // Enforce max 2 visible toasts at once
      while (this.activeToasts.length >= MAX_VISIBLE_TOASTS) {
        const oldest = this.activeToasts.shift();
        this.dismissToastRecord(oldest, true);
      }

      const item = document.createElement("div");
      item.className = `toast-item toast-${kind || "apple"}`;

      const img = document.createElement("img");
      img.className = "toast-avatar";
      img.alt = name;
      setImgWithFallback(img, avatar, name);

      const body = document.createElement("div");
      body.className = "toast-body";

      const userEl = document.createElement("div");
      userEl.className = "toast-user";
      userEl.textContent = name;

      const msgEl = document.createElement("div");
      msgEl.className = "toast-msg";
      msgEl.appendChild(document.createTextNode(actionText + " "));

      const hl = document.createElement("span");
      hl.className = `toast-highlight-${kind || "apple"}`;
      hl.textContent = highlightText;
      msgEl.appendChild(hl);

      body.appendChild(userEl);
      body.appendChild(msgEl);
      item.appendChild(img);
      item.appendChild(body);

      this.elToastFeed.appendChild(item);

      const record = { el: item, timer: null };
      record.timer = setTimeout(() => {
        const idx = this.activeToasts.indexOf(record);
        if (idx !== -1) this.activeToasts.splice(idx, 1);
        this.dismissToastRecord(record, false);
      }, 3600);

      this.activeToasts.push(record);
    }

    dismissToastRecord(record, immediate) {
      if (!record || !record.el) return;
      if (record.timer) {
        clearTimeout(record.timer);
        record.timer = null;
      }
      const el = record.el;
      if (immediate) {
        if (el.parentNode) el.parentNode.removeChild(el);
        return;
      }
      el.classList.add("toast-leaving");
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 320);
    }

    // ------------------------------------------------------------------------
    // HUD, Modal & Panel UI Updates
    // ------------------------------------------------------------------------
    formatMMSS(totalSec) {
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    updateHudCountersUI() {
      if (this.elStatWins) this.elStatWins.textContent = String(this.wins);
      if (this.elStatLoss) this.elStatLoss.textContent = String(this.losses);
      if (this.elStatApples) this.elStatApples.textContent = String(this.applesEaten);
      if (this.elStatBombs) this.elStatBombs.textContent = String(this.bombs.size);
    }

    updateQueuePillUI() {
      if (!this.elQueuePill || !this.elQueuePillText) return;
      const rem = this.getRemainingQueueCount();
      if (rem > 0) {
        this.elQueuePillText.textContent = `+${rem} EN COLA`;
        this.elQueuePill.classList.remove("hidden");
      } else {
        this.elQueuePill.classList.add("hidden");
      }
    }

    updateDpadUI() {
      Object.entries(this.dpadBtns).forEach(([dirName, btn]) => {
        if (btn) btn.classList.toggle("active", this.direction.name === dirName);
      });
    }

    updateLikeProgressUI() {
      if (this.elDbgLikeProgress) {
        this.elDbgLikeProgress.textContent = `${this.likesBuffer} / ${LIKES_PER_APPLE} → 🍎`;
      }
    }

    updateWsStatusUI(state, text) {
      if (this.elWsStatusBadge) {
        this.elWsStatusBadge.className = "ws-badge ws-" + state;
        this.elWsStatusBadge.textContent = text;
      }
      if (this.elBtnWsToggle) {
        this.elBtnWsToggle.textContent = state === "on" || state === "connecting" ? "Desconectar" : "Conectar";
      }
    }

    appendLog(text) {
      if (!this.elDebugLog) return;
      const entry = document.createElement("div");
      entry.className = "debug-log-entry";
      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      entry.textContent = `[${timeStr}] ${text}`;
      this.elDebugLog.prepend(entry);
      while (this.elDebugLog.children.length > 40) {
        this.elDebugLog.removeChild(this.elDebugLog.lastChild);
      }
    }

    populateRoundModal(isWin) {
      if (this.elModalTitleText) {
        this.elModalTitleText.textContent = isWin ? "YOU WIN!" : "ROUND OVER";
        this.elModalTitleText.classList.toggle("modal-title-win", isWin);
        this.elModalTitleText.classList.toggle("modal-title-loss", !isWin);
      }
      if (this.elModalCard) {
        this.elModalCard.classList.toggle("is-loss", !isWin);
      }
      if (this.elModalWinsCount) this.elModalWinsCount.textContent = String(this.wins);
      if (this.elModalApplesCount) this.elModalApplesCount.textContent = String(this.applesEaten);
      if (this.elModalBombsCount) this.elModalBombsCount.textContent = String(this.bombsTriggered);
      if (this.elModalTimeCount) this.elModalTimeCount.textContent = this.formatMMSS(this.roundDurationSec);

      const topApples = Array.from(this.roundAppleDonors.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 3);

      const topBombs = Array.from(this.roundBombDonors.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 3);

      this.renderTop3Column(this.elTopApplesList, topApples, "🍎");
      this.renderTop3Column(this.elTopBombsList, topBombs, "💣");
    }

    renderTop3Column(container, list, unitIcon) {
      if (!container) return;
      container.innerHTML = "";
      for (let i = 0; i < 3; i++) {
        const item = list[i];
        const row = document.createElement("div");
        row.className = "rank-entry";

        const medal = document.createElement("span");
        medal.className = `rank-medal rank-medal-${i + 1}`;
        medal.textContent = `#${i + 1}`;

        const img = document.createElement("img");
        img.className = "rank-avatar";
        img.alt = item ? item.nickname : "Empty";
        if (item) {
          setImgWithFallback(img, item.avatar, item.nickname);
        } else {
          img.src = makeSvgAvatar("?", ["#1E293B", "#0F172A"]);
          img.style.opacity = "0.35";
        }

        const nameEl = document.createElement("span");
        nameEl.className = "rank-name" + (item ? "" : " empty");
        nameEl.textContent = item ? item.nickname : "—";

        const totalEl = document.createElement("span");
        totalEl.className = "rank-total";
        totalEl.textContent = item ? `${item.total}` : "0";
        totalEl.title = `${totalEl.textContent} ${unitIcon}`;

        row.appendChild(medal);
        row.appendChild(img);
        row.appendChild(nameEl);
        row.appendChild(totalEl);
        container.appendChild(row);
      }
    }

    // ------------------------------------------------------------------------
    // Visual Particle & Floating Text FX
    // ------------------------------------------------------------------------
    spawnAppleParticles(gx, gy, isRainbowStreak) {
      const cx = (gx + 0.5) * CELL_SIZE;
      const cy = (gy + 0.5) * CELL_SIZE;
      const colors = isRainbowStreak
        ? ["#FF4D6D", "#FACC15", "#4ADE80", "#38BDF8", "#C084FC", "#FFFFFF"]
        : ["#EF4444", "#FCA5A5", "#22C55E", "#FDE047"];

      const count = isRainbowStreak ? 16 : 12;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.38;
        const spd = 1.8 + Math.random() * 3.8;
        this.particles.push({
          kind: "spark",
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2.5 + Math.random() * 3.4,
          color: colors[i % colors.length],
          life: 1,
          decay: 0.03 + Math.random() * 0.02
        });
      }
    }

    spawnBombExplosion(gx, gy, sparkCount) {
      const cx = (gx + 0.5) * CELL_SIZE;
      const cy = (gy + 0.5) * CELL_SIZE;
      const sparkColors = ["#F97316", "#EF4444", "#FACC15", "#FFFBEB", "#FB923C"];

      // Expanding warm/dark smoke clouds
      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 2.4;
        this.particles.push({
          kind: "smoke",
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.5,
          r: 9 + Math.random() * 11,
          color: i % 2 === 0 ? "#475569" : "#334155",
          life: 0.85,
          decay: 0.018 + Math.random() * 0.012
        });
      }

      // Fast fiery sparks
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.6 + Math.random() * 6.8;
        this.particles.push({
          kind: "spark",
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2.6 + Math.random() * 4.4,
          color: sparkColors[i % sparkColors.length],
          life: 1,
          decay: 0.024 + Math.random() * 0.024
        });
      }
    }

    spawnSmokePuffs(gx, gy, count) {
      const cx = (gx + 0.5) * CELL_SIZE;
      const cy = (gy + 0.5) * CELL_SIZE;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.7 + Math.random() * 1.8;
        this.particles.push({
          kind: "smoke",
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.4,
          r: 7 + Math.random() * 8,
          color: "#64748B",
          life: 0.72,
          decay: 0.026
        });
      }
    }

    addFloatingText(gx, gy, text, fillColor, strokeColor, large = false) {
      if (this.floatingTexts.length >= 28) {
        this.floatingTexts.shift();
      }
      this.floatingTexts.push({
        x: (gx + 0.5) * CELL_SIZE,
        y: (gy + 0.3) * CELL_SIZE,
        text,
        fillColor,
        strokeColor,
        large,
        life: 1,
        vy: large ? -1.45 : -1.15
      });
    }

    // ------------------------------------------------------------------------
    // Main 60 FPS Loop & Canvas Rendering
    // ------------------------------------------------------------------------
    loop(now) {
      const rawDt = now - this.lastFrameTime;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(0, rawDt), 100);
      const dtSec = dt / 1000;

      // Render animated dynamic background (Campfire / Dark Grid)
      this.bgRenderer.render(now, dtSec);

      // Smoothly adapt tick interval when Dynamic Speed is enabled
      const targetTickMs = this.getTargetTickMs();
      this.currentTickMs += (targetTickMs - this.currentTickMs) * 0.14;
      const tickMs = Math.max(20, this.currentTickMs);

      if (this.phase === "playing") {
        this.tickAccumulator += dt;
        while (this.tickAccumulator >= tickMs && this.phase === "playing") {
          this.tickAccumulator -= tickMs;
          this.stepSimulation(now);
        }
        this.processSpawnQueueWave(dt);
      }

      const alpha = this.phase === "playing"
        ? Math.min(1, this.tickAccumulator / tickMs)
        : 1;

      this.updateFX();
      this.renderBoard(now, alpha);

      requestAnimationFrame((ts) => this.loop(ts));
    }

    updateFX() {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === "smoke") {
          p.vx *= 0.95;
          p.vy *= 0.95;
          p.r += 0.28;
        } else {
          p.vx *= 0.93;
          p.vy *= 0.93;
        }
        p.life -= p.decay;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const f = this.floatingTexts[i];
        f.y += f.vy;
        f.life -= 0.022;
        if (f.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    renderBoard(_rafNow, alpha) {
      if (!this.ctx) return;
      const now = performance.now();
      const ctx = this.ctx;
      const theme = BOARD_THEMES[this.boardTheme] || BOARD_THEMES.sand;

      ctx.save();

      // Screen shake on bomb / crash
      if (now < this.shakeUntil) {
        const mag = 6.5 * Math.min(1, Math.max(0, (this.shakeUntil - now) / 340));
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // 1. Board Background + Soft Checkerboard & Delicate Grid Texture
      ctx.fillStyle = theme.boardLight;
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      ctx.fillStyle = theme.boardDark;
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if ((x + y) % 2 === 1) {
            ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
          }
        }
      }

      // Subtle hairline grid texture
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < GRID_SIZE; i++) {
        const pos = i * CELL_SIZE + 0.5;
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, CANVAS_SIZE);
        ctx.moveTo(0, pos);
        ctx.lineTo(CANVAS_SIZE, pos);
      }
      ctx.stroke();

      // 2. Apples
      this.apples.forEach((key) => {
        const comma = key.indexOf(",");
        const gx = parseInt(key.slice(0, comma), 10);
        const gy = parseInt(key.slice(comma + 1), 10);
        this.drawApple(ctx, gx, gy, key, now);
      });

      // 3. Bombs
      this.bombs.forEach((key) => {
        const comma = key.indexOf(",");
        const gx = parseInt(key.slice(0, comma), 10);
        const gy = parseInt(key.slice(comma + 1), 10);
        this.drawBomb(ctx, gx, gy, key, now);
      });

      // 4. Luminous Orange/Red Bomb Shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        const t = Math.max(0, (now - sw.start) / sw.duration);
        if (t >= 1) {
          this.shockwaves.splice(i, 1);
          continue;
        }
        const outerR = Math.max(2, 16 + t * CELL_SIZE * 2.7);
        const innerR = Math.max(2, 8 + t * CELL_SIZE * 1.85);

        ctx.save();
        // Outer red-orange glow ring
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, outerR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(239, 68, 68, ${(1 - t) * 0.72})`;
        ctx.lineWidth = Math.max(1, 9 * (1 - t));
        ctx.stroke();

        // Inner bright amber-gold blast ring
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, innerR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - t) * 0.9})`;
        ctx.lineWidth = Math.max(1, 5 * (1 - t));
        ctx.stroke();
        ctx.restore();
      }

      // 5. Polished 3D Tubular Snake + Rainbow Burst Aura
      this.drawSnake(ctx, now, alpha, theme);

      // 6. Smoke & Spark Particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * (p.kind === "smoke" ? 0.55 : 1));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.r), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Ascending Floating Texts (+1, +5, -15)
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const f = this.floatingTexts[i];
        ctx.save();
        ctx.globalAlpha = Math.min(1, Math.max(0, f.life * 1.4));
        ctx.font = f.large
          ? '900 36px "Cascadia Mono", "Consolas", sans-serif'
          : '900 25px "Cascadia Mono", "Consolas", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = f.large ? 6 : 4.5;
        ctx.lineJoin = "round";
        ctx.strokeStyle = f.strokeColor;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.fillColor;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();
    }

    getSpawnScale(key, now) {
      const t0 = this.spawnPopAnims.get(key);
      if (!t0) return 1;
      const elapsed = Math.max(0, now - t0);
      if (elapsed >= 220) {
        this.spawnPopAnims.delete(key);
        return 1;
      }
      const p = elapsed / 220;
      const scale = p < 0.7 ? 0.42 + (p / 0.7) * 0.72 : 1.14 - ((p - 0.7) / 0.3) * 0.14;
      return Math.max(0.35, scale);
    }

    drawApple(ctx, gx, gy, key, now) {
      const cx = (gx + 0.5) * CELL_SIZE;
      const cy = (gy + 0.54) * CELL_SIZE;
      const pop = this.getSpawnScale(key, now);
      const pulse = 1 + Math.sin(now * 0.005 + gx * 0.7 + gy) * 0.035;
      const r = CELL_SIZE * 0.35 * pop * pulse;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, r * 0.95, r * 0.82, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy Red Apple
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.12, 0, 0, r * 1.15);
      grad.addColorStop(0, "#FF6B6B");
      grad.addColorStop(0.55, "#EF233C");
      grad.addColorStop(1, "#9B0E20");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.bezierCurveTo(r * 0.6, -r * 1.12, r * 1.18, -r * 0.5, r * 0.96, r * 0.25);
      ctx.bezierCurveTo(r * 0.76, r * 0.92, r * 0.22, r * 1.0, 0, r * 0.85);
      ctx.bezierCurveTo(-r * 0.22, r * 1.0, -r * 0.76, r * 0.92, -r * 0.96, r * 0.25);
      ctx.bezierCurveTo(-r * 1.18, -r * 0.5, -r * 0.6, -r * 1.12, 0, -r * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "#7F1D1D";
      ctx.stroke();

      // Specular highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, -r * 0.32, r * 0.18, r * 0.32, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = "#78350F";
      ctx.lineWidth = Math.max(2.5, r * 0.14);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.08, -r * 1.05, r * 0.24, -r * 1.12);
      ctx.stroke();

      // Leaf
      ctx.fillStyle = "#22C55E";
      ctx.strokeStyle = "#15803D";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.05, -r * 0.88);
      ctx.quadraticCurveTo(r * 0.65, -r * 1.28, r * 0.78, -r * 0.78);
      ctx.quadraticCurveTo(r * 0.38, -r * 0.56, r * 0.05, -r * 0.88);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    drawBomb(ctx, gx, gy, key, now) {
      const cx = (gx + 0.5) * CELL_SIZE;
      const cy = (gy + 0.56) * CELL_SIZE;
      const pop = this.getSpawnScale(key, now);
      const r = CELL_SIZE * 0.35 * pop;

      ctx.save();
      ctx.translate(cx, cy);

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, r * 0.94, r * 0.85, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fuse Cap
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-r * 0.26, -r * 1.08, r * 0.52, r * 0.3, 3);
      ctx.fill();
      ctx.stroke();

      // Bomb Body
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      grad.addColorStop(0, "#475569");
      grad.addColorStop(0.35, "#1E293B");
      grad.addColorStop(1, "#090D12");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#020617";
      ctx.stroke();

      // Metallic highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, -r * 0.34, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
      ctx.fill();

      // Curved Fuse
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = Math.max(2.4, r * 0.14);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.08);
      ctx.quadraticCurveTo(r * 0.25, -r * 1.48, r * 0.62, -r * 1.28);
      ctx.stroke();

      // Animated Spark
      const tipX = r * 0.62;
      const tipY = -r * 1.28;
      const flicker = 0.75 + Math.sin(now * 0.03 + gx * 3 + gy) * 0.25;

      ctx.fillStyle = "rgba(251, 146, 60, 0.5)";
      ctx.beginPath();
      ctx.arc(tipX, tipY, r * 0.36 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FEF08A";
      ctx.beginPath();
      ctx.arc(tipX, tipY, r * 0.17 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#F97316";
      ctx.lineWidth = 1.6;
      for (let s = 0; s < 4; s++) {
        const a = now * 0.015 + Math.PI * 0.5 * s;
        const len = r * (0.24 + (s % 2) * 0.12) * flicker;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX + Math.cos(a) * len, tipY + Math.sin(a) * len);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawSnake(ctx, now, alpha, theme) {
      if (this.snake.length === 0) return;

      const cellCenter = (c) => ({
        x: (c.x + 0.5) * CELL_SIZE,
        y: (c.y + 0.5) * CELL_SIZE
      });

      const headCell = this.snake[0];
      const neckCell = this.snake.length > 1 ? this.snake[1] : headCell;

      const headPos = this.phase === "playing"
        ? {
            x: (neckCell.x + (headCell.x - neckCell.x) * alpha + 0.5) * CELL_SIZE,
            y: (neckCell.y + (headCell.y - neckCell.y) * alpha + 0.5) * CELL_SIZE
          }
        : cellCenter(headCell);

      const tailCell = this.snake[this.snake.length - 1];
      const tailPos = (this.phase === "playing" && !this.grewThisTick)
        ? {
            x: (this.prevTail.x + (tailCell.x - this.prevTail.x) * alpha + 0.5) * CELL_SIZE,
            y: (this.prevTail.y + (tailCell.y - this.prevTail.y) * alpha + 0.5) * CELL_SIZE
          }
        : cellCenter(tailCell);

      // Build seamless path from tail -> joints -> head
      const pts = [tailPos];
      for (let i = this.snake.length - 1; i >= 1; i--) {
        const p = cellCenter(this.snake[i]);
        const prev = pts[pts.length - 1];
        if (Math.hypot(p.x - prev.x, p.y - prev.y) > 0.25) {
          pts.push(p);
        }
      }
      const last = pts[pts.length - 1];
      if (Math.hypot(headPos.x - last.x, headPos.y - last.y) > 0.25) {
        pts.push(headPos);
      }

      const isBlinkingDamage = now < this.damageFlashUntil && Math.floor((this.damageFlashUntil - now) / 55) % 2 === 0;
      const rainbowRemaining = Math.max(0, this.rainbowAuraUntil - now);
      const rainbowAlpha = (!isBlinkingDamage && rainbowRemaining > 0)
        ? Math.min(1, rainbowRemaining / 600)
        : 0;

      const cOuter  = isBlinkingDamage ? "#334155" : theme.snakeOuter;
      const cMid    = isBlinkingDamage ? "#64748B" : theme.snakeMid;
      const cCore   = isBlinkingDamage ? "#94A3B8" : theme.snakeCore;
      const cAccent = isBlinkingDamage ? "#CBD5E1" : theme.snakeAccent;
      const cStripe = isBlinkingDamage ? "#F8FAFC" : theme.snakeStripe;

      const strokeSubPath = (points, color, width) => {
        if (points.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      };

      // 1. Subtle drop shadow beneath entire tubular snake
      ctx.save();
      ctx.translate(0, 3.5);
      strokeSubPath(pts, theme.snakeShadow, CELL_SIZE * 0.88);
      ctx.restore();

      // 2. Temporary Rainbow Aura on front segments during apple streaks
      if (rainbowAlpha > 0 && pts.length >= 2) {
        const frontCount = Math.min(pts.length, 9);
        const frontPts = pts.slice(pts.length - frontCount);
        const hue = (now * 0.35) % 360;

        ctx.save();
        ctx.shadowBlur = 24;
        ctx.shadowColor = `hsla(${hue}, 100%, 62%, ${0.85 * rainbowAlpha})`;
        strokeSubPath(frontPts, `hsla(${hue}, 96%, 62%, ${0.42 * rainbowAlpha})`, CELL_SIZE * 1.12);
        ctx.restore();
      }

      // 3. Multi-layered 3D Tubular Continuous Body (crisp spirals & coils)
      strokeSubPath(pts, cOuter,  CELL_SIZE * 0.88);
      strokeSubPath(pts, cMid,    CELL_SIZE * 0.74);
      strokeSubPath(pts, cCore,   CELL_SIZE * 0.56);
      strokeSubPath(pts, cAccent, CELL_SIZE * 0.34);
      strokeSubPath(pts, cStripe, CELL_SIZE * 0.16);

      // Rainbow iridescent shimmer stripe along the front segments during burst streak
      if (rainbowAlpha > 0 && pts.length >= 2) {
        const frontCount = Math.min(pts.length, 8);
        const frontPts = pts.slice(pts.length - frontCount);
        const hue2 = (now * 0.42 + 60) % 360;
        ctx.save();
        strokeSubPath(frontPts, `hsla(${hue2}, 100%, 74%, ${0.65 * rainbowAlpha})`, CELL_SIZE * 0.24);
        ctx.restore();
      }

      // 4. Nearest apple lookup for expressive gaze & brief tongue flick
      let nearestApple = null;
      let nearestDist = Infinity;
      this.apples.forEach((key) => {
        const comma = key.indexOf(",");
        const ax = parseInt(key.slice(0, comma), 10);
        const ay = parseInt(key.slice(comma + 1), 10);
        const d = Math.hypot(ax - headCell.x, ay - headCell.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestApple = { x: (ax + 0.5) * CELL_SIZE, y: (ay + 0.5) * CELL_SIZE };
        }
      });

      const dx = this.direction.x;
      const dy = this.direction.y;
      const px = -dy;
      const py = dx;
      const headRadius = CELL_SIZE * 0.45;

      // Brief forked red tongue when approaching an apple
      if (nearestDist <= 3.1) {
        const flick = 0.55 + 0.45 * Math.sin(now * 0.03);
        const tongueLen = CELL_SIZE * (0.28 + 0.22 * flick);
        const baseOut = headRadius * 0.86;
        const startX = headPos.x + dx * baseOut;
        const startY = headPos.y + dy * baseOut;
        const forkX = headPos.x + dx * (baseOut + tongueLen * 0.66);
        const forkY = headPos.y + dy * (baseOut + tongueLen * 0.66);
        const tipDist = baseOut + tongueLen;
        const spread = CELL_SIZE * 0.11;

        ctx.save();
        ctx.strokeStyle = "#FF1E42";
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(forkX, forkY);
        ctx.lineTo(headPos.x + dx * tipDist + px * spread, headPos.y + dy * tipDist + py * spread);
        ctx.moveTo(forkX, forkY);
        ctx.lineTo(headPos.x + dx * tipDist - px * spread, headPos.y + dy * tipDist - py * spread);
        ctx.stroke();
        ctx.restore();
      }

      // Expressive 3D Head
      ctx.save();
      if (rainbowAlpha > 0) {
        const hueHead = (now * 0.4) % 360;
        ctx.shadowBlur = 26;
        ctx.shadowColor = `hsla(${hueHead}, 100%, 64%, ${0.95 * rainbowAlpha})`;
      }
      ctx.fillStyle = cCore;
      ctx.strokeStyle = cOuter;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(headPos.x, headPos.y, headRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Glossy 3D crown highlight on head
      ctx.save();
      ctx.fillStyle = cStripe;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(headPos.x - dx * 2, headPos.y - dy * 2 - 2, headRadius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Two Expressive Eyes looking forward (gently tracking nearby apple)
      const eyeForward = CELL_SIZE * 0.13;
      const eyeSide = CELL_SIZE * 0.21;
      const eyeR = CELL_SIZE * 0.148;
      const pupilR = CELL_SIZE * 0.084;

      let gazeX = dx;
      let gazeY = dy;
      if (nearestApple && nearestDist <= 4.0) {
        const ax = nearestApple.x - headPos.x;
        const ay = nearestApple.y - headPos.y;
        const alen = Math.hypot(ax, ay) || 1;
        gazeX = dx * 0.65 + (ax / alen) * 0.35;
        gazeY = dy * 0.65 + (ay / alen) * 0.35;
      }

      ctx.save();
      [-1, 1].forEach((side) => {
        const ex = headPos.x + dx * eyeForward + px * eyeSide * side;
        const ey = headPos.y + dy * eyeForward + py * eyeSide * side;

        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = cOuter;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const pupX = ex + gazeX * (eyeR * 0.42);
        const pupY = ey + gazeY * (eyeR * 0.42);
        ctx.fillStyle = "#0B1320";
        ctx.beginPath();
        ctx.arc(pupX, pupY, pupilR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(pupX - 1.3, pupY - 1.3, pupilR * 0.35, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  }

  // Boot once DOM is ready
  window.addEventListener("DOMContentLoaded", () => {
    window.__snakeGame = new SnakeGame();
  });
})();
