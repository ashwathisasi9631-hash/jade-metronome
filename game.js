(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const levelEl = document.getElementById("levelValue");
  const timerEl = document.getElementById("timerValue");
  const streakEl = document.getElementById("streakValue");
  const tempoEl = document.getElementById("tempoValue");
  const livesEl = document.getElementById("livesValue");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlayDescEl = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartBtn = document.getElementById("restartBtn");

  const W = canvas.width;
  const H = canvas.height;
  const TERRACE_Y = H - 72;
  const PLAY_LEFT = 42;
  const PLAY_RIGHT = W - 42;
  const GRAVITY = 1280;

  // Pendulum nodes & beam geometry
  const NODE_LEFT_X = 220;
  const NODE_RIGHT_X = W - 220;
  const BEAM_Y = 86;

  // Stone platforms in the playable garden area (Level 1 & Level 2 Finale layouts)
  const level1Platforms = [
    { x: 110, y: 410, w: 190, h: 18, baseX: 110, baseY: 410, moveX: 55, moveY: 0, phaseOffset: 0, dx: 0, dy: 0 },
    { x: 660, y: 410, w: 190, h: 18, baseX: 660, baseY: 410, moveX: -55, moveY: 0, phaseOffset: 0, dx: 0, dy: 0 },
    { x: 365, y: 325, w: 230, h: 18, baseX: 365, baseY: 325, moveX: 0, moveY: 28, phaseOffset: Math.PI * 0.5, dx: 0, dy: 0 },
    { x: 165, y: 235, w: 155, h: 16, baseX: 165, baseY: 235, moveX: 0, moveY: 0, phaseOffset: 0, dx: 0, dy: 0 },
    { x: 640, y: 235, w: 155, h: 16, baseX: 640, baseY: 235, moveX: 0, moveY: 0, phaseOffset: 0, dx: 0, dy: 0 },
  ];

  const level2Platforms = [
    { x: 95, y: 420, w: 150, h: 16, baseX: 95, baseY: 420, moveX: 85, moveY: 0, phaseOffset: 0, dx: 0, dy: 0 },
    { x: 715, y: 420, w: 150, h: 16, baseX: 715, baseY: 420, moveX: -85, moveY: 0, phaseOffset: Math.PI, dx: 0, dy: 0 },
    { x: 405, y: 345, w: 150, h: 16, baseX: 405, baseY: 345, moveX: 70, moveY: 32, phaseOffset: Math.PI * 0.5, dx: 0, dy: 0 },
    { x: 150, y: 255, w: 130, h: 16, baseX: 150, baseY: 255, moveX: 0, moveY: 36, phaseOffset: 0, dx: 0, dy: 0 },
    { x: 680, y: 255, w: 130, h: 16, baseX: 680, baseY: 255, moveX: 0, moveY: -36, phaseOffset: Math.PI, dx: 0, dy: 0 },
    { x: 415, y: 185, w: 130, h: 16, baseX: 415, baseY: 185, moveX: -65, moveY: 0, phaseOffset: Math.PI * 0.25, dx: 0, dy: 0 },
  ];

  let platforms = level1Platforms;

  const state = {
    mode: "menu", // "menu" | "playing" | "paused" | "gameover"
    score: 0,
    level: 1,
    level1Completed: false,
    level2Completed: false,
    elapsed: 0,
    streak: 0,
    lives: 3,
    time: 0,
    spawnTimer: 0,
    spawnInterval: 1.15,
    transitionAlpha: 0,
    keys: { left: false, right: false, jump: false, weightLeft: false, weightRight: false },
    pendulum: {
      weightT: 0.5, // 0 = left node, 1 = right node
      targetT: 0.5,
      dragging: false,
      bpm: 105,
      phase: 0,
      angle: 0,
      beatPulse: 0,
      resonanceTimer: 0,
    },
    player: {
      x: W / 2,
      y: TERRACE_Y - 22,
      w: 36,
      h: 44,
      vx: 0,
      vy: 0,
      maxSpeed: 360,
      accel: 2400,
      friction: 2100,
      airControl: 0.75,
      jumpForce: 575,
      coyoteTime: 0,
      jumpBuffer: 0,
      grounded: true,
      facing: 1,
      scaleX: 1,
      scaleY: 1,
      invulnTimer: 0,
    },
    orbs: [],
    counterweights: [],
    petals: [],
    ripples: [],
    particles: [],
  };

  let audioCtx = null;
  function playTone(freq, duration = 0.12, type = "sine", volume = 0.08) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {
      // Ignore audio errors if blocked by browser policy
    }
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 120;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 25,
        r: 2 + Math.random() * 2.5,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
      });
    }
  }

  function initAmbientPetals() {
    state.petals = Array.from({ length: 24 }, () => ({
      x: Math.random() * W,
      y: Math.random() * TERRACE_Y,
      r: 2.5 + Math.random() * 3,
      vx: -14 - Math.random() * 18,
      vy: 16 + Math.random() * 20,
      sway: Math.random() * Math.PI * 2,
    }));
  }

  function resetGame(targetLevel = 1) {
    platforms = targetLevel >= 2 ? level2Platforms : level1Platforms;
    state.score = targetLevel >= 2 ? 100 : 0;
    state.level = targetLevel;
    state.level1Completed = targetLevel >= 2;
    state.level2Completed = false;
    state.elapsed = 0;
    state.streak = 0;
    state.lives = 3;
    state.spawnTimer = 0.45;
    state.spawnInterval = 1.15;
    state.transitionAlpha = 0.85;
    state.orbs = [];
    state.counterweights = [];
    state.ripples = [];
    state.particles = [];
    state.player.invulnTimer = 0;
    state.pendulum.weightT = 0.5;
    state.pendulum.targetT = 0.5;
    state.pendulum.dragging = false;
    state.pendulum.bpm = 105;
    state.pendulum.phase = 0;
    state.pendulum.angle = 0;
    state.pendulum.beatPulse = 0;
    state.pendulum.resonanceTimer = 0;
    state.player.x = W / 2;
    state.player.y = TERRACE_Y - state.player.h / 2;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.coyoteTime = 0;
    state.player.jumpBuffer = 0;
    state.player.grounded = true;
    state.player.scaleX = 1;
    state.player.scaleY = 1;
    syncHud();
  }

  function formatTime(seconds) {
    const total = Math.floor(seconds);
    const mins = String(Math.floor(total / 60)).padStart(2, "0");
    const secs = String(total % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function syncHud() {
    state.level = 1 + Math.floor(state.score / 100);
    scoreEl.textContent = String(state.score);
    levelEl.textContent = String(state.level);
    timerEl.textContent = formatTime(state.elapsed);
    streakEl.textContent = String(state.streak);
    tempoEl.textContent = `${state.pendulum.bpm} BPM`;
    livesEl.textContent = String(state.lives);

    if (state.mode === "playing" && !state.level1Completed && state.score >= 100) {
      state.level1Completed = true;
      platforms = level2Platforms;
      state.transitionAlpha = 0.9;
      state.mode = "paused";
      pauseBtn.disabled = true;
      setOverlay(
        true,
        "Level 1 Complete",
        `You mastered the two-node jade metronome in <strong>${formatTime(state.elapsed)}</strong>!<br/>Prepare for the <strong>Level 2 Imperial Garden Finale</strong>.`,
        "Enter Level 2"
      );
    }

    if (state.mode === "playing" && !state.level2Completed && state.score >= 250) {
      state.level2Completed = true;
      state.mode = "gameover";
      pauseBtn.disabled = true;
      setOverlay(
        true,
        "Imperial Harmony Restored",
        `Victory! You mastered the Jade Metronome in <strong>${formatTime(state.elapsed)}</strong> with a score of <strong>${state.score}</strong>.`,
        "Play Again"
      );
    }
  }

  function setOverlay(visible, title, desc, btnLabel) {
    overlayTitleEl.textContent = title;
    overlayDescEl.innerHTML = desc;
    startBtn.textContent = btnLabel;
    overlayEl.classList.toggle("visible", visible);
  }

  function startGame(targetLevel = 1) {
    resetGame(targetLevel);
    state.mode = "playing";
    pauseBtn.disabled = false;
    restartBtn.disabled = false;
    pauseBtn.textContent = "Pause";
    setOverlay(false, "", "", "");
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      pauseBtn.textContent = "Resume";
      setOverlay(true, "Paused", "The jade garden rests in stillness.", "Resume");
    } else if (state.mode === "paused") {
      state.mode = "playing";
      pauseBtn.textContent = "Pause";
      setOverlay(false, "", "", "");
    }
  }

  function spawnOrb() {
    const isGolden = Math.random() < (state.level >= 2 ? 0.28 : 0.22);
    const levelBoost = state.level >= 2 ? 45 : 0;
    state.orbs.push({
      x: PLAY_LEFT + 30 + Math.random() * (PLAY_RIGHT - PLAY_LEFT - 60),
      y: -18,
      r: isGolden ? 13 : 10,
      vy: (isGolden ? 185 : 145) + levelBoost + Math.min(state.score * 0.9, 120),
      golden: isGolden,
    });
  }

  function spawnCounterweight() {
    const fromLeft = Math.random() < 0.5;
    state.counterweights.push({
      x: fromLeft ? PLAY_LEFT + 20 : PLAY_RIGHT - 20,
      y: 155 + Math.random() * (TERRACE_Y - 210),
      vx: (fromLeft ? 1 : -1) * (120 + Math.random() * 65),
      r: 17,
      crack: 0.4 + Math.random() * 0.6,
      rot: 0,
    });
  }
  function addRipple(x, y, color) {
    state.ripples.push({ x, y, r: 6, maxR: 42, alpha: 0.85, color });
  }

  function update(dt) {
    state.time += dt;
    state.transitionAlpha = Math.max(0, state.transitionAlpha - dt * 1.8);

    for (const p of state.petals) {
      p.sway += dt * 1.8;
      p.x += (p.vx + Math.sin(p.sway) * 12) * dt;
      p.y += p.vy * dt;
      if (p.y > TERRACE_Y) {
        p.y = -10;
        p.x = Math.random() * W;
      }
      if (p.x < -10) p.x = W + 10;
    }

    if (state.mode !== "playing") return;

    state.elapsed += dt;
    timerEl.textContent = formatTime(state.elapsed);

    // Pendulum weight sliding between the two nodes (Q / E or mouse drag)
    const pend = state.pendulum;
    const weightDir = (state.keys.weightRight ? 1 : 0) - (state.keys.weightLeft ? 1 : 0);
    if (weightDir !== 0 && !pend.dragging) {
      pend.targetT = Math.max(0, Math.min(1, pend.targetT + weightDir * dt * 0.85));
    }
    pend.weightT += (pend.targetT - pend.weightT) * Math.min(1, dt * 14);
    pend.bpm = Math.round(60 + pend.weightT * 90);
    tempoEl.textContent = `${pend.bpm} BPM`;

    // Advance phase in sync with BPM (1 beat = PI radians)
    const prevBeat = Math.floor(pend.phase / Math.PI);
    const omega = (pend.bpm / 60) * Math.PI;
    pend.phase += omega * dt;
    const currBeat = Math.floor(pend.phase / Math.PI);
    if (currBeat !== prevBeat) {
      pend.beatPulse = 1;
      playTone(currBeat % 2 === 0 ? 520 : 420, 0.06, "triangle", 0.045);
    } else {
      pend.beatPulse = Math.max(0, pend.beatPulse - dt * 4.5);
    }
    pend.angle = Math.sin(pend.phase) * 0.35;
    pend.resonanceTimer = Math.max(0, pend.resonanceTimer - dt);

    // Update movable platforms in sync with the jade metronome's phase
    const resonanceBoost = pend.resonanceTimer > 0 ? 1.35 : 1;
    for (const plat of platforms) {
      const prevX = plat.x;
      const prevY = plat.y;
      if (plat.moveX !== 0 || plat.moveY !== 0) {
        const wave = Math.sin(pend.phase + plat.phaseOffset);
        plat.x = plat.baseX + plat.moveX * resonanceBoost * wave;
        plat.y = plat.baseY + plat.moveY * resonanceBoost * wave;
      }
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;
    }

    const p = state.player;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    const prevBottom = p.y + p.h / 2;

    // Smooth horizontal movement with acceleration & friction
    const moveDir = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
    const control = p.grounded ? 1 : p.airControl;

    if (moveDir !== 0) {
      p.facing = moveDir;
      p.vx += moveDir * p.accel * control * dt;
      p.vx = Math.max(-p.maxSpeed, Math.min(p.maxSpeed, p.vx));
    } else {
      const decel = p.friction * control * dt;
      if (Math.abs(p.vx) <= decel) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * decel;
      }
    }

    p.x += p.vx * dt;
    if (p.x - p.w / 2 < PLAY_LEFT) {
      p.x = PLAY_LEFT + p.w / 2;
      p.vx = 0;
    } else if (p.x + p.w / 2 > PLAY_RIGHT) {
      p.x = PLAY_RIGHT - p.w / 2;
      p.vx = 0;
    }

    // Coyote time & jump buffering for responsive jumping
    p.coyoteTime = p.grounded ? 0.1 : Math.max(0, p.coyoteTime - dt);
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    if (p.jumpBuffer > 0 && p.coyoteTime > 0) {
      p.vy = -p.jumpForce;
      p.grounded = false;
      p.coyoteTime = 0;
      p.jumpBuffer = 0;
      p.scaleX = 0.84;
      p.scaleY = 1.18;
    }

    // Variable jump height when releasing jump key early
    if (!state.keys.jump && p.vy < -180) {
      p.vy += GRAVITY * 1.3 * dt;
    }

    // Gravity & vertical integration
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;

    const newBottom = p.y + p.h / 2;
    const wasGrounded = p.grounded;
    p.grounded = false;

    // One-way stone platform collisions (land when falling)
    if (p.vy >= 0) {
      for (const plat of platforms) {
        const withinX = p.x + p.w * 0.35 > plat.x && p.x - p.w * 0.35 < plat.x + plat.w;
        if (withinX && prevBottom <= plat.y + 8 && newBottom >= plat.y - 2) {
          p.x += plat.dx;
          p.x = Math.max(PLAY_LEFT + p.w / 2, Math.min(PLAY_RIGHT - p.w / 2, p.x));
          p.y = plat.y - p.h / 2;
          p.vy = 0;
          p.grounded = true;
          break;
        }
      }
    }

    // Main terrace floor collision
    if (p.y + p.h / 2 >= TERRACE_Y) {
      p.y = TERRACE_Y - p.h / 2;
      p.vy = 0;
      p.grounded = true;
    }

    if (!wasGrounded && p.grounded) {
      p.scaleX = 1.16;
      p.scaleY = 0.86;
    }

    // Relax squash & stretch back to normal
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // Spawn orbs (and cracking stone counterweights in Level 2+)
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnOrb();
      if (state.level >= 2 && state.counterweights.length < 3 && Math.random() < 0.45) {
        spawnCounterweight();
      }
      const minInterval = state.level >= 2 ? 0.42 : 0.55;
      state.spawnInterval = Math.max(minInterval, 1.15 - state.score * 0.006);
      state.spawnTimer = state.spawnInterval;
    }

    // Update cracking stone counterweights & player collision
    for (let i = state.counterweights.length - 1; i >= 0; i--) {
      const cw = state.counterweights[i];
      cw.x += cw.vx * dt;
      cw.rot += dt * (cw.vx > 0 ? 2.4 : -2.4);

      if (cw.x < PLAY_LEFT - 30 || cw.x > PLAY_RIGHT + 30) {
        state.counterweights.splice(i, 1);
        continue;
      }

      if (p.invulnTimer <= 0) {
        const hitX = Math.abs(cw.x - p.x) <= p.w * 0.45 + cw.r * 0.8;
        const hitY = Math.abs(cw.y - p.y) <= p.h * 0.45 + cw.r * 0.8;
        if (hitX && hitY) {
          p.invulnTimer = 1.2;
          state.streak = 0;
          state.lives -= 1;
          addRipple(cw.x, cw.y, "#e06c6c");
          state.counterweights.splice(i, 1);
          syncHud();

          if (state.lives <= 0) {
            state.mode = "gameover";
            pauseBtn.disabled = true;
            setOverlay(
              true,
              "Harmony Broken",
              `Final Score: <strong>${state.score}</strong>. Return to the jade garden and try again.`,
              "Play Again"
            );
          }
        }
      }
    }

    // Update orbs & collisions
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const orb = state.orbs[i];
      orb.y += orb.vy * dt;

      const hitX = Math.abs(orb.x - p.x) <= p.w / 2 + orb.r * 0.7;
      const hitY = Math.abs(orb.y - p.y) <= p.h / 2 + orb.r * 0.7;

      if (hitX && hitY) {
        state.streak += 1;
        const points = orb.golden ? 25 : 10;
        state.score += points + Math.min(state.streak, 10);
        const color = orb.golden ? "#d9b466" : "#7ee0ba";
        addRipple(orb.x, orb.y, color);
        spawnParticles(orb.x, orb.y, color, orb.golden ? 14 : 9);
        playTone(orb.golden ? 880 : 660, 0.16, "sine", 0.08);
        state.orbs.splice(i, 1);
        syncHud();
        continue;
      }

      if (orb.y - orb.r > TERRACE_Y) {
        state.streak = 0;
        state.lives -= 1;
        addRipple(orb.x, TERRACE_Y, "#c76868");
        state.orbs.splice(i, 1);
        syncHud();

        if (state.lives <= 0) {
          state.mode = "gameover";
          pauseBtn.disabled = true;
          setOverlay(
            true,
            "Harmony Broken",
            `Final Score: <strong>${state.score}</strong>. Return to the jade garden and try again.`,
            "Play Again"
          );
        }
      }
    }

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += dt * 75;
      rp.alpha -= dt * 1.6;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        state.ripples.splice(i, 1);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 180 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  function drawSkyAndMountains() {
    const sky = ctx.createLinearGradient(0, 0, 0, TERRACE_Y);
    sky.addColorStop(0, "#0e1917");
    sky.addColorStop(0.55, "#162a25");
    sky.addColorStop(1, "#213b33");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, TERRACE_Y);

    // Moon
    ctx.save();
    ctx.fillStyle = "rgba(235, 230, 214, 0.92)";
    ctx.shadowColor = "rgba(126, 224, 186, 0.25)";
    ctx.shadowBlur = 30;
    ctx.beginPath();
    ctx.arc(W - 140, 86, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant misty mountains
    ctx.fillStyle = "#142420";
    ctx.beginPath();
    ctx.moveTo(0, TERRACE_Y);
    ctx.lineTo(0, 310);
    ctx.lineTo(160, 225);
    ctx.lineTo(340, 295);
    ctx.lineTo(520, 200);
    ctx.lineTo(730, 285);
    ctx.lineTo(W, 225);
    ctx.lineTo(W, TERRACE_Y);
    ctx.closePath();
    ctx.fill();
  }

  function drawDecorativeStructures() {
    // Imperial Moon-Gate Archway in center-background
    ctx.save();
    ctx.strokeStyle = "#2b473e";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(W / 2, TERRACE_Y - 125, 118, Math.PI * 0.92, Math.PI * 2.08);
    ctx.stroke();

    ctx.strokeStyle = "rgba(217, 180, 102, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, TERRACE_Y - 125, 127, Math.PI * 0.94, Math.PI * 2.06);
    ctx.stroke();
    ctx.restore();

    // Tiered Pagoda Pavilion Silhouette (left-center background)
    ctx.save();
    ctx.fillStyle = "#182b26";
    ctx.fillRect(215, TERRACE_Y - 150, 74, 150);
    // Pagoda eaves
    for (const ey of [TERRACE_Y - 150, TERRACE_Y - 105]) {
      ctx.beginPath();
      ctx.moveTo(192, ey + 10);
      ctx.quadraticCurveTo(252, ey - 14, 312, ey + 10);
      ctx.lineTo(298, ey + 18);
      ctx.lineTo(206, ey + 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Swaying Bamboo on left & right borders
    ctx.strokeStyle = "rgba(20, 38, 33, 0.9)";
    ctx.lineWidth = 6;
    const sway = Math.sin(state.time * 1.1) * 6;
    for (const bx of [22, 42, W - 22, W - 42]) {
      ctx.beginPath();
      ctx.moveTo(bx, TERRACE_Y);
      ctx.quadraticCurveTo(bx + sway * 0.5, TERRACE_Y * 0.5, bx + sway, 32);
      ctx.stroke();
    }

    // Carved Stone Lanterns (Tōrō) flanking the playable area
    for (const lx of [PLAY_LEFT - 14, PLAY_RIGHT + 14]) {
      ctx.save();
      // Pedestal & post
      ctx.fillStyle = "#3a4b45";
      ctx.fillRect(lx - 10, TERRACE_Y - 14, 20, 14);
      ctx.fillRect(lx - 5, TERRACE_Y - 54, 10, 40);
      // Lantern box
      ctx.fillStyle = "#485d55";
      ctx.fillRect(lx - 11, TERRACE_Y - 72, 22, 18);
      // Warm amber glow inside lantern
      ctx.fillStyle = "rgba(235, 195, 105, 0.85)";
      ctx.shadowColor = "rgba(235, 195, 105, 0.7)";
      ctx.shadowBlur = 16;
      ctx.fillRect(lx - 5, TERRACE_Y - 68, 10, 10);
      ctx.shadowBlur = 0;
      // Pagoda cap
      ctx.fillStyle = "#32423c";
      ctx.beginPath();
      ctx.moveTo(lx - 16, TERRACE_Y - 72);
      ctx.lineTo(lx, TERRACE_Y - 86);
      ctx.lineTo(lx + 16, TERRACE_Y - 72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTerraceFloor() {
    // Imperial stone terrace floor
    const floorGrad = ctx.createLinearGradient(0, TERRACE_Y, 0, H);
    floorGrad.addColorStop(0, "#2f403a");
    floorGrad.addColorStop(1, "#18221f");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, TERRACE_Y, W, H - TERRACE_Y);

    // Jade & gold balustrade trim
    ctx.fillStyle = "#4ca888";
    ctx.fillRect(0, TERRACE_Y - 4, W, 4);
    ctx.fillStyle = "rgba(217, 180, 102, 0.55)";
    ctx.fillRect(0, TERRACE_Y, W, 2);

    // Stone tile seams
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, TERRACE_Y + 2);
      ctx.lineTo(x - 22, H);
      ctx.stroke();
    }

    // Playable boundary markers
    ctx.fillStyle = "rgba(217, 180, 102, 0.35)";
    ctx.fillRect(PLAY_LEFT - 2, TERRACE_Y - 12, 4, 12);
    ctx.fillRect(PLAY_RIGHT - 2, TERRACE_Y - 12, 4, 12);
  }

  function drawStonePlatforms() {
    for (const plat of platforms) {
      ctx.save();
      // Stone body
      const grad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      grad.addColorStop(0, "#4c6259");
      grad.addColorStop(1, "#2c3b35");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 6);
      ctx.fill();

      // Jade top trim (glows brighter when platforms are activated by beat resonance)
      const isMovable = plat.moveX !== 0 || plat.moveY !== 0;
      const isResonant = isMovable && state.pendulum.resonanceTimer > 0;
      ctx.fillStyle = isResonant ? "#d9b466" : "#7ee0ba";
      ctx.fillRect(plat.x + 6, plat.y, plat.w - 12, isResonant ? 4 : 3);

      // Subtle gold accent border
      ctx.strokeStyle = "rgba(217, 180, 102, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Rhythmic jade core indicator on movable platforms (pulses on beat)
      if (plat.moveX !== 0 || plat.moveY !== 0) {
        const pulseR = 3 + state.pendulum.beatPulse * 2.5;
        ctx.fillStyle = state.pendulum.beatPulse > 0.2 ? "#7ee0ba" : "rgba(217, 180, 102, 0.85)";
        ctx.beginPath();
        ctx.arc(plat.x + plat.w / 2, plat.y + plat.h / 2 + 1, pulseR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawPetals() {
    ctx.fillStyle = "rgba(235, 198, 206, 0.65)";
    for (const p of state.petals) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.6, p.sway, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer() {
    const p = state.player;

    ctx.save();
    // Anchor squash & stretch at the player's feet
    ctx.translate(p.x, p.y + p.h / 2);
    ctx.scale(p.scaleX, p.scaleY);
    ctx.translate(-p.x, -(p.y + p.h / 2));

    const x = p.x - p.w / 2;
    const y = p.y - p.h / 2;

    // Soft jade aura (brighter during Resonance Surge)
    ctx.shadowColor = state.pendulum.resonanceTimer > 0
      ? "rgba(217, 180, 102, 0.75)"
      : "rgba(126, 224, 186, 0.45)";
    ctx.shadowBlur = state.pendulum.resonanceTimer > 0 ? 22 : 14;

    // Jade guardian cloak/body
    ctx.fillStyle = "#4ca888";
    ctx.strokeStyle = "#d9b466";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y + 10, p.w, p.h - 10, 8);
    ctx.fill();
    ctx.stroke();

    // Head / crown
    ctx.fillStyle = "#e7e3d6";
    ctx.beginPath();
    ctx.arc(p.x, y + 10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes indicating facing direction
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#182622";
    ctx.beginPath();
    ctx.arc(p.x + p.facing * 4, y + 9, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOrbs() {
    for (const orb of state.orbs) {
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = orb.golden ? "rgba(217, 180, 102, 0.8)" : "rgba(126, 224, 186, 0.8)";
      ctx.fillStyle = orb.golden ? "#d9b466" : "#7ee0ba";
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.arc(orb.x - orb.r * 0.3, orb.y - orb.r * 0.3, orb.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawCounterweights() {
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 8);
    for (const cw of state.counterweights) {
      ctx.save();
      ctx.translate(cw.x, cw.y);

      // Danger indicator ring
      ctx.strokeStyle = `rgba(224, 108, 108, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, cw.r + 5 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating stone block
      ctx.rotate(cw.rot);
      ctx.fillStyle = "#3a403d";
      ctx.strokeStyle = "#e06c6c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-cw.r, -cw.r, cw.r * 2, cw.r * 2, 5);
      ctx.fill();
      ctx.stroke();

      // Glowing crack lines
      ctx.strokeStyle = "#f29d79";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-cw.r * 0.6, -cw.r * 0.5);
      ctx.lineTo(0, -cw.r * 0.1);
      ctx.lineTo(cw.r * 0.5, cw.r * 0.6);
      ctx.moveTo(0, -cw.r * 0.1);
      ctx.lineTo(-cw.r * 0.4, cw.r * 0.5);
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawParticles() {
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRipples() {
    for (const rp of state.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPendulum() {
    const pend = state.pendulum;
    const weightX = NODE_LEFT_X + pend.weightT * (NODE_RIGHT_X - NODE_LEFT_X);

    ctx.save();

    // Taut jade-gold beam between the two nodes
    ctx.strokeStyle = "rgba(217, 180, 102, 0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(NODE_LEFT_X, BEAM_Y);
    ctx.lineTo(NODE_RIGHT_X, BEAM_Y);
    ctx.stroke();

    // Left & Right Nodes
    for (const nx of [NODE_LEFT_X, NODE_RIGHT_X]) {
      ctx.fillStyle = "#2b473e";
      ctx.strokeStyle = "#d9b466";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(nx, BEAM_Y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Swinging pendulum arm & bob
    const armLen = 58;
    const bobX = weightX + Math.sin(pend.angle) * armLen;
    const bobY = BEAM_Y + Math.cos(pend.angle) * armLen;

    ctx.strokeStyle = "#7ee0ba";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(weightX, BEAM_Y);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    ctx.fillStyle = "#d9b466";
    ctx.shadowColor = "rgba(217, 180, 102, 0.6)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(bobX, bobY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Sliding counterweight on the beam
    ctx.fillStyle = pend.dragging ? "#7ee0ba" : "#4ca888";
    ctx.strokeStyle = "#d9b466";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(weightX - 16, BEAM_Y - 12, 32, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawSpotlight() {
    if (state.level < 2 || state.mode !== "playing") return;

    const originX = W / 2;
    const originY = 36;
    const sweepAngle = Math.PI / 2 + Math.sin(state.time * 0.75) * 0.62;
    const coneHalf = state.pendulum.resonanceTimer > 0 ? 0.42 : 0.28;
    const reach = H * 1.15;

    const x1 = originX + Math.cos(sweepAngle - coneHalf) * reach;
    const y1 = originY + Math.sin(sweepAngle - coneHalf) * reach;
    const x2 = originX + Math.cos(sweepAngle + coneHalf) * reach;
    const y2 = originY + Math.sin(sweepAngle + coneHalf) * reach;

    ctx.save();
    // Darken everything outside the rotating spotlight cone
    ctx.fillStyle = "rgba(8, 14, 12, 0.68)";
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(originX, originY);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill("evenodd");

    // Subtle jade-gold beam edge
    ctx.strokeStyle = "rgba(217, 180, 102, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(x1, y1);
    ctx.moveTo(originX, originY);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    drawSkyAndMountains();
    drawDecorativeStructures();
    drawTerraceFloor();
    drawStonePlatforms();
    drawPendulum();
    drawPetals();
    drawRipples();
    drawParticles();
    drawOrbs();
    drawCounterweights();
    drawPlayer();
    drawSpotlight();

    if (state.transitionAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(14, 25, 23, ${state.transitionAlpha})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function strikeMetronome() {
    if (state.mode !== "playing") return;

    state.elapsed += dt;
    timerEl.textContent = formatTime(state.elapsed);
    const pend = state.pendulum;
    const mod = pend.phase % Math.PI;
    const distToBeat = Math.min(mod, Math.PI - mod);
    const weightX = NODE_LEFT_X + pend.weightT * (NODE_RIGHT_X - NODE_LEFT_X);

    if (distToBeat <= 0.45) {
      pend.resonanceTimer = 4.5;
      pend.beatPulse = 1;
      state.streak += 1;
      state.score += 15 + Math.min(state.streak, 10);
      addRipple(weightX, BEAM_Y + 24, "#d9b466");
      spawnParticles(weightX, BEAM_Y + 24, "#d9b466", 14);
      playTone(587.33, 0.25, "sine", 0.09);
      syncHud();
    } else {
      state.streak = 0;
      addRipple(weightX, BEAM_Y + 24, "#c76868");
      playTone(190, 0.14, "sawtooth", 0.05);
      syncHud();
    }
  }

  // Input handlers
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      state.keys.left = true;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      state.keys.right = true;
    } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
      if (!state.keys.jump) {
        state.player.jumpBuffer = 0.12;
      }
      state.keys.jump = true;
      if (state.mode === "playing") e.preventDefault();
    } else if (e.key === "q" || e.key === "Q" || e.key === "[") {
      state.keys.weightLeft = true;
    } else if (e.key === "e" || e.key === "E" || e.key === "]") {
      state.keys.weightRight = true;
    } else if (e.key === "f" || e.key === "F" || e.key === "Enter") {
      strikeMetronome();
    } else if (e.key === "r" || e.key === "R") {
      if (state.mode !== "menu") {
        startGame(state.level);
      }
    } else if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (state.mode === "playing" || state.mode === "paused") {
        togglePause();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      state.keys.left = false;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      state.keys.right = false;
    } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
      state.keys.jump = false;
    } else if (e.key === "q" || e.key === "Q" || e.key === "[") {
      state.keys.weightLeft = false;
    } else if (e.key === "e" || e.key === "E" || e.key === "]") {
      state.keys.weightRight = false;
    }
  });

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (W / rect.width),
      y: (e.clientY - rect.top) * (H / rect.height),
    };
  }

  function updateWeightFromPointer(x) {
    const t = (x - NODE_LEFT_X) / (NODE_RIGHT_X - NODE_LEFT_X);
    state.pendulum.targetT = Math.max(0, Math.min(1, t));
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;

    state.elapsed += dt;
    timerEl.textContent = formatTime(state.elapsed);
    const pos = getCanvasCoords(e);
    if (
      pos.x >= NODE_LEFT_X - 24 &&
      pos.x <= NODE_RIGHT_X + 24 &&
      Math.abs(pos.y - BEAM_Y) <= 32
    ) {
      state.pendulum.dragging = true;
      updateWeightFromPointer(pos.x);
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (!state.pendulum.dragging) return;
    const pos = getCanvasCoords(e);
    updateWeightFromPointer(pos.x);
  });

  window.addEventListener("pointerup", () => {
    state.pendulum.dragging = false;
  });

  startBtn.addEventListener("click", () => {
    if (state.mode === "paused") {
      pauseBtn.disabled = false;
      togglePause();
    } else if (state.mode === "gameover" && state.level >= 2 && !state.level2Completed) {
      startGame(2);
    } else {
      startGame(1);
    }
  });

  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", () => startGame(state.level));

  initAmbientPetals();
  syncHud();
  requestAnimationFrame(loop);
})();
