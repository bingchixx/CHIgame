const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const playerHealthEl = document.getElementById("playerHealth");
const enemyHealthEl = document.getElementById("enemyHealth");
const statusEl = document.getElementById("roundStatus");
const comboEl = document.getElementById("comboCount");
const restartBtn = document.getElementById("restartBtn");
const controlButtons = document.querySelectorAll(".control-btn");

const keys = new Set();
const particles = [];
let lastTime = performance.now();
let screenShake = 0;
let combo = 0;
let comboTimer = 0;
let gameOver = false;
let hasStarted = false;

const arena = {
  floor: 420,
  left: 50,
  right: 910,
};

function makeFighter(config) {
  return {
    ...config,
    width: 66,
    height: 128,
    vx: 0,
    vy: 0,
    health: 100,
    facing: config.facing,
    attackCooldown: 0,
    attackTimer: 0,
    blockTimer: 0,
    hurtTimer: 0,
    hitLanded: false,
    grounded: true,
  };
}

let player = makeFighter({
  x: 250,
  y: arena.floor,
  color: "#3dd6c6",
  trim: "#8defff",
  facing: 1,
});

let enemy = makeFighter({
  x: 700,
  y: arena.floor,
  color: "#f25b66",
  trim: "#ffc259",
  facing: -1,
});

function resetGame() {
  player = makeFighter({
    x: 250,
    y: arena.floor,
    color: "#3dd6c6",
    trim: "#8defff",
    facing: 1,
  });
  enemy = makeFighter({
    x: 700,
    y: arena.floor,
    color: "#f25b66",
    trim: "#ffc259",
    facing: -1,
  });
  particles.length = 0;
  combo = 0;
  comboTimer = 0;
  screenShake = 0;
  gameOver = false;
  hasStarted = false;
  statusEl.textContent = "READY";
  updateUi();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function fighterBox(fighter) {
  return {
    x: fighter.x - fighter.width / 2,
    y: fighter.y - fighter.height,
    width: fighter.width,
    height: fighter.height,
  };
}

function attackBox(fighter) {
  const reach = 82;
  return {
    x: fighter.x + (fighter.facing > 0 ? 24 : -24 - reach),
    y: fighter.y - 104,
    width: reach,
    height: 58,
  };
}

function spawnHitBurst(x, y, color) {
  for (let i = 0; i < 16; i += 1) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 360,
      vy: (Math.random() - 0.7) * 260,
      size: 3 + Math.random() * 5,
      life: 0.35 + Math.random() * 0.25,
      color,
    });
  }
}

function startAttack(fighter) {
  if (fighter.attackCooldown > 0 || fighter.attackTimer > 0 || gameOver) return;
  if (fighter === player && !hasStarted) {
    hasStarted = true;
    statusEl.textContent = "FIGHT";
  }
  fighter.attackTimer = 0.24;
  fighter.attackCooldown = fighter === enemy ? 0.78 : 0.46;
  fighter.hitLanded = false;
}

function applyHit(attacker, defender, isPlayerHit) {
  if (attacker.hitLanded || attacker.attackTimer < 0.1) return;
  if (!rectsOverlap(attackBox(attacker), fighterBox(defender))) return;

  const blocked = defender.blockTimer > 0 && defender.facing !== attacker.facing;
  const damage = blocked ? 5 : attacker === enemy ? 8 : 13;
  defender.health = clamp(defender.health - damage, 0, 100);
  defender.hurtTimer = blocked ? 0.11 : 0.24;
  defender.vx += attacker.facing * (blocked ? 80 : 190);
  screenShake = blocked ? 4 : 9;
  attacker.hitLanded = true;
  spawnHitBurst(defender.x - defender.facing * 28, defender.y - 82, blocked ? "#71fff1" : "#ffe082");

  if (isPlayerHit) {
    combo += 1;
    comboTimer = 1.3;
  } else {
    combo = 0;
  }

  if (defender.health <= 0) {
    gameOver = true;
    statusEl.textContent = defender === enemy ? "YOU WIN" : "K.O.";
  }
}

