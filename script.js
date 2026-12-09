/* ==========================================================================
   FJORD PLANISPHERE — Main Game Engine
   HTML5 Canvas + Vanilla JavaScript
   ========================================================================== */

(function () {
  'use strict';

  const LOGICAL_W = 1280;
  const LOGICAL_H = 720;
  const STORAGE_KEY = 'fjord_planisphere_unlocked_v1';
  const RECORDS_KEY = 'fjord_planisphere_records_v1';

  // DOM References
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const targetCanvas = document.getElementById('target-canvas');
  const targetCtx = targetCanvas.getContext('2d');

  const screens = {
    menu: document.getElementById('screen-menu'),
    rounds: document.getElementById('screen-rounds'),
    howto: document.getElementById('screen-howto'),
    pause: document.getElementById('screen-pause'),
    victory: document.getElementById('screen-victory'),
    gameover: document.getElementById('screen-gameover'),
    final: document.getElementById('screen-final')
  };

  const hudEl = document.getElementById('hud');
  const hudRoundNum = document.getElementById('hud-round-num');
  const hudRoundName = document.getElementById('hud-round-name');
  const hudPressureFill = document.getElementById('hud-pressure-fill');
  const hudPressureVal = document.getElementById('hud-pressure-val');
  const hudTimer = document.getElementById('hud-timer');
  const hudPortals = document.getElementById('hud-portals');
  const hudScore = document.getElementById('hud-score');
  const hudConstellationName = document.getElementById('hud-constellation-name');
  const hudMachineBadge = document.getElementById('hud-machine-badge');
  const hudAlignProgress = document.getElementById('hud-align-progress');
  const hudAlignBar = document.getElementById('hud-align-bar');
  const tutorialPanel = document.getElementById('tutorial-panel');
  const tutorialSteps = document.querySelectorAll('#tutorial-steps li');
  const icebergStatusBadge = document.getElementById('iceberg-status-badge');
  const hudObstructionPct = document.getElementById('hud-obstruction-pct');
  const hudObstructionFill = document.getElementById('hud-obstruction-fill');
  const icebergWarningText = document.getElementById('iceberg-warning-text');
  const machineSwitcher = document.getElementById('machine-switcher');
  const btnMachine0 = document.getElementById('btn-machine-0');
  const btnMachine1 = document.getElementById('btn-machine-1');
  const ringSelectorGroup = document.getElementById('ring-selector-group');
  const hudToast = document.getElementById('hud-toast');

  // Viewport transform cache
  const view = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    cssW: 1280,
    cssH: 720
  };

  // Persistent progression
  let unlockedRound = loadUnlockedRound();
  let roundRecords = loadRoundRecords();

  function loadUnlockedRound() {
    try {
      const v = parseInt(localStorage.getItem(STORAGE_KEY) || '1', 10);
      return Number.isFinite(v) ? Math.min(5, Math.max(1, v)) : 1;
    } catch {
      return 1;
    }
  }

  function loadRoundRecords() {
    try {
      const raw = localStorage.getItem(RECORDS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveRoundRecord(levelId, score, elapsedSec) {
    const existing = roundRecords[levelId] || { bestScore: 0, bestTime: null };
    const nextScore = Math.max(existing.bestScore || 0, score);
    const nextTime =
      existing.bestTime === null || existing.bestTime === undefined
        ? elapsedSec
        : Math.min(existing.bestTime, elapsedSec);
    roundRecords[levelId] = { bestScore: nextScore, bestTime: nextTime };
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(roundRecords));
    } catch {
      // ignore storage errors
    }
  }

  function saveUnlockedRound(n) {
    unlockedRound = Math.max(unlockedRound, Math.min(5, n));
    try {
      localStorage.setItem(STORAGE_KEY, String(unlockedRound));
    } catch {
      // ignore storage errors
    }
  }

  // Ambient background elements (always alive even on menus)
  const stars = Array.from({ length: 130 }, () => ({
    x: Math.random() * LOGICAL_W,
    y: Math.random() * (LOGICAL_H * 0.44),
    r: 0.7 + Math.random() * 1.7,
    phase: Math.random() * Math.PI * 2,
    speed: 0.8 + Math.random() * 2.2
  }));

  const snowflakes = Array.from({ length: 95 }, () => ({
    x: Math.random() * LOGICAL_W,
    y: Math.random() * LOGICAL_H,
    r: 1.0 + Math.random() * 2.3,
    vx: -14 - Math.random() * 18,
    vy: 22 + Math.random() * 36,
    alpha: 0.28 + Math.random() * 0.55
  }));

  const menuIcebergs = [
    { x: 240, y: 390, r: 34, vx: 14 },
    { x: 960, y: 350, r: 42, vx: -11 },
    { x: 640, y: 420, r: 26, vx: 8 }
  ];

  // Global Game State
  const state = {
    mode: 'menu', // 'menu' | 'playing' | 'paused' | 'round_clear_anim' | 'victory' | 'gameover' | 'final'
    activeOverlay: 'menu',
    globalTime: 0,
    roundIndex: 0,
    level: null,
    timeRemaining: 0,
    elapsedRoundTime: 0,
    pressure: 0,
    routeObstruction: 0,
    totalScore: 0,
    campaignTime: 0,
    roundScores: {},
    roundTimes: {},
    machines: [],
    activeMachineIdx: 0,
    activeRingIdx: 0,
    icebergs: [],
    pendingWarning: null,
    icebergSpawnTimer: 0,
    icebergCollisions: 0,
    particles: [],
    shakeTime: 0,
    shakeStrength: 0,
    roundClearTimer: 0,
    toastTimer: 0,
    hasRotatedOnce: false,
    hasAlignedOnce: false,
    keys: {
      left: false,
      right: false
    },
    holdRotateDir: 0,
    hoveredRing: null,
    drag: {
      active: false,
      machineIdx: 0,
      ringIdx: 0,
      startPointerAngle: 0,
      startRingAngle: 0,
      lastAngle: 0
    }
  };

  // ---------- Utility Helpers ----------

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function normDeg(deg) {
    let d = deg % 360;
    if (d > 180) d -= 360;
    if (d <= -180) d += 360;
    return d;
  }

  function shortestAngleDiff(a, b) {
    return normDeg(a - b);
  }

  function degToRad(d) {
    return (d * Math.PI) / 180;
  }

  function radToDeg(r) {
    return (r * 180) / Math.PI;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function distPointToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(px - projX, py - projY);
  }

  function showToast(msg, type = 'info', duration = 2.4) {
    hudToast.textContent = msg;
    hudToast.className = `hud-toast ${type}`;
    state.toastTimer = duration;
  }

  function openPauseOverlay() {
    clearInputState();
    state.mode = 'paused';
    const pauseContext = document.getElementById('pause-context');
    if (pauseContext && state.level) {
      const solvedCount = state.machines.filter((m) => m.solved).length;
      pauseContext.textContent =
        `Round ${state.level.code}: ${state.level.name} — ` +
        `${solvedCount}/${state.machines.length} portal${state.machines.length > 1 ? 's' : ''} open, ` +
        `${formatTime(state.timeRemaining)} remaining.`;
    }
    showScreen('pause');
  }

  function showScreen(name) {
    state.activeOverlay = name || null;
    Object.entries(screens).forEach(([key, el]) => {
      const active = key === name;
      el.classList.toggle('active', active);
      el.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    if (name && screens[name]) {
      const firstAction = screens[name].querySelector('button:not(:disabled)');
      if (firstAction && typeof firstAction.focus === 'function') {
        firstAction.focus({ preventScroll: true });
      }
    } else if (document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
  }

  // ---------- Resize & Pointer Mapping ----------

  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    view.cssW = cssW;
    view.cssH = cssH;
    view.scale = Math.min(cssW / LOGICAL_W, cssH / LOGICAL_H);
    view.offsetX = (cssW - LOGICAL_W * view.scale) * 0.5;
    view.offsetY = (cssH - LOGICAL_H * view.scale) * 0.5;
  }

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - view.offsetX) / view.scale;
    const y = (clientY - rect.top - view.offsetY) / view.scale;
    return { x, y };
  }

  function clearInputState() {
    state.keys.left = false;
    state.keys.right = false;
    state.holdRotateDir = 0;
    state.hoveredRing = null;
    state.drag.active = false;
    canvas.style.cursor = 'default';
  }

  // ---------- Level Initialization ----------

  function startRound(roundIdx, resetCampaign = false) {
    clearInputState();
    if (resetCampaign) {
      state.totalScore = 0;
      state.campaignTime = 0;
      state.roundScores = {};
      state.roundTimes = {};
    }

    const level = window.FJORD_LEVELS[roundIdx];
    state.roundIndex = roundIdx;
    state.level = level;
    state.mode = 'playing';
    state.timeRemaining = level.timeLimit;
    state.elapsedRoundTime = 0;
    state.pressure = 8; // Small starting thermal hum
    state.routeObstruction = 0;
    state.icebergs = [];
    state.pendingWarning = null;
    state.icebergSpawnTimer = level.icebergs.enabled ? 3.2 : 999;
    state.icebergCollisions = 0;
    state.particles = [];
    state.shakeTime = 0;
    state.roundClearTimer = 0;
    state.toastTimer = 0;
    hudToast.classList.add('hidden');
    state.hasRotatedOnce = false;
    state.hasAlignedOnce = false;
    state.activeMachineIdx = 0;
    state.activeRingIdx = 0;
    state.holdRotateDir = 0;
    state.drag.active = false;

    // Build interactive machines
    state.machines = level.machines.map((mCfg, idx) => {
      const portalX = level.machines.length === 1 ? LOGICAL_W * 0.5 : (idx === 0 ? 440 : 840);
      const portalY = 178;
      return {
        id: mCfg.id,
        label: mCfg.label,
        x: mCfg.nx * LOGICAL_W,
        y: mCfg.ny * LOGICAL_H,
        radius: mCfg.radius,
        portalX,
        portalY,
        constellationName: mCfg.constellationName,
        links: mCfg.links,
        solved: false,
        portalProgress: 0,
        flashState: null, // 'good' | 'bad'
        flashTimer: 0,
        rings: mCfg.rings.map((rCfg) => ({
          name: rCfg.name,
          radiusRatio: rCfg.radiusRatio,
          angle: rCfg.startOffsetDeg,
          targetAngle: rCfg.targetAngle,
          wasAligned: false,
          stars: rCfg.stars
        }))
      };
    });

    showScreen(null);
    hudEl.classList.remove('hidden');
    syncStaticHUD();
    rebuildRingSelector();
    renderTargetConstellation();
    updateHUD();
  }

  function syncStaticHUD() {
    const level = state.level;
    hudRoundNum.textContent = level.code;
    hudRoundName.textContent = level.name;
    tutorialPanel.classList.toggle('hidden', !level.tutorial);
    machineSwitcher.classList.toggle('hidden', state.machines.length < 2);
    updateMachineButtons();
  }

  function updateMachineButtons() {
    if (state.machines.length < 2) return;
    [btnMachine0, btnMachine1].forEach((btn, idx) => {
      const m = state.machines[idx];
      btn.classList.toggle('active', state.activeMachineIdx === idx);
      btn.classList.toggle('solved', Boolean(m && m.solved));
      btn.textContent = m && m.solved ? `${m.label} ✓` : m.label;
    });
  }

  function rebuildRingSelector() {
    const m = state.machines[state.activeMachineIdx];
    ringSelectorGroup.innerHTML = '';
    m.rings.forEach((ring, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ring-pill ${idx === state.activeRingIdx ? 'active' : ''}`;
      btn.textContent = ring.name;
      btn.addEventListener('click', () => {
        state.activeRingIdx = idx;
        window.SoundEngine.playUiClick(680 + idx * 80);
        rebuildRingSelector();
      });
      ringSelectorGroup.appendChild(btn);
    });
    renderTargetConstellation();
  }

  function selectMachine(idx) {
    if (idx < 0 || idx >= state.machines.length) return;
    if (state.activeMachineIdx !== idx) {
      window.SoundEngine.playUiClick(540 + idx * 90);
    }
    state.activeMachineIdx = idx;
    state.activeRingIdx = clamp(state.activeRingIdx, 0, state.machines[idx].rings.length - 1);
    updateMachineButtons();
    rebuildRingSelector();
    renderTargetConstellation();
  }

  // ---------- Constellation Alignment & Confirmation ----------

  function isRingAligned(ring, tol) {
    return Math.abs(shortestAngleDiff(ring.angle, ring.targetAngle)) <= tol;
  }

  function getRingStarWorldPos(machine, ring, star) {
    const rad = degToRad(ring.angle + star.angleDeg);
    const r = machine.radius * ring.radiusRatio;
    return {
      x: machine.x + Math.cos(rad) * r,
      y: machine.y + Math.sin(rad) * r
    };
  }

  function isConduitBlocked(machine) {
    for (const berg of state.icebergs) {
      const d = distPointToSegment(
        berg.x,
        berg.y,
        machine.x,
        machine.y - machine.radius * 0.85,
        machine.portalX,
        machine.portalY + 26
      );
      if (d < berg.r + 12) {
        return berg;
      }
    }
    return null;
  }

  function rotateRing(machineIdx, ringIdx, deltaDeg) {
    const m = state.machines[machineIdx];
    if (!m || m.solved) return;
    const ring = m.rings[ringIdx];
    if (!ring) return;

    ring.angle = normDeg(ring.angle + deltaDeg);
    state.hasRotatedOnce = true;

    // Pressure rises slowly when rotating
    const absDelta = Math.abs(deltaDeg);
    state.pressure = clamp(state.pressure + absDelta * state.level.spinPressurePerDeg, 0, 100);
    window.SoundEngine.playGearTick(0.9);

    // Tactile chime when crossing into alignment zone
    const alignedNow = isRingAligned(ring, state.level.toleranceDeg);
    if (alignedNow && !ring.wasAligned) {
      window.SoundEngine.playRingAlignChime(ringIdx);
    }
    ring.wasAligned = alignedNow;
  }

  function confirmActiveAlignment() {
    if (state.mode !== 'playing') return;
    const m = state.machines[state.activeMachineIdx];
    if (!m || m.solved) {
      // If solved, jump to next unsolved machine if one exists
      const nextUnsolved = state.machines.findIndex((item) => !item.solved);
      if (nextUnsolved !== -1) {
        selectMachine(nextUnsolved);
      }
      return;
    }

    const tol = state.level.toleranceDeg;
    const misalignedIndices = [];
    m.rings.forEach((ring, idx) => {
      if (!isRingAligned(ring, tol)) {
        misalignedIndices.push(idx);
      }
    });

    if (misalignedIndices.length > 0) {
      // Incorrect alignment feedback
      m.flashState = 'bad';
      m.flashTimer = 0.65;
      state.pressure = clamp(state.pressure + state.level.wrongConfirmPenalty, 0, 100);
      state.shakeTime = 0.22;
      state.shakeStrength = 5;
      window.SoundEngine.playErrorBuzz();
      spawnBurst(m.x, m.y, '#ff5b6e', 20, 130);

      const hintNames = misalignedIndices.map((i) => m.rings[i].name).join(' & ');
      showToast(`ALIGNMENT MISMATCH — ADJUST ${hintNames}`, 'danger', 2.2);
      checkFailureConditions();
      return;
    }

    // Check if an iceberg is temporarily obstructing the portal beam
    const blockingBerg = isConduitBlocked(m);
    if (blockingBerg) {
      m.flashState = 'bad';
      m.flashTimer = 0.55;
      state.pressure = clamp(state.pressure + 4.5, 0, 100);
      state.icebergCollisions += 1;
      state.shakeTime = 0.25;
      state.shakeStrength = 6;
      window.SoundEngine.playIcebergCrack();
      spawnBurst(blockingBerg.x, blockingBerg.y, '#88ebff', 24, 150);
      showToast('CONDUIT OBSTRUCTED BY ICEBERG — WAIT FOR CLEAR PATH!', 'warn', 2.4);
      checkFailureConditions();
      return;
    }

    // SUCCESSFUL CONSTELLATION ALIGNMENT!
    m.rings.forEach((r) => {
      r.angle = r.targetAngle;
      r.wasAligned = true;
    });
    m.solved = true;
    m.flashState = 'good';
    m.flashTimer = 1.4;
    state.hasAlignedOnce = true;

    // Pressure relief
    state.pressure = clamp(state.pressure - state.level.solvePressureRelief, 0, 100);
    window.SoundEngine.playPortalOpen();

    // Magical star & portal bursts
    spawnBurst(m.x, m.y, '#63e6ff', 48, 210);
    spawnBurst(m.portalX, m.portalY, '#4bf5b3', 55, 240);
    updateMachineButtons();

    const allSolved = state.machines.every((item) => item.solved);
    if (allSolved) {
      state.mode = 'round_clear_anim';
      state.roundClearTimer = 1.65;
      showToast('CONSTELLATION REVEALED! PORTAL ACTIVATING...', 'success', 2.0);
    } else {
      const nextIdx = state.machines.findIndex((item) => !item.solved);
      showToast(`${m.constellationName} REVEALED! ALIGN NEXT GATE`, 'success', 2.4);
      if (nextIdx !== -1) {
        setTimeout(() => {
          if (state.mode === 'playing') selectMachine(nextIdx);
        }, 450);
      }
    }
  }

  // ---------- Iceberg System (Calving, Movement, Collisions, Obstruction) ----------

  function getChannelBounds(y) {
    const theme = state.level ? state.level.theme : 'calm';
    if (theme === 'maze') {
      const narrow = 260 + Math.sin(y * 0.02) * 18;
      return { left: narrow, right: LOGICAL_W - narrow };
    }
    if (theme === 'twin') {
      return { left: 190, right: LOGICAL_W - 190 };
    }
    if (theme === 'finale') {
      return { left: 175, right: LOGICAL_W - 175 };
    }
    return { left: 205, right: LOGICAL_W - 205 };
  }

  function triggerIcebergWarning() {
    const cfg = state.level.icebergs;
    const fromLeft = Math.random() < 0.5;
    const y = 260 + Math.random() * 145;
    const bounds = getChannelBounds(y);
    const spawnX = fromLeft ? bounds.left + 26 : bounds.right - 26;

    state.pendingWarning = {
      timer: cfg.warningDuration,
      x: spawnX,
      y,
      fromLeft
    };
    window.SoundEngine.playIcebergCrack();
  }

  function spawnIcebergFromWarning(warn) {
    const cfg = state.level.icebergs;
    const dirX = warn.fromLeft ? 1 : -1;
    let vx = dirX * cfg.speed;
    let vy = (Math.random() - 0.5) * 34;

    if (cfg.pattern === 'bouncing') {
      vy = (Math.random() < 0.5 ? 1 : -1) * (28 + Math.random() * 24);
    } else if (cfg.pattern === 'surge') {
      vy = (Math.random() < 0.5 ? 1 : -1) * (36 + Math.random() * 28);
    }

    const r = 24 + Math.random() * 13;
    const sides = 7;
    const verts = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const dist = r * (0.76 + Math.random() * 0.34);
      return { x: Math.cos(a) * dist, y: Math.sin(a) * dist };
    });

    state.icebergs.push({
      x: warn.x,
      y: warn.y,
      vx,
      vy,
      r,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.8,
      verts,
      life: 16 + Math.random() * 6,
      hitCooldown: 0
    });

    spawnBurst(warn.x, warn.y, '#c7f2ff', 22, 130);
  }

  function updateIcebergs(dt) {
    const cfg = state.level.icebergs;
    if (!cfg.enabled) return;

    // Warning countdown
    if (state.pendingWarning) {
      state.pendingWarning.timer -= dt;
      if (state.pendingWarning.timer <= 0) {
        spawnIcebergFromWarning(state.pendingWarning);
        state.pendingWarning = null;
      }
    } else if (state.icebergs.length < cfg.maxConcurrent) {
      state.icebergSpawnTimer -= dt;
      if (state.icebergSpawnTimer <= 0) {
        triggerIcebergWarning();
        state.icebergSpawnTimer = cfg.spawnInterval;
      }
    }

    // Move & collide icebergs
    for (let i = state.icebergs.length - 1; i >= 0; i--) {
      const b = state.icebergs[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vRot * dt;
      b.life -= dt;
      if (b.hitCooldown > 0) b.hitCooldown -= dt;

      const bounds = getChannelBounds(b.y);
      if (b.x - b.r < bounds.left) {
        b.x = bounds.left + b.r;
        b.vx = Math.abs(b.vx);
        spawnBurst(b.x - b.r, b.y, '#bceeff', 6, 70);
      } else if (b.x + b.r > bounds.right) {
        b.x = bounds.right - b.r;
        b.vx = -Math.abs(b.vx);
        spawnBurst(b.x + b.r, b.y, '#bceeff', 6, 70);
      }

      // Central spire bounce in Round 4 (split channel)
      if (state.level.theme === 'twin') {
        const spireX = LOGICAL_W * 0.5;
        const spireY = 325;
        const spireR = 46;
        const dx = b.x - spireX;
        const dy = b.y - spireY;
        const dist = Math.hypot(dx, dy);
        if (dist < b.r + spireR && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = spireX + nx * (b.r + spireR + 1);
          b.y = spireY + ny * (b.r + spireR + 1);
          const dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
          spawnBurst(spireX + nx * spireR, spireY + ny * spireR, '#d8f6ff', 10, 90);
        }
      }

      // Keep vertical channel band between portal & planisphere floes
      if (b.y - b.r < 235) {
        b.y = 235 + b.r;
        b.vy = Math.abs(b.vy);
      } else if (b.y + b.r > 470) {
        b.y = 470 - b.r;
        b.vy = -Math.abs(b.vy);
      }

      // Collision with planisphere floes
      for (const m of state.machines) {
        const floeR = m.radius * 0.92;
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist < b.r + floeR && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = m.x + nx * (b.r + floeR + 2);
          b.y = m.y + ny * (b.r + floeR + 2);
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 2 * dot * nx;
            b.vy -= 2 * dot * ny;
          }
          if (b.hitCooldown <= 0) {
            b.hitCooldown = 1.6;
            state.icebergCollisions += 1;
            state.pressure = clamp(state.pressure + 6, 0, 100);
            state.shakeTime = 0.2;
            state.shakeStrength = 5;
            window.SoundEngine.playIcebergCrack();
            spawnBurst(m.x + nx * floeR, m.y + ny * floeR, '#9eeeff', 18, 130);
            showToast('ICEBERG COLLISION! +6% PRESSURE', 'warn', 1.8);
          }
        }
      }

      if (b.life <= 0) {
        spawnBurst(b.x, b.y, '#9cd9f5', 10, 60);
        state.icebergs.splice(i, 1);
      }
    }

    // Iceberg-to-iceberg elastic collisions
    for (let i = 0; i < state.icebergs.length; i++) {
      for (let j = i + 1; j < state.icebergs.length; j++) {
        const a = state.icebergs[i];
        const b = state.icebergs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist < minDist && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const dvx = a.vx - b.vx;
          const dvy = a.vy - b.vy;
          const rel = dvx * nx + dvy * ny;
          if (rel > 0) {
            a.vx -= rel * nx;
            a.vy -= rel * ny;
            b.vx += rel * nx;
            b.vy += rel * ny;
            spawnBurst((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#e3f9ff', 8, 80);
          }
        }
      }
    }

    // Route obstruction accumulates steadily when icebergs occupy the channel
    const activeFactor = state.icebergs.length > 0 ? 1 + state.icebergs.length * 0.25 : 0.35;
    state.routeObstruction = clamp(
      state.routeObstruction + cfg.chokePerSec * activeFactor * dt,
      0,
      100
    );
  }

  // ---------- Particles ----------

  function spawnBurst(x, y, color, count, speedMax) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * speedMax;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 1.5 + Math.random() * 3.2,
        life: 0.45 + Math.random() * 0.7,
        maxLife: 1.15,
        color
      });
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }

  // ---------- Win / Lose Logic ----------

  function checkFailureConditions() {
    if (state.mode !== 'playing') return;
    if (state.pressure >= 100) {
      triggerGameOver(
        'PRESSURE CRITICAL!',
        'The central planisphere core exceeded 100% pressure and shattered the star-wheel seals.'
      );
      return;
    }
    if (state.routeObstruction >= 100) {
      triggerGameOver(
        'ROUTE BLOCKED!',
        'Calving glaciers sealed the frozen fjord channel before the sky portals could open.'
      );
      return;
    }
    if (state.timeRemaining <= 0) {
      triggerGameOver(
        'TIME EXPIRED!',
        'The boreal alignment window closed before all sky portals could be synchronized.'
      );
    }
  }

  function triggerGameOver(reason, desc) {
    state.mode = 'gameover';
    window.SoundEngine.playGameOver();
    hudEl.classList.add('hidden');
    document.getElementById('gameover-reason').textContent = reason;
    document.getElementById('gameover-desc').textContent = desc;
    document.getElementById('go-round').textContent = `${state.roundIndex + 1} / 5`;
    document.getElementById('go-score').textContent = state.totalScore.toLocaleString();
    showScreen('gameover');
  }

  function handleRoundCompleted() {
    const level = state.level;
    const totalRings = state.machines.reduce((acc, m) => acc + m.rings.length, 0);
    const basePts = 500 * state.machines.length + 150 * totalRings;
    const timePts = Math.round(state.timeRemaining * 12);
    const pressurePts = Math.round((100 - state.pressure) * 8);
    const icebergPts =
      state.icebergCollisions === 0
        ? 350
        : Math.max(0, 250 - state.icebergCollisions * 80);
    const roundScore = basePts + timePts + pressurePts + icebergPts;

    // Update campaign score & time cleanly (avoid double-counting on replay)
    const prevBest = state.roundScores[level.id] || 0;
    if (roundScore > prevBest) {
      state.totalScore += roundScore - prevBest;
      state.roundScores[level.id] = roundScore;
    }
    state.roundTimes[level.id] = state.elapsedRoundTime;
    state.campaignTime = Object.values(state.roundTimes).reduce((a, b) => a + b, 0);

    // Unlock next round & persist personal best record
    saveRoundRecord(level.id, roundScore, state.elapsedRoundTime);
    if (level.id < 5) {
      saveUnlockedRound(level.id + 1);
    }

    hudEl.classList.add('hidden');

    if (level.id === 5) {
      state.mode = 'final';
      window.SoundEngine.playVictoryFanfare(true);
      document.getElementById('final-time').textContent = formatTime(state.campaignTime);
      document.getElementById('final-score').textContent = state.totalScore.toLocaleString();
      const rank =
        state.totalScore >= 9500
          ? 'GRAND ASTRONOMER'
          : state.totalScore >= 7200
            ? 'STAR NAVIGATOR'
            : 'FJORD EXPLORER';
      document.getElementById('final-rank').textContent = rank;
      showScreen('final');
    } else {
      state.mode = 'victory';
      window.SoundEngine.playVictoryFanfare(false);
      document.getElementById('victory-subtitle').textContent =
        `${level.name} cleared — Portal ${level.id} of 5 is now open!`;
      document.getElementById('vic-time').textContent = formatTime(state.elapsedRoundTime);
      document.getElementById('vic-pressure').textContent = `${Math.round(state.pressure)}%`;
      document.getElementById('vic-score').textContent = roundScore.toLocaleString();
      document.getElementById('vic-total-score').textContent = state.totalScore.toLocaleString();
      document.getElementById('vic-breakdown').textContent =
        `Base ${basePts} • Speed +${timePts} • Low Pressure +${pressurePts} • Iceberg Safety +${icebergPts}`;
      showScreen('victory');
    }
  }

  // ---------- Main Update Loop ----------

  function update(dt) {
    state.globalTime += dt;

    // Snowflakes drift in every screen
    for (const f of snowflakes) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > LOGICAL_H + 5) {
        f.y = -5;
        f.x = Math.random() * LOGICAL_W;
      }
      if (f.x < -5) f.x = LOGICAL_W + 5;
    }

    // Menu decorative drifting icebergs
    if (state.mode === 'menu' || state.mode === 'rounds' || state.mode === 'howto') {
      for (const b of menuIcebergs) {
        b.x += b.vx * dt;
        if (b.x > LOGICAL_W - 180) b.vx = -Math.abs(b.vx);
        if (b.x < 180) b.vx = Math.abs(b.vx);
      }
    }

    updateParticles(dt);

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) hudToast.classList.add('hidden');
    }

    if (state.shakeTime > 0) state.shakeTime -= dt;

    // Animate solved portal opening smoothly
    for (const m of state.machines) {
      if (m.solved && m.portalProgress < 1) {
        m.portalProgress = Math.min(1, m.portalProgress + dt * 1.4);
      }
      if (m.flashTimer > 0) {
        m.flashTimer -= dt;
        if (m.flashTimer <= 0) m.flashState = null;
      }
    }

    if (state.mode === 'round_clear_anim') {
      state.roundClearTimer -= dt;
      if (Math.random() < 0.45) {
        const m = state.machines[Math.floor(Math.random() * state.machines.length)];
        spawnBurst(m.portalX, m.portalY, '#67f5c0', 3, 120);
      }
      if (state.roundClearTimer <= 0) {
        handleRoundCompleted();
      }
      return;
    }

    if (state.mode !== 'playing') return;

    // Gameplay simulation
    state.elapsedRoundTime += dt;
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    state.pressure = clamp(state.pressure + state.level.basePressureRate * dt, 0, 100);

    if (state.pressure >= 82) {
      window.SoundEngine.playPressureWarning();
    }

    // Continuous keyboard or held-button rotation
    let rotDir = 0;
    if (state.keys.left) rotDir -= 1;
    if (state.keys.right) rotDir += 1;
    if (state.holdRotateDir !== 0) rotDir = state.holdRotateDir;

    if (rotDir !== 0) {
      rotateRing(state.activeMachineIdx, state.activeRingIdx, rotDir * 112 * dt);
    }

    updateIcebergs(dt);
    checkFailureConditions();
    updateHUD();
  }

  // ---------- HUD Updates ----------

  function updateHUD() {
    const level = state.level;
    if (!level) return;

    // Pressure bar & color tier
    const p = Math.round(state.pressure);
    hudPressureVal.textContent = `${p}%`;
    hudPressureVal.classList.toggle('warn', p >= 70 && p < 88);
    hudPressureVal.classList.toggle('danger', p >= 88);
    hudPressureFill.style.width = `${p}%`;
    if (p < 45) {
      hudPressureFill.style.backgroundColor = '#3be87a'; // Green
    } else if (p < 70) {
      hudPressureFill.style.backgroundColor = '#ffd84d'; // Yellow
    } else if (p < 88) {
      hudPressureFill.style.backgroundColor = '#ff9436'; // Orange
    } else {
      hudPressureFill.style.backgroundColor = '#ff4b5e'; // Red
    }

    hudTimer.textContent = formatTime(state.timeRemaining);
    hudTimer.classList.toggle('warn', state.timeRemaining <= 25 && state.timeRemaining > 12);
    hudTimer.classList.toggle('danger', state.timeRemaining <= 12);
    const solvedCount = state.machines.filter((m) => m.solved).length;
    hudPortals.textContent = `${solvedCount} / ${state.machines.length}`;
    hudScore.textContent = state.totalScore.toLocaleString();

    const activeM = state.machines[state.activeMachineIdx];
    hudConstellationName.textContent = activeM.constellationName;
    hudMachineBadge.textContent = state.machines.length > 1 ? activeM.label : 'WHEEL 1';

    // Alignment star/ring progress
    let alignedStars = 0;
    let totalStars = 0;
    let alignedRings = 0;
    activeM.rings.forEach((r) => {
      totalStars += r.stars.length;
      if (isRingAligned(r, level.toleranceDeg)) {
        alignedStars += r.stars.length;
        alignedRings += 1;
      }
    });
    hudAlignProgress.textContent = `${alignedStars} / ${totalStars} STARS`;
    hudAlignBar.style.width = `${Math.round((alignedRings / activeM.rings.length) * 100)}%`;

    // Tutorial progression (Round 1)
    if (level.tutorial) {
      const allReady = alignedRings === activeM.rings.length;
      let step = 0;
      if (state.hasRotatedOnce) step = 2;
      if (allReady) step = 3;
      if (activeM.solved) step = 4;

      tutorialSteps.forEach((li, idx) => {
        li.classList.toggle('done', idx < step || (activeM.solved && idx === 4));
        li.classList.toggle('current', idx === step && !activeM.solved);
      });
    }

    // Iceberg warning & route obstruction HUD
    const obsPct = Math.round(state.routeObstruction);
    hudObstructionPct.textContent = `${obsPct}%`;
    hudObstructionFill.style.width = `${obsPct}%`;

    const blockedNow = isConduitBlocked(activeM);
    if (!level.icebergs.enabled) {
      icebergStatusBadge.textContent = 'CHANNEL CLEAR';
      icebergStatusBadge.className = 'status-badge calm';
      icebergWarningText.textContent = 'Calm waters — no calving threats.';
    } else if (blockedNow) {
      icebergStatusBadge.textContent = 'CONDUIT BLOCKED';
      icebergStatusBadge.className = 'status-badge danger';
      icebergWarningText.textContent = 'Iceberg crossing beam! Wait for clear lane before confirming.';
    } else if (state.pendingWarning) {
      icebergStatusBadge.textContent = 'ICEBERG CALVING!';
      icebergStatusBadge.className = 'status-badge warn';
      icebergWarningText.textContent = `Glacier fracture detected (${state.pendingWarning.timer.toFixed(1)}s).`;
    } else if (obsPct >= 75) {
      icebergStatusBadge.textContent = 'CHANNEL NARROWING';
      icebergStatusBadge.className = 'status-badge danger';
      icebergWarningText.textContent = 'Ice floes closing the route — align fast!';
    } else if (state.icebergs.length > 0) {
      icebergStatusBadge.textContent = `${state.icebergs.length} BERG${state.icebergs.length > 1 ? 'S' : ''} ADRIFT`;
      icebergStatusBadge.className = 'status-badge warn';
      icebergWarningText.textContent = 'Watch conduit path when confirming alignment.';
    } else {
      icebergStatusBadge.textContent = 'CHANNEL CLEAR';
      icebergStatusBadge.className = 'status-badge calm';
      icebergWarningText.textContent = 'Monitoring glacier cliffs for fractures.';
    }
  }

  // ---------- Target Constellation Mini-Canvas Renderer ----------

  function renderTargetConstellation() {
    const m = state.machines[state.activeMachineIdx];
    if (!m) return;
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const baseR = w * 0.4;

    targetCtx.clearRect(0, 0, w, h);

    // Subtle polar grid + 12 clock ticks
    targetCtx.save();
    targetCtx.strokeStyle = 'rgba(130, 212, 255, 0.16)';
    targetCtx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      targetCtx.beginPath();
      targetCtx.moveTo(cx + Math.cos(a) * (baseR * 0.9), cy + Math.sin(a) * (baseR * 0.9));
      targetCtx.lineTo(cx + Math.cos(a) * (baseR * 1.04), cy + Math.sin(a) * (baseR * 1.04));
      targetCtx.stroke();
    }

    // North Zenith indicator at top (-90 deg)
    targetCtx.fillStyle = '#ffd470';
    targetCtx.beginPath();
    targetCtx.moveTo(cx, cy - baseR * 1.06);
    targetCtx.lineTo(cx - 5, cy - baseR * 0.92);
    targetCtx.lineTo(cx + 5, cy - baseR * 0.92);
    targetCtx.closePath();
    targetCtx.fill();

    const ringColors = ['#63e6ff', '#67f5c0', '#ffd470'];

    // Draw concentric rings (emphasize currently selected ring)
    m.rings.forEach((ring, rIdx) => {
      const isSelected = rIdx === state.activeRingIdx && !m.solved;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, baseR * ring.radiusRatio, 0, Math.PI * 2);
      targetCtx.strokeStyle = isSelected ? '#ffd470' : ringColors[rIdx % ringColors.length];
      targetCtx.globalAlpha = isSelected ? 0.85 : 0.28;
      targetCtx.lineWidth = isSelected ? 2.4 : 1.4;
      targetCtx.stroke();
    });
    targetCtx.globalAlpha = 1;

    // Helper for target star coords
    const getTargetPos = (rIdx, sIdx) => {
      const ring = m.rings[rIdx];
      const star = ring.stars[sIdx];
      const rad = degToRad(ring.targetAngle + star.angleDeg);
      const r = baseR * ring.radiusRatio;
      return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
    };

    // Draw constellation connecting lines
    targetCtx.strokeStyle = 'rgba(138, 232, 255, 0.72)';
    targetCtx.lineWidth = 1.6;
    m.links.forEach(([r1, s1, r2, s2]) => {
      const p1 = getTargetPos(r1, s1);
      const p2 = getTargetPos(r2, s2);
      targetCtx.beginPath();
      targetCtx.moveTo(p1.x, p1.y);
      targetCtx.lineTo(p2.x, p2.y);
      targetCtx.stroke();
    });

    // Draw stars
    m.rings.forEach((ring, rIdx) => {
      const col = ringColors[rIdx % ringColors.length];
      ring.stars.forEach((star, sIdx) => {
        const pos = getTargetPos(rIdx, sIdx);
        drawStarGlyph(targetCtx, pos.x, pos.y, 5.5 * star.size, star.glyph, col, true);
      });
    });

    targetCtx.restore();
  }

  // ---------- Canvas Scene Rendering ----------

  function drawStarGlyph(c, x, y, size, glyph, color, bright = false) {
    c.save();
    c.translate(x, y);

    // Glow halo
    const grad = c.createRadialGradient(0, 0, 1, 0, 0, size * 2.5);
    grad.addColorStop(0, bright ? '#ffffff' : color);
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(87, 224, 255, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(0, 0, size * 2.5, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#ffffff';
    if (glyph === 'anchor') {
      // 4-point North star
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const rad = i % 2 === 0 ? size * 1.45 : size * 0.45;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
    } else if (glyph === 'diamond') {
      c.beginPath();
      c.moveTo(0, -size * 1.15);
      c.lineTo(size * 0.85, 0);
      c.lineTo(0, size * 1.15);
      c.lineTo(-size * 0.85, 0);
      c.closePath();
      c.fill();
    } else {
      c.beginPath();
      c.arc(0, 0, size * 0.65, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function renderBackgroundAndFjord(theme) {
    // 1. Full-viewport deep arctic sky backdrop
    const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    if (theme === 'finale') {
      skyGrad.addColorStop(0, '#030816');
      skyGrad.addColorStop(0.45, '#0b1e44');
      skyGrad.addColorStop(1, '#092d4d');
    } else if (theme === 'aurora') {
      skyGrad.addColorStop(0, '#040c1f');
      skyGrad.addColorStop(0.45, '#0b2448');
      skyGrad.addColorStop(1, '#103b61');
    } else {
      skyGrad.addColorStop(0, '#040a1a');
      skyGrad.addColorStop(0.5, '#0b2142');
      skyGrad.addColorStop(1, '#133b63');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-500, -500, LOGICAL_W + 1000, LOGICAL_H + 1000);

    // 2. Twinkling Starfield
    for (const s of stars) {
      const tw = 0.45 + 0.55 * Math.sin(state.globalTime * s.speed + s.phase);
      ctx.fillStyle = `rgba(215, 240, 255, ${tw})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Aurora Borealis ribbons
    const auroraIntensity = theme === 'calm' ? 0.35 : theme === 'finale' ? 0.95 : 0.68;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ribbons = theme === 'calm' ? 1 : theme === 'finale' ? 3 : 2;
    for (let r = 0; r < ribbons; r++) {
      const baseY = 95 + r * 38;
      const grad = ctx.createLinearGradient(0, baseY - 70, 0, baseY + 65);
      if (r % 2 === 0) {
        grad.addColorStop(0, 'rgba(65, 245, 180, 0)');
        grad.addColorStop(0.5, `rgba(65, 245, 180, ${0.22 * auroraIntensity})`);
        grad.addColorStop(1, 'rgba(65, 245, 180, 0)');
      } else {
        grad.addColorStop(0, 'rgba(92, 185, 255, 0)');
        grad.addColorStop(0.5, `rgba(115, 128, 255, ${0.2 * auroraIntensity})`);
        grad.addColorStop(1, 'rgba(92, 185, 255, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 70);
      for (let x = 0; x <= LOGICAL_W; x += 32) {
        const wave =
          Math.sin(x * 0.005 + state.globalTime * 0.55 + r * 1.7) * 28 +
          Math.cos(x * 0.011 - state.globalTime * 0.35) * 14;
        ctx.lineTo(x, baseY + wave - 42);
      }
      for (let x = LOGICAL_W; x >= 0; x -= 32) {
        const wave =
          Math.sin(x * 0.005 + state.globalTime * 0.55 + r * 1.7) * 28 +
          Math.cos(x * 0.011 - state.globalTime * 0.35) * 14;
        ctx.lineTo(x, baseY + wave + 48);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4. Distant Snowy Mountains
    drawMountainRange(248, '#0c2344', '#224c78', 0.9, 1.0);
    drawMountainRange(265, '#102d56', '#4c86b5', 1.3, 0.75);

    // 5. Fjord Horizon & Frozen Water
    const waterGrad = ctx.createLinearGradient(0, 240, 0, LOGICAL_H);
    waterGrad.addColorStop(0, '#0f365c');
    waterGrad.addColorStop(0.4, '#082544');
    waterGrad.addColorStop(1, '#041428');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 240, LOGICAL_W, LOGICAL_H - 240);

    // Subtle shimmer lines on water
    ctx.strokeStyle = 'rgba(130, 218, 255, 0.12)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const y = 270 + i * 26;
      const offset = Math.sin(state.globalTime * 0.9 + i) * 28;
      ctx.beginPath();
      ctx.moveTo(310 + offset, y);
      ctx.lineTo(430 + offset + i * 10, y);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(810 - offset, y + 8);
      ctx.lineTo(950 - offset, y + 8);
      ctx.stroke();
    }

    // 6. Glacier Cliff Walls framing the fjord channel
    drawGlacierCliffs(theme);
  }

  function drawMountainRange(baseY, bodyColor, snowColor, freq, ampScale) {
    ctx.save();
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 60);
    const peaks = [];
    for (let x = 0; x <= LOGICAL_W; x += 64) {
      const h =
        (Math.sin(x * 0.008 * freq + 1.2) * 42 +
          Math.cos(x * 0.019 * freq) * 26 +
          58) *
        ampScale;
      const py = baseY - Math.abs(h);
      peaks.push({ x, y: py });
      ctx.lineTo(x, py);
    }
    ctx.lineTo(LOGICAL_W, baseY + 60);
    ctx.closePath();
    ctx.fill();

    // Snow highlight ridge
    ctx.strokeStyle = snowColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    peaks.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawGlacierCliffs(theme) {
    const leftEdge = theme === 'maze' ? 255 : theme === 'finale' ? 175 : 200;
    const rightEdge = LOGICAL_W - leftEdge;

    // Left cliff
    const leftGrad = ctx.createLinearGradient(0, 230, leftEdge, LOGICAL_H);
    leftGrad.addColorStop(0, '#5a97c4');
    leftGrad.addColorStop(0.45, '#275987');
    leftGrad.addColorStop(1, '#0e2847');
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(0, 220);
    ctx.lineTo(leftEdge - 24, 240);
    ctx.lineTo(leftEdge + 10, 310);
    ctx.lineTo(leftEdge - 14, 390);
    ctx.lineTo(leftEdge + 18, 495);
    ctx.lineTo(leftEdge - 8, LOGICAL_H);
    ctx.lineTo(0, LOGICAL_H);
    ctx.closePath();
    ctx.fill();

    // Right cliff
    const rightGrad = ctx.createLinearGradient(rightEdge, 230, LOGICAL_W, LOGICAL_H);
    rightGrad.addColorStop(0, '#5a97c4');
    rightGrad.addColorStop(0.45, '#275987');
    rightGrad.addColorStop(1, '#0e2847');
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(LOGICAL_W, 220);
    ctx.lineTo(rightEdge + 24, 240);
    ctx.lineTo(rightEdge - 10, 315);
    ctx.lineTo(rightEdge + 14, 400);
    ctx.lineTo(rightEdge - 16, 505);
    ctx.lineTo(rightEdge + 8, LOGICAL_H);
    ctx.lineTo(LOGICAL_W, LOGICAL_H);
    ctx.closePath();
    ctx.fill();

    // Central glacier spire in Round 4 (split channel)
    if (theme === 'twin') {
      const cx = LOGICAL_W * 0.5;
      const cy = 325;
      const spireGrad = ctx.createLinearGradient(cx, cy - 60, cx, cy + 50);
      spireGrad.addColorStop(0, '#a6e4ff');
      spireGrad.addColorStop(1, '#235682');
      ctx.fillStyle = spireGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 58);
      ctx.lineTo(cx + 46, cy - 6);
      ctx.lineTo(cx + 34, cy + 44);
      ctx.lineTo(cx - 34, cy + 44);
      ctx.lineTo(cx - 46, cy - 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  function renderSkyPortal(x, y, solved, progress, label, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);

    // Stone-ice portal arch pillars
    ctx.fillStyle = '#1b446c';
    ctx.strokeStyle = '#75d0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 10, 56, Math.PI, 0, false);
    ctx.lineTo(66, 62);
    ctx.lineTo(44, 62);
    ctx.lineTo(44, 12);
    ctx.arc(0, 10, 44, 0, Math.PI, true);
    ctx.lineTo(-44, 62);
    ctx.lineTo(-66, 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (solved || progress > 0) {
      const p = Math.max(0.15, progress);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Portal vortex glow
      const vortex = ctx.createRadialGradient(0, 6, 4, 0, 6, 52 * p);
      vortex.addColorStop(0, '#ffffff');
      vortex.addColorStop(0.35, 'rgba(77, 247, 182, 0.92)');
      vortex.addColorStop(0.7, 'rgba(56, 182, 255, 0.55)');
      vortex.addColorStop(1, 'rgba(56, 182, 255, 0)');
      ctx.fillStyle = vortex;
      ctx.beginPath();
      ctx.arc(0, 6, 52 * p, 0, Math.PI * 2);
      ctx.fill();

      // Skyward light pillar
      const beam = ctx.createLinearGradient(0, 6, 0, -240);
      beam.addColorStop(0, `rgba(110, 248, 220, ${0.55 * p})`);
      beam.addColorStop(1, 'rgba(110, 248, 220, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(-26 * p, -220, 52 * p, 226);

      // Rotating arcane ring inside portal
      ctx.strokeStyle = `rgba(255, 228, 138, ${0.85 * p})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 6, 30 * p, state.globalTime * 2, state.globalTime * 2 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    } else {
      // Dormant portal shimmer
      const idle = ctx.createRadialGradient(0, 6, 2, 0, 6, 36);
      idle.addColorStop(0, 'rgba(87, 224, 255, 0.28)');
      idle.addColorStop(1, 'rgba(87, 224, 255, 0)');
      ctx.fillStyle = idle;
      ctx.beginPath();
      ctx.arc(0, 6, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    if (label) {
      ctx.fillStyle = 'rgba(220, 244, 255, 0.72)';
      ctx.font = '700 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, 78);
    }

    ctx.restore();
  }

  function renderEnergyConduit(machine) {
    const startX = machine.x;
    const startY = machine.y - machine.radius * 0.85;
    const endX = machine.portalX;
    const endY = machine.portalY + 26;
    const blocker = isConduitBlocked(machine);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    if (blocker) {
      ctx.lineTo(blocker.x, blocker.y);
      ctx.strokeStyle = 'rgba(255, 168, 84, 0.65)';
      ctx.setLineDash([7, 6]);
    } else {
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = machine.solved
        ? 'rgba(75, 245, 179, 0.85)'
        : 'rgba(87, 224, 255, 0.28)';
      if (!machine.solved) ctx.setLineDash([8, 8]);
    }
    ctx.lineWidth = machine.solved ? 5 : 2.5;
    ctx.lineDashOffset = -state.globalTime * 45;
    ctx.stroke();

    if (!blocker) {
      const pulseCount = machine.solved ? 4 : 2;
      const pulseColor = machine.solved ? '#7affcf' : 'rgba(130, 232, 255, 0.75)';
      for (let i = 0; i < pulseCount; i++) {
        const t = (state.globalTime * (machine.solved ? 0.95 : 0.45) + i / pulseCount) % 1;
        const px = startX + (endX - startX) * t;
        const py = startY + (endY - startY) * t;
        ctx.fillStyle = pulseColor;
        ctx.beginPath();
        ctx.arc(px, py, machine.solved ? 4.2 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function renderIcebergShape(x, y, r, rot, verts, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;

    // Water shadow
    ctx.fillStyle = 'rgba(2, 12, 28, 0.45)';
    ctx.beginPath();
    verts.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x + 4, v.y + 7);
      else ctx.lineTo(v.x + 4, v.y + 7);
    });
    ctx.closePath();
    ctx.fill();

    // Ice body
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#eefaff');
    grad.addColorStop(0.55, '#8ed6f7');
    grad.addColorStop(1, '#316a99');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(225, 250, 255, 0.85)';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    verts.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function renderPlanisphere(machine, isActiveMachine) {
    const { x, y, radius } = machine;
    ctx.save();
    ctx.translate(x, y);

    // 1. Glacier Floe platform beneath machine
    ctx.fillStyle = 'rgba(3, 14, 32, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 14, radius * 1.18, radius * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    const floeGrad = ctx.createRadialGradient(0, -15, radius * 0.2, 0, 0, radius * 1.15);
    floeGrad.addColorStop(0, '#3a74a4');
    floeGrad.addColorStop(0.75, '#1e4a73');
    floeGrad.addColorStop(1, '#102c4d');
    ctx.fillStyle = floeGrad;
    ctx.strokeStyle = isActiveMachine ? 'rgba(99, 230, 255, 0.72)' : 'rgba(130, 212, 255, 0.28)';
    ctx.lineWidth = isActiveMachine ? 3 : 1.8;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rx = radius * (1.1 + (i % 2) * 0.05);
      const ry = radius * (1.06 + ((i + 1) % 2) * 0.05);
      if (i === 0) ctx.moveTo(Math.cos(a) * rx, Math.sin(a) * ry);
      else ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Planisphere Glass & Brass Housing
    const dialGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, radius);
    dialGrad.addColorStop(0, '#091f3d');
    dialGrad.addColorStop(0.75, '#071730');
    dialGrad.addColorStop(1, '#123159');
    ctx.fillStyle = dialGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer metallic ring
    ctx.strokeStyle = machine.solved ? '#4bf5b3' : '#7cb8de';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 24 outer degree ticks + 12 major compass ticks
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const major = i % 2 === 0;
      const rIn = radius * (major ? 0.89 : 0.93);
      ctx.strokeStyle = major ? 'rgba(205, 238, 255, 0.55)' : 'rgba(130, 200, 240, 0.26)';
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * (radius * 0.98), Math.sin(a) * (radius * 0.98));
      ctx.stroke();
    }

    // North Zenith alignment indicator at 12 o'clock (-90 deg)
    const activeRing = machine.rings[state.activeRingIdx];
    const zenithLit =
      machine.solved ||
      (isActiveMachine && activeRing && isRingAligned(activeRing, state.level.toleranceDeg));
    ctx.save();
    if (zenithLit) {
      ctx.shadowColor = machine.solved ? '#4bf5b3' : '#ffd470';
      ctx.shadowBlur = 14;
      ctx.fillStyle = machine.solved ? '#4bf5b3' : '#ffe694';
    } else {
      ctx.fillStyle = '#ffd470';
    }
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.98);
    ctx.lineTo(-7, -radius * 0.86);
    ctx.lineTo(7, -radius * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Rotating Star-Wheel Rings
    const ringColors = ['#63e6ff', '#67f5c0', '#ffd470'];
    const tol = state.level.toleranceDeg;

    machine.rings.forEach((ring, rIdx) => {
      const rr = radius * ring.radiusRatio;
      const isSelectedRing = isActiveMachine && state.activeRingIdx === rIdx && !machine.solved;
      const isHoveredRing =
        !machine.solved &&
        state.hoveredRing &&
        state.machines[state.hoveredRing.machineIdx] === machine &&
        state.hoveredRing.ringIdx === rIdx;
      const aligned = isRingAligned(ring, tol);
      const baseColor = ringColors[rIdx % ringColors.length];

      // Ring track band
      ctx.strokeStyle = isSelectedRing
        ? 'rgba(255, 212, 112, 0.34)'
        : isHoveredRing
          ? 'rgba(99, 230, 255, 0.24)'
          : 'rgba(130, 212, 255, 0.14)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();

      // Ring rim line
      ctx.strokeStyle = aligned ? '#ffffff' : baseColor;
      ctx.globalAlpha = isSelectedRing ? 0.95 : aligned ? 0.85 : 0.52;
      ctx.lineWidth = isSelectedRing ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Subtle grip notch markings rotating with the ring
      for (let k = 0; k < 4; k++) {
        const na = degToRad(ring.angle + k * 90);
        ctx.strokeStyle = isSelectedRing ? '#ffd470' : 'rgba(190, 234, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(na) * (rr - 7), Math.sin(na) * (rr - 7));
        ctx.lineTo(Math.cos(na) * (rr + 7), Math.sin(na) * (rr + 7));
        ctx.stroke();
      }
    });

    // 4. Faint constellation lines when solved or all rings aligned
    const allAligned = machine.rings.every((r) => isRingAligned(r, tol));
    if (machine.solved || allAligned) {
      ctx.save();
      ctx.strokeStyle = machine.solved
        ? 'rgba(75, 245, 179, 0.92)'
        : 'rgba(120, 232, 255, 0.45)';
      ctx.lineWidth = machine.solved ? 2.6 : 1.6;
      machine.links.forEach(([r1, s1, r2, s2]) => {
        const ring1 = machine.rings[r1];
        const ring2 = machine.rings[r2];
        const p1 = getRingStarWorldPos(machine, ring1, ring1.stars[s1]);
        const p2 = getRingStarWorldPos(machine, ring2, ring2.stars[s2]);
        ctx.beginPath();
        ctx.moveTo(p1.x - x, p1.y - y);
        ctx.lineTo(p2.x - x, p2.y - y);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 5. Draw Star Nodes on each ring
    machine.rings.forEach((ring, rIdx) => {
      const col = ringColors[rIdx % ringColors.length];
      const aligned = isRingAligned(ring, tol);
      ring.stars.forEach((star) => {
        const rad = degToRad(ring.angle + star.angleDeg);
        const rr = radius * ring.radiusRatio;
        const sx = Math.cos(rad) * rr;
        const sy = Math.sin(rad) * rr;
        drawStarGlyph(ctx, sx, sy, 6.2 * star.size, star.glyph, col, aligned || machine.solved);
      });
    });

    // 6. Central Alignment Core & Pressure Glow Hub
    const p = state.pressure;
    let coreColor = '#3be87a';
    if (p >= 88) coreColor = '#ff4b5e';
    else if (p >= 70) coreColor = '#ff9436';
    else if (p >= 45) coreColor = '#ffd84d';

    if (machine.flashState === 'good') coreColor = '#4bf5b3';
    else if (machine.flashState === 'bad') coreColor = '#ff5b6e';

    const hubGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    hubGrad.addColorStop(0, '#ffffff');
    hubGrad.addColorStop(0.45, coreColor);
    hubGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = hubGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // Circular pressure arc around core
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + (p / 100) * Math.PI * 2);
    ctx.stroke();

    // Flash ring on confirm check
    if (machine.flashState && machine.flashTimer > 0) {
      ctx.strokeStyle =
        machine.flashState === 'good'
          ? `rgba(75, 245, 179, ${Math.min(1, machine.flashTimer)})`
          : `rgba(255, 91, 110, ${Math.min(1, machine.flashTimer)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function render() {
    const dpr = canvas.width / Math.max(1, view.cssW);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Camera shake offset
    let sx = 0;
    let sy = 0;
    if (state.shakeTime > 0) {
      sx = (Math.random() - 0.5) * 2 * state.shakeStrength;
      sy = (Math.random() - 0.5) * 2 * state.shakeStrength;
    }

    ctx.setTransform(
      view.scale * dpr,
      0,
      0,
      view.scale * dpr,
      (view.offsetX + sx) * dpr,
      (view.offsetY + sy) * dpr
    );

    const isMenuMode = state.mode === 'menu' || state.mode === 'rounds' || state.mode === 'howto';
    const theme = isMenuMode ? 'aurora' : state.level ? state.level.theme : 'calm';

    renderBackgroundAndFjord(theme);

    if (isMenuMode) {
      // Decorative sky portal & floating bergs on main menu
      renderSkyPortal(LOGICAL_W * 0.5, 185, true, 0.72, '');
      menuIcebergs.forEach((b) => {
        const verts = [
          { x: -b.r, y: 4 },
          { x: -b.r * 0.5, y: -b.r * 0.7 },
          { x: b.r * 0.35, y: -b.r * 0.85 },
          { x: b.r, y: -4 },
          { x: b.r * 0.65, y: b.r * 0.65 },
          { x: -b.r * 0.6, y: b.r * 0.6 }
        ];
        renderIcebergShape(b.x, b.y, b.r, 0, verts, 0.85);
      });
    } else {
      // Portals & Conduits
      if (theme === 'finale') {
        const bothSolved = state.machines.length === 2 && state.machines.every((m) => m.solved);
        const finaleProgress = bothSolved
          ? Math.min(1, (state.machines[0].portalProgress + state.machines[1].portalProgress) * 0.5)
          : 0;
        renderSkyPortal(LOGICAL_W * 0.5, 132, bothSolved, finaleProgress, 'GRAND SKY PORTAL', 1.32);
        if (bothSolved) {
          state.machines.forEach((m) => {
            ctx.save();
            ctx.strokeStyle = `rgba(255, 220, 125, ${0.75 * finaleProgress})`;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(m.portalX, m.portalY);
            ctx.lineTo(LOGICAL_W * 0.5, 136);
            ctx.stroke();
            ctx.restore();
          });
        }
      }
      state.machines.forEach((m) => {
        renderSkyPortal(
          m.portalX,
          m.portalY,
          m.solved,
          m.portalProgress,
          state.machines.length > 1 ? m.label : ''
        );
        renderEnergyConduit(m);
      });

      // Calving Icebergs
      state.icebergs.forEach((b) => {
        renderIcebergShape(b.x, b.y, b.r, b.rot, b.verts);
      });

      // Calving Warning Telegraph
      if (state.pendingWarning) {
        const w = state.pendingWarning;
        const pulse = 0.5 + 0.5 * Math.sin(state.globalTime * 12);
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.fillStyle = `rgba(255, 176, 60, ${0.45 + 0.45 * pulse})`;
        ctx.strokeStyle = '#ff5b6e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(17, 14);
        ctx.lineTo(-17, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#081326';
        ctx.font = '800 16px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, 9);
        ctx.restore();
      }

      // Planisphere Machines
      state.machines.forEach((m, idx) => {
        renderPlanisphere(m, idx === state.activeMachineIdx);
      });
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = clamp(p.life / 0.6, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Snowfall foreground
    for (const f of snowflakes) {
      ctx.fillStyle = `rgba(232, 248, 255, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---------- Loop ----------

  let lastFrameTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  // ---------- Input Handlers (Mouse Drag, Wheel, Keyboard, HUD Buttons) ----------

  function findRingHit(lx, ly) {
    for (let mIdx = 0; mIdx < state.machines.length; mIdx++) {
      const m = state.machines[mIdx];
      const dist = Math.hypot(lx - m.x, ly - m.y);
      if (dist <= m.radius + 14) {
        if (m.solved) return { machineIdx: mIdx, ringIdx: 0, machine: m };
        let bestIdx = 0;
        let bestDiff = Infinity;
        m.rings.forEach((r, rIdx) => {
          const d = Math.abs(dist - m.radius * r.radiusRatio);
          if (d < bestDiff) {
            bestDiff = d;
            bestIdx = rIdx;
          }
        });
        return { machineIdx: mIdx, ringIdx: bestIdx, machine: m };
      }
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing') return;
    const { x, y } = clientToLogical(e.clientX, e.clientY);
    const hit = findRingHit(x, y);
    if (!hit) return;

    selectMachine(hit.machineIdx);
    state.activeRingIdx = hit.ringIdx;
    rebuildRingSelector();

    if (hit.machine.solved) return;

    const ptrAngle = radToDeg(Math.atan2(y - hit.machine.y, x - hit.machine.x));
    state.drag = {
      active: true,
      machineIdx: hit.machineIdx,
      ringIdx: hit.ringIdx,
      startPointerAngle: ptrAngle,
      startRingAngle: hit.machine.rings[hit.ringIdx].angle,
      lastAngle: hit.machine.rings[hit.ringIdx].angle
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = clientToLogical(e.clientX, e.clientY);
    if (state.drag.active && state.mode === 'playing') {
      const m = state.machines[state.drag.machineIdx];
      const ptrAngle = radToDeg(Math.atan2(y - m.y, x - m.x));
      const deltaFromStart = shortestAngleDiff(ptrAngle, state.drag.startPointerAngle);
      const nextAngle = normDeg(state.drag.startRingAngle + deltaFromStart);
      const stepDelta = shortestAngleDiff(nextAngle, state.drag.lastAngle);
      state.drag.lastAngle = nextAngle;
      rotateRing(state.drag.machineIdx, state.drag.ringIdx, stepDelta);
      return;
    }

    if (state.mode === 'playing') {
      const hit = findRingHit(x, y);
      state.hoveredRing =
        hit && !hit.machine.solved
          ? { machineIdx: hit.machineIdx, ringIdx: hit.ringIdx }
          : null;
      canvas.style.cursor = hit && !hit.machine.solved ? 'grab' : hit ? 'pointer' : 'default';
    } else {
      state.hoveredRing = null;
      canvas.style.cursor = 'default';
    }
  });

  function endDrag(e) {
    if (state.drag.active) {
      state.drag.active = false;
      canvas.style.cursor = 'default';
      if (e && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    }
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (state.mode !== 'playing') return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      rotateRing(state.activeMachineIdx, state.activeRingIdx, dir * 7);
    },
    { passive: false }
  );

  // Keyboard Controls
  window.addEventListener('blur', clearInputState);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputState();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (state.mode === 'playing') {
        openPauseOverlay();
      } else if (state.mode === 'paused') {
        clearInputState();
        state.mode = 'playing';
        showScreen(null);
      } else if (state.activeOverlay === 'rounds' || state.activeOverlay === 'howto') {
        window.SoundEngine.playUiClick(520);
        showScreen('menu');
      }
      return;
    }

    if (state.mode !== 'playing') return;

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      state.keys.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      state.keys.right = true;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      const m = state.machines[state.activeMachineIdx];
      state.activeRingIdx = (state.activeRingIdx - 1 + m.rings.length) % m.rings.length;
      window.SoundEngine.playUiClick(680 + state.activeRingIdx * 80);
      rebuildRingSelector();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      const m = state.machines[state.activeMachineIdx];
      state.activeRingIdx = (state.activeRingIdx + 1) % m.rings.length;
      window.SoundEngine.playUiClick(680 + state.activeRingIdx * 80);
      rebuildRingSelector();
    } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
      const targetRing = Number(e.code.slice(-1)) - 1;
      const m = state.machines[state.activeMachineIdx];
      if (m && targetRing < m.rings.length) {
        e.preventDefault();
        state.activeRingIdx = targetRing;
        window.SoundEngine.playUiClick(680 + targetRing * 80);
        rebuildRingSelector();
      }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (state.machines.length > 1) {
        selectMachine((state.activeMachineIdx + 1) % state.machines.length);
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) confirmActiveAlignment();
    } else if (e.code === 'Enter') {
      if (!e.target || e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        if (!e.repeat) confirmActiveAlignment();
      }
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      startRound(state.roundIndex, false);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.keys.right = false;
  });

  // ---------- Round Select UI Builder ----------

  function populateRoundSelect() {
    const grid = document.getElementById('rounds-grid');
    grid.innerHTML = '';
    window.FJORD_LEVELS.forEach((lvl, idx) => {
      const unlocked = lvl.id <= unlockedRound;
      const rec = roundRecords[lvl.id];
      const recText = rec && rec.bestScore > 0
        ? `Best: ${rec.bestScore.toLocaleString()} pts • ${formatTime(rec.bestTime)}`
        : '';
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `round-card ${unlocked ? '' : 'locked'}`;
      card.disabled = !unlocked;
      card.innerHTML = `
        <div class="round-card-top">
          <span>ROUND ${lvl.code}</span>
          <span class="round-diff">${lvl.difficulty}</span>
        </div>
        <div class="round-card-title">${lvl.name}</div>
        <div class="round-card-desc">${lvl.description}</div>
        ${recText ? `<div class="round-card-record">${recText}</div>` : ''}
        <div class="round-card-status">${unlocked ? 'UNLOCKED — PLAY' : 'LOCKED'}</div>
      `;
      if (unlocked) {
        card.addEventListener('click', () => startRound(idx, true));
      }
      grid.appendChild(card);
    });
  }

  // ---------- UI Button Bindings ----------

  function syncMuteLabels() {
    const label = window.SoundEngine.muted ? 'OFF' : 'ON';
    document.getElementById('btn-menu-mute').textContent = `Sound: ${label}`;
    document.getElementById('btn-hud-mute').textContent = window.SoundEngine.muted ? 'MUTE' : 'SFX';
  }

  document.getElementById('btn-play').addEventListener('click', () => startRound(0, true));
  document.getElementById('btn-howto-play').addEventListener('click', () => startRound(0, true));
  document.getElementById('btn-round-select').addEventListener('click', () => {
    populateRoundSelect();
    showScreen('rounds');
  });
  document.getElementById('btn-how-to-play').addEventListener('click', () => showScreen('howto'));
  document.getElementById('btn-rounds-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-howto-back').addEventListener('click', () => showScreen('menu'));

  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    unlockedRound = 1;
    roundRecords = {};
    try {
      localStorage.setItem(STORAGE_KEY, '1');
      localStorage.removeItem(RECORDS_KEY);
    } catch {
      // ignore
    }
    populateRoundSelect();
  });

  document.getElementById('btn-menu-mute').addEventListener('click', () => {
    window.SoundEngine.toggleMute();
    syncMuteLabels();
  });
  document.getElementById('btn-hud-mute').addEventListener('click', () => {
    window.SoundEngine.toggleMute();
    syncMuteLabels();
  });

  document.getElementById('btn-hud-pause').addEventListener('click', () => {
    if (state.mode === 'playing') {
      openPauseOverlay();
    }
  });
  document.getElementById('btn-hud-restart').addEventListener('click', () => {
    if (state.mode === 'playing' || state.mode === 'paused') {
      startRound(state.roundIndex, false);
    }
  });

  document.getElementById('btn-resume').addEventListener('click', () => {
    state.mode = 'playing';
    showScreen(null);
  });
  document.getElementById('btn-pause-restart').addEventListener('click', () =>
    startRound(state.roundIndex, false)
  );
  document.getElementById('btn-pause-menu').addEventListener('click', () => {
    state.mode = 'menu';
    hudEl.classList.add('hidden');
    showScreen('menu');
  });

  // Victory / Game Over / Final Screen buttons
  document.getElementById('btn-next-round').addEventListener('click', () => {
    if (state.roundIndex + 1 < window.FJORD_LEVELS.length) {
      startRound(state.roundIndex + 1, false);
    }
  });
  document.getElementById('btn-vic-replay').addEventListener('click', () =>
    startRound(state.roundIndex, false)
  );
  document.getElementById('btn-vic-menu').addEventListener('click', () => {
    state.mode = 'menu';
    showScreen('menu');
  });

  document.getElementById('btn-retry').addEventListener('click', () =>
    startRound(state.roundIndex, false)
  );
  document.getElementById('btn-go-menu').addEventListener('click', () => {
    state.mode = 'menu';
    showScreen('menu');
  });

  document.getElementById('btn-play-again').addEventListener('click', () => startRound(0, true));
  document.getElementById('btn-final-menu').addEventListener('click', () => {
    state.mode = 'menu';
    showScreen('menu');
  });

  // Machine switchers
  btnMachine0.addEventListener('click', () => selectMachine(0));
  btnMachine1.addEventListener('click', () => selectMachine(1));

  // Bottom Control Deck buttons (support both tap and hold)
  const btnRotCCW = document.getElementById('btn-rot-ccw');
  const btnRotCW = document.getElementById('btn-rot-cw');
  const btnConfirm = document.getElementById('btn-confirm');

  function bindHoldButton(btn, dir) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.holdRotateDir = dir;
      rotateRing(state.activeMachineIdx, state.activeRingIdx, dir * 5);
    });
    const stop = () => {
      if (state.holdRotateDir === dir) state.holdRotateDir = 0;
    };
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
  }

  bindHoldButton(btnRotCCW, -1);
  bindHoldButton(btnRotCW, 1);
  btnConfirm.addEventListener('click', confirmActiveAlignment);

  // Boot
  window.addEventListener('resize', handleResize);
  handleResize();
  syncMuteLabels();
  requestAnimationFrame(gameLoop);
})();
