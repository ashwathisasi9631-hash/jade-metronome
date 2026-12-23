(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const streakEl = document.getElementById("streakValue");
  const livesEl = document.getElementById("livesValue");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlayDescEl = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  const W = canvas.width;
  const H = canvas.height;
  const TERRACE_Y = H - 86;

  const state = {
    mode: "menu", // "menu" | "playing" | "paused" | "gameover"
    score: 0,
    streak: 0,
    lives: 3,
    time: 0,
    spawnTimer: 0,
    spawnInterval: 1.15,
    keys: { left: false, right: false },
    pointerX: null,
    player: {
      x: W / 2,
      y: TERRACE_Y - 14,
      width: 96,
      height: 18,
      speed: 520,
    },
    orbs: [],
    petals: [],
    ripples: [],
  };

  function initAmbientPetals() {
    state.petals = Array.from({ length: 22 }, () => ({
      x: Math.random() * W,
      y: Math.random() * TERRACE_Y,
      r: 2.5 + Math.random() * 3,
      vx: -14 - Math.random() * 18,
      vy: 18 + Math.random() * 22,
      sway: Math.random() * Math.PI * 2,
    }));
  }

  function resetGame() {
    state.score = 0;
    state.streak = 0;
    state.lives = 3;
    state.spawnTimer = 0.4;
    state.spawnInterval = 1.15;
    state.orbs = [];
    state.ripples = [];
    state.player.x = W / 2;
    syncHud();
  }

  function syncHud() {
    scoreEl.textContent = String(state.score);
    streakEl.textContent = String(state.streak);
    livesEl.textContent = String(state.lives);
  }

  function setOverlay(visible, title, desc, btnLabel) {
    overlayTitleEl.textContent = title;
    overlayDescEl.innerHTML = desc;
    startBtn.textContent = btnLabel;
    overlayEl.classList.toggle("visible", visible);
  }

  function startGame() {
    resetGame();
    state.mode = "playing";
    pauseBtn.disabled = false;
    pauseBtn.textContent = "Pause";
    setOverlay(false, "", "", "");
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      pauseBtn.textContent = "Resume";
      setOverlay(
        true,
        "Paused",
        "The terrace garden rests in stillness.",
        "Resume"
      );
    } else if (state.mode === "paused") {
      state.mode = "playing";
      pauseBtn.textContent = "Pause";
      setOverlay(false, "", "", "");
    }
  }

  function spawnOrb() {
    const isGolden = Math.random() < 0.2;
    state.orbs.push({
      x: 60 + Math.random() * (W - 120),
      y: -20,
      r: isGolden ? 14 : 11,
      vy: (isGolden ? 215 : 165) + Math.min(state.score * 1.2, 140),
      golden: isGolden,
    });
  }

  function addRipple(x, y, color) {
    state.ripples.push({ x, y, r: 6, maxR: 44, alpha: 0.85, color });
  }

  function update(dt) {
    state.time += dt;

    // Ambient drifting petals always animate gently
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

    // Player movement
    const p = state.player;
    if (state.keys.left) p.x -= p.speed * dt;
    if (state.keys.right) p.x += p.speed * dt;
    if (state.pointerX !== null) {
      const diff = state.pointerX - p.x;
      p.x += diff * Math.min(1, dt * 14);
    }
    const halfW = p.width / 2;
    p.x = Math.max(halfW + 18, Math.min(W - halfW - 18, p.x));

    // Spawn orbs
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnOrb();
      state.spawnInterval = Math.max(0.48, 1.15 - state.score * 0.008);
      state.spawnTimer = state.spawnInterval;
    }

    // Update orbs & collisions
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const orb = state.orbs[i];
      orb.y += orb.vy * dt;

      const hitX = Math.abs(orb.x - p.x) <= halfW + orb.r * 0.6;
      const hitY = orb.y + orb.r >= p.y - p.height / 2 && orb.y - orb.r <= p.y + p.height / 2;

      if (hitX && hitY) {
        state.streak += 1;
        const points = orb.golden ? 25 : 10;
        state.score += points + Math.min(state.streak, 10);
        addRipple(orb.x, p.y - 6, orb.golden ? "#d9b466" : "#7ee0ba");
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
            `Final Score: <strong>${state.score}</strong>. Return to the terrace and try again.`,
            "Play Again"
          );
        }
      }
    }

    // Update ripples
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += dt * 75;
      rp.alpha -= dt * 1.6;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        state.ripples.splice(i, 1);
      }
    }
  }

  function drawBackground() {
    // Evening sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, TERRACE_Y);
    sky.addColorStop(0, "#101b19");
    sky.addColorStop(0.55, "#192b27");
    sky.addColorStop(1, "#233a33");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, TERRACE_Y);

    // Moon
    ctx.save();
    ctx.fillStyle = "rgba(231, 227, 214, 0.9)";
    ctx.shadowColor = "rgba(231, 227, 214, 0.35)";
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.arc(W - 130, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant misty mountains
    ctx.fillStyle = "#172622";
    ctx.beginPath();
    ctx.moveTo(0, TERRACE_Y);
    ctx.lineTo(0, 290);
    ctx.lineTo(170, 210);
    ctx.lineTo(350, 285);
    ctx.lineTo(540, 195);
    ctx.lineTo(760, 275);
    ctx.lineTo(W, 220);
    ctx.lineTo(W, TERRACE_Y);
    ctx.closePath();
    ctx.fill();

    // Swaying bamboo silhouettes on left & right
    ctx.strokeStyle = "rgba(18, 30, 27, 0.85)";
    ctx.lineWidth = 6;
    const sway = Math.sin(state.time * 1.1) * 6;
    for (const bx of [36, 62, W - 44, W - 70]) {
      ctx.beginPath();
      ctx.moveTo(bx, TERRACE_Y);
      ctx.quadraticCurveTo(bx + sway * 0.5, TERRACE_Y * 0.5, bx + sway, 40);
      ctx.stroke();
    }

    // Imperial stone terrace floor
    const floorGrad = ctx.createLinearGradient(0, TERRACE_Y, 0, H);
    floorGrad.addColorStop(0, "#2f3d38");
    floorGrad.addColorStop(1, "#1c2623");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, TERRACE_Y, W, H - TERRACE_Y);

    // Jade & gold balustrade line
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
      ctx.lineTo(x - 24, H);
      ctx.stroke();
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
    const x = p.x - p.width / 2;
    const y = p.y - p.height / 2;

    ctx.save();
    ctx.fillStyle = "#4ca888";
    ctx.strokeStyle = "#d9b466";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, p.width, p.height, 9);
    ctx.fill();
    ctx.stroke();

    // Inner jade highlight
    ctx.fillStyle = "rgba(126, 224, 186, 0.45)";
    ctx.fillRect(x + 12, y + 3, p.width - 24, 4);
    ctx.restore();
  }

  function drawOrbs() {
    for (const orb of state.orbs) {
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = orb.golden ? "rgba(217, 180, 102, 0.75)" : "rgba(126, 224, 186, 0.75)";
      ctx.fillStyle = orb.golden ? "#d9b466" : "#7ee0ba";
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(orb.x - orb.r * 0.3, orb.y - orb.r * 0.3, orb.r * 0.28, 0, Math.PI * 2);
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
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function render() {
    drawBackground();
    drawPetals();
    drawRipples();
    drawOrbs();
    drawPlayer();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input handlers
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      state.keys.left = true;
      state.pointerX = null;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      state.keys.right = true;
      state.pointerX = null;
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
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.mode !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    state.pointerX = (e.clientX - rect.left) * scaleX;
  });

  canvas.addEventListener("pointerleave", () => {
    state.pointerX = null;
  });

  startBtn.addEventListener("click", () => {
    if (state.mode === "paused") {
      togglePause();
    } else {
      startGame();
    }
  });

  pauseBtn.addEventListener("click", togglePause);

  initAmbientPetals();
  syncHud();
  requestAnimationFrame(loop);
})();