function updatePlayer(dt) {
  const speed = player.blockTimer > 0 ? 145 : 255;
  player.vx = 0;

  const moving = keys.has("KeyA") || keys.has("KeyD") || keys.has("KeyW") || keys.has("Space");
  if ((moving || keys.has("KeyJ") || keys.has("KeyK")) && !hasStarted) {
    hasStarted = true;
    statusEl.textContent = "FIGHT";
  }

  if (keys.has("KeyA")) player.vx -= speed;
  if (keys.has("KeyD")) player.vx += speed;
  if ((keys.has("KeyW") || keys.has("Space")) && player.grounded) {
    player.vy = -560;
    player.grounded = false;
  }
  if (keys.has("KeyJ")) startAttack(player);
  player.blockTimer = keys.has("KeyK") ? 0.08 : Math.max(0, player.blockTimer - dt);
}

function updateEnemy(dt) {
  if (!hasStarted) {
    enemy.vx = Math.sin(performance.now() / 420) * 18;
    enemy.blockTimer = 0;
    return;
  }

  if (gameOver) {
    enemy.vx *= 0.86;
    return;
  }

  const distance = player.x - enemy.x;
  enemy.facing = distance > 0 ? 1 : -1;

  if (enemy.hurtTimer > 0) {
    enemy.vx *= 0.82;
  } else if (Math.abs(distance) > 118) {
    enemy.vx = Math.sign(distance) * 168;
  } else {
    enemy.vx = Math.sin(performance.now() / 280) * 42;
    if (enemy.attackCooldown <= 0 && Math.random() < dt * 1.45) {
      startAttack(enemy);
    }
    enemy.blockTimer = player.attackTimer > 0 && Math.random() < 0.58 ? 0.1 : Math.max(0, enemy.blockTimer - dt);
  }
}

function updateFighter(fighter, dt) {
  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.attackTimer = Math.max(0, fighter.attackTimer - dt);
  fighter.hurtTimer = Math.max(0, fighter.hurtTimer - dt);
  fighter.blockTimer = Math.max(0, fighter.blockTimer - dt);

  fighter.vy += 1500 * dt;
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;
  fighter.vx *= Math.pow(0.0008, dt);

  if (fighter.y >= arena.floor) {
    fighter.y = arena.floor;
    fighter.vy = 0;
    fighter.grounded = true;
  }

  fighter.x = clamp(fighter.x, arena.left, arena.right);
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 780 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function updateUi() {
  playerHealthEl.style.transform = `scaleX(${player.health / 100})`;
  enemyHealthEl.style.transform = `scaleX(${enemy.health / 100})`;
  comboEl.textContent = combo;
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#162130");
  sky.addColorStop(0.58, "#332632");
  sky.addColorStop(1, "#15130f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255, 197, 94, 0.16)";
  ctx.fillRect(0, 0, canvas.width, 105);

  const buildings = [
    [32, 182, 94, 240],
    [146, 132, 110, 290],
    [292, 178, 130, 244],
    [468, 112, 128, 310],
    [640, 156, 116, 266],
    [806, 126, 112, 296],
  ];
  buildings.forEach(([x, y, w, h], index) => {
    ctx.fillStyle = index % 2 ? "#18202b" : "#1f2430";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(255, 210, 105, 0.32)";
    for (let wx = x + 16; wx < x + w - 12; wx += 28) {
      for (let wy = y + 18; wy < y + h - 24; wy += 34) {
        if ((wx + wy + index) % 3 !== 0) ctx.fillRect(wx, wy, 9, 14);
      }
    }
  });

  ctx.fillStyle = "#272018";
  ctx.fillRect(0, arena.floor, canvas.width, canvas.height - arena.floor);
  ctx.fillStyle = "#3b3327";
  ctx.fillRect(0, arena.floor, canvas.width, 8);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  for (let x = -30; x < canvas.width; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, arena.floor + 84);
    ctx.lineTo(x + 44, arena.floor);
    ctx.stroke();
  }
}

function drawFighter(fighter) {
  const bob = fighter.grounded ? Math.sin(performance.now() / 120) * 2 : 0;
  const baseY = fighter.y + bob;
  const blocking = fighter.blockTimer > 0;
  const attacking = fighter.attackTimer > 0;
  const hurt = fighter.hurtTimer > 0;

  ctx.save();
  ctx.translate(fighter.x, baseY);
  ctx.scale(fighter.facing, 1);

  ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 48, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hurt ? "#ffffff" : fighter.trim;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.lineTo(-26, -50);
  ctx.moveTo(16, -12);
  ctx.lineTo(28, -50);
  ctx.stroke();

  ctx.fillStyle = fighter.color;
  ctx.fillRect(-28, -100, 56, 72);
  ctx.fillStyle = fighter.trim;
  ctx.fillRect(-28, -100, 56, 13);

  ctx.fillStyle = "#f1c8a9";
  ctx.beginPath();
  ctx.arc(0, -122, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#10141d";
  ctx.fillRect(6, -128, 6, 5);
  ctx.fillRect(18, -128, 6, 5);

  ctx.strokeStyle = fighter.trim;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-24, -88);
  ctx.lineTo(blocking ? -58 : -46, blocking ? -86 : -64);
  ctx.stroke();

  ctx.strokeStyle = attacking ? "#fff0a6" : fighter.trim;
  ctx.lineWidth = attacking ? 18 : 12;
  ctx.beginPath();
  ctx.moveTo(24, -86);
  ctx.lineTo(attacking ? 92 : 44, attacking ? -82 : -60);
  ctx.stroke();

  if (attacking) {
    ctx.strokeStyle = "rgba(255, 236, 153, 0.65)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(70, -84, 42, -0.6, 0.75);
    ctx.stroke();
  }

  if (blocking) {
    ctx.strokeStyle = "rgba(113, 255, 241, 0.62)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-58, -86, 31, -1.2, 1.2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawParticles() {
  particles.forEach((p) => {
    ctx.globalAlpha = clamp(p.life * 2.5, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
    ctx.globalAlpha = 1;
  });
}

function drawMessage() {
  if (!gameOver) return;
  ctx.save();
  ctx.fillStyle = "rgba(5, 8, 13, 0.55)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff7d0";
  ctx.font = "900 76px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(statusEl.textContent, canvas.width / 2, canvas.height / 2);
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText("按重新開始再打一場", canvas.width / 2, canvas.height / 2 + 44);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (screenShake > 0) {
    ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    screenShake *= 0.82;
    if (screenShake < 0.4) screenShake = 0;
  }

  drawBackground();
  const first = player.x < enemy.x ? player : enemy;
  const second = first === player ? enemy : player;
  drawFighter(first);
  drawFighter(second);
  drawParticles();
  ctx.restore();
  drawMessage();
}

function tick(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (!gameOver) {
    player.facing = player.x <= enemy.x ? 1 : -1;
    updatePlayer(dt);
    updateEnemy(dt);
    updateFighter(player, dt);
    updateFighter(enemy, dt);
    applyHit(player, enemy, true);
    applyHit(enemy, player, false);
  } else {
    updateFighter(player, dt);
    updateFighter(enemy, dt);
  }

  comboTimer = Math.max(0, comboTimer - dt);
  if (comboTimer === 0) combo = 0;
  updateParticles(dt);
  updateUi();
  draw();
  requestAnimationFrame(tick);
}

window.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyJ", "KeyK", "Space"].includes(event.code)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

controlButtons.forEach((button) => {
  const code = button.dataset.key;
  const press = (event) => {
    event.preventDefault();
    keys.add(code);
    button.classList.add("is-down");
  };
  const release = (event) => {
    event.preventDefault();
    keys.delete(code);
    button.classList.remove("is-down");
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
});

restartBtn.addEventListener("click", resetGame);

resetGame();
requestAnimationFrame(tick);
