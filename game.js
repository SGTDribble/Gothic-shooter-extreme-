
// Gothic Blaster - Dark Sci‑Fi Mobile Core
// One-thumb shooter with story, campaign, endless, shop, elites, bosses & basic achievements.
// This is designed as a core that you can wrap into an iOS app using WKWebView / Capacitor / Cordova.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

// ----- AUDIO -----
const sShoot   = document.getElementById("s-shoot");
const sExplode = document.getElementById("s-explode");
const sPower   = document.getElementById("s-power");

function playSafe(sound) {
  if (!sound) return;
  try {
    sound.currentTime = 0;
    sound.play();
  } catch(e) {}
}

// ----- SAVE DATA -----
let saveData = JSON.parse(localStorage.getItem("gothicBlasterSave") || "null") || {
  highScore: 0,
  coins: 0,
  bestLevel: 1,
  achievements: {
    firstBlood: false,
    eliteSlayer: false,
    bossBreaker: false,
    coinHoarder: false,
    endlessUnlocked: false
  },
  purchases: {
    removeAds: false,
    starterPack: false
  }
};

function persist() {
  localStorage.setItem("gothicBlasterSave", JSON.stringify(saveData));
}

// ----- GAME STATE -----
let state = "menu"; // menu, story, play, pause, shop, achievements
let mode  = "campaign"; // "campaign" or "endless"

// Story text (PEGI 7 safe dark sci‑fi)
const storyLines = [
  "In the ruins of the Outer Cathedral Belt,",
  "alien warfleets breach the Gothic Expanse...",
  "You are the last sanctioned void-hunter.",
  "Your gunship: G.B.‑01 'Gothic Blaster'.",
  "Hold the line. Cleanse the void."
];
let storyIndex = 0;

// ----- ENTITIES -----
let player = {
  x: canvas.width / 2,
  y: canvas.height - 110,
  hp: 100,
  maxHp: 100,
  score: 0,
  coins: 0,
  level: 1,
  weaponTier: 1 // 1 = single, 2 = triple, 3 = fan
};

let bullets   = [];
let enemies   = [];
let elites    = [];
let boss      = null;
let powerups  = [];
let particles = [];

let touchX = null;
canvas.addEventListener("touchmove", e => {
  touchX = e.touches[0].clientX;
}, { passive: true });

canvas.addEventListener("touchstart", e => {
  if (state === "menu") {
    state = "story";
    return;
  }
  if (state === "story") {
    storyIndex++;
    if (storyIndex >= storyLines.length) {
      startRun("campaign");
    }
    return;
  }
  if (state === "shop" || state === "achievements" || state === "pause") {
    state = "menu";
    return;
  }
}, { passive: true });

// ----- START / RESET -----
let shootTimer = null;
let powerTimer = null;

function startRun(selectedMode) {
  mode = selectedMode;
  bullets = [];
  enemies = [];
  elites  = [];
  boss    = null;
  powerups = [];
  particles = [];
  player.hp = player.maxHp;
  player.score = 0;
  player.coins = 0;
  player.level = 1;
  storyIndex = 0;
  state = "play";

  spawnWave(player.level);
  if (shootTimer) clearInterval(shootTimer);
  if (powerTimer) clearInterval(powerTimer);
  shootTimer = setInterval(shoot, 160);
  powerTimer = setInterval(spawnPowerup, 6000);
}

// ----- SHOOTING -----
function shoot() {
  if (state !== "play") return;
  let t = player.weaponTier;
  if (t === 1) {
    bullets.push({ x: player.x, y: player.y - 20, dy: -12 });
  } else if (t === 2) {
    bullets.push({ x: player.x - 12, y: player.y - 20, dy: -12 });
    bullets.push({ x: player.x + 12, y: player.y - 20, dy: -12 });
  } else {
    for (let i = -1; i <= 1; i++) {
      bullets.push({ x: player.x + i * 14, y: player.y - 20, dy: -12 });
    }
  }
  playSafe(sShoot);
}

// ----- WAVES / ENEMIES -----
function spawnWave(level) {
  enemies = [];
  elites  = [];
  const count = 6 + level;
  for (let i = 0; i < count; i++) {
    enemies.push({
      x: 60 + (i * 60) % (canvas.width - 120),
      y: 60 + (i * 22),
      hp: 30 + level * 10,
      speed: 0.4 + level * 0.05,
      type: "grunt"
    });
  }
  if (level >= 3) {
    elites.push({
      x: canvas.width / 4,
      y: 80,
      hp: 120 + level * 20,
      speed: 0.6,
      dir: 1,
      type: "elite-zigzag"
    });
  }
}

function spawnBoss(level) {
  boss = {
    x: canvas.width / 2,
    y: 130,
    hp: 350 + level * 220,
    maxHp: 350 + level * 220
  };
}

// ----- POWERUPS -----
function spawnPowerup() {
  if (state !== "play") return;
  powerups.push({
    x: 40 + Math.random() * (canvas.width - 80),
    y: -20,
    type: Math.random() < 0.5 ? "heal" : "coin"
  });
}

// ----- ACHIEVEMENTS -----
function unlockAchievement(key) {
  if (!saveData.achievements[key]) {
    saveData.achievements[key] = true;
    persist();
    // Could show small toast in-game
  }
}

// ----- SHOP (LOGIC ONLY, UI is drawn in menu) -----
function buyUpgrade(type) {
  // Simple shop logic for now
  if (type === "weapon" && saveData.coins >= 200) {
    saveData.coins -= 200;
    player.weaponTier = Math.min(player.weaponTier + 1, 3);
    persist();
  }
  if (type === "maxhp" && saveData.coins >= 150) {
    saveData.coins -= 150;
    player.maxHp += 10;
    player.hp = player.maxHp;
    persist();
  }
  if (type === "removeAds" && !saveData.purchases.removeAds) {
    // In app stores, you would call StoreKit / BillingClient here
    // Example stub:
    // initiatePurchase("com.yourstudio.gothicblaster.removeads");
    // For now we just mark as owned for testing:
    saveData.purchases.removeAds = true;
    persist();
  }
}

// ----- UPDATE LOOP -----
function update() {
  if (state !== "play") return;

  // Move player
  if (touchX !== null) {
    player.x += (touchX - player.x) * 0.18;
  }

  // Clamp
  player.x = Math.max(30, Math.min(canvas.width - 30, player.x));

  // Bullets
  bullets.forEach(b => b.y += b.dy);
  bullets = bullets.filter(b => b.y > -30);

  // Enemies
  enemies.forEach(e => {
    e.y += e.speed;
    if (e.y > canvas.height - 140) {
      player.hp = 0;
    }
  });

  // Elites
  elites.forEach(el => {
    el.y += el.speed;
    el.x += el.dir * 4;
    if (el.x < 30 || el.x > canvas.width - 30) el.dir *= -1;
    if (el.y > canvas.height - 160) {
      player.hp = 0;
    }
  });

  // Collisions
  bullets.forEach((b, bi) => {
    enemies.forEach((e, ei) => {
      if (Math.abs(b.x - e.x) < 24 && Math.abs(b.y - e.y) < 20) {
        e.hp -= 20;
        bullets.splice(bi, 1);
        if (e.hp <= 0) {
          spawnExplosion(e.x, e.y, "#0aff61");
          enemies.splice(ei, 1);
          player.score += 100;
          player.coins += 2;
          saveData.coins += 2;
          unlockAchievement("firstBlood");
        }
      }
    });

    elites.forEach((el, ei) => {
      if (Math.abs(b.x - el.x) < 28 && Math.abs(b.y - el.y) < 24) {
        el.hp -= 25;
        bullets.splice(bi, 1);
        if (el.hp <= 0) {
          spawnExplosion(el.x, el.y, "#ffae00");
          elites.splice(ei, 1);
          player.score += 250;
          player.coins += 5;
          saveData.coins += 5;
          unlockAchievement("eliteSlayer");
        }
      }
    });

    if (boss) {
      if (Math.abs(b.x - boss.x) < 90 && Math.abs(b.y - boss.y) < 60) {
        boss.hp -= 15;
        bullets.splice(bi, 1);
        if (boss.hp <= 0) {
          spawnExplosion(boss.x, boss.y, "red");
          player.score += 800;
          player.coins += 20;
          saveData.coins += 20;
          unlockAchievement("bossBreaker");
          boss = null;
          player.level++;
          if (player.level > saveData.bestLevel) saveData.bestLevel = player.level;
          persist();
          spawnWave(player.level);
        }
      }
    }
  });

  // Powerups
  powerups.forEach((p, pi) => {
    p.y += 3;
    if (Math.abs(player.x - p.x) < 28 && Math.abs(player.y - p.y) < 32) {
      if (p.type === "heal") {
        player.hp = Math.min(player.maxHp, player.hp + 20);
      } else {
        player.coins += 10;
        saveData.coins += 10;
        if (saveData.coins >= 200) unlockAchievement("coinHoarder");
      }
      playSafe(sPower);
      powerups.splice(pi, 1);
    }
  });

  // Particles
  particles.forEach(p => {
    p.x += p.dx;
    p.y += p.dy;
    p.life--;
  });
  particles = particles.filter(p => p.life > 0);

  // Boss spawn check
  if (enemies.length === 0 && elites.length === 0 && !boss) {
    spawnBoss(player.level);
  }

  // Death check
  if (player.hp <= 0) {
    saveData.highScore = Math.max(saveData.highScore, player.score);
    persist();
    alert("Game Over!\nScore: " + player.score + "\nHigh Score: " + saveData.highScore);
    state = "menu";
    bullets = [];
    enemies = [];
    elites = [];
    boss = null;
    powerups = [];
    particles = [];
  }
}

// ----- PARTICLES -----
function spawnExplosion(x, y, color) {
  for (let i = 0; i < 24; i++) {
    particles.push({
      x, y,
      dx: (Math.random() - 0.5) * 6,
      dy: (Math.random() - 0.5) * 6,
      life: 20 + Math.random() * 10,
      color
    });
  }
  playSafe(sExplode);
}

// ----- DRAW -----
function drawBackground() {
  // simple starfield
  ctx.fillStyle = "#050308";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = "#443355";
  for (let i=0; i<40; i++) {
    const x = (i * 97 + Date.now() * 0.02) % canvas.width;
    const y = (i * 57) % canvas.height;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawMenu() {
  drawBackground();
  ctx.fillStyle = "#f5e9ff";
  ctx.font = "32px system-ui";
  ctx.fillText("Gothic Blaster", 40, 120);

  ctx.font = "18px system-ui";
  ctx.fillText("Dark sci‑fi one-thumb space shooter.", 40, 160);
  ctx.fillText("High Score: " + saveData.highScore, 40, 200);
  ctx.fillText("Best Level: " + saveData.bestLevel, 40, 230);
  ctx.fillText("Coins: " + saveData.coins, 40, 260);

  ctx.fillText("Tap to begin Story / Campaign", 40, 320);
  ctx.fillText("PegI 7 - mild sci‑fi violence", 40, 360);

  ctx.fillText("Shop: (concept) Weapon / Max HP / Remove Ads", 40, 420);
  ctx.fillText("Achievements: First Blood, Elite Slayer, Boss Breaker, Coin Hoarder", 40, 450);
}

function drawStory() {
  drawBackground();
  ctx.fillStyle = "#f5e9ff";
  ctx.font = "24px system-ui";
  ctx.fillText("Briefing", 40, 90);
  ctx.font = "20px system-ui";
  ctx.fillText(storyLines[storyIndex], 40, 150);
  ctx.font = "16px system-ui";
  ctx.fillText("Tap to continue...", 40, 210);
}

function drawHUD() {
  ctx.fillStyle = "#ffffff";
  ctx.font = "16px system-ui";
  ctx.fillText("HP: " + player.hp + " / " + player.maxHp, 16, 26);
  ctx.fillText("Score: " + player.score, 16, 48);
  ctx.fillText("Level: " + player.level + " (" + mode + ")", 16, 70);
  ctx.fillText("Coins: " + (saveData.coins), 16, 92);
}

function drawPlayer() {
  ctx.fillStyle = "#b775ff";
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x - 26, player.y + 48);
  ctx.lineTo(player.x + 26, player.y + 48);
  ctx.closePath();
  ctx.fill();

  // small gothic fins
  ctx.fillRect(player.x - 18, player.y + 40, 6, 16);
  ctx.fillRect(player.x + 12, player.y + 40, 6, 16);
}

function drawEnemies() {
  enemies.forEach(e => {
    ctx.fillStyle = "#46ff9a";
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, 24, 16, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillRect(e.x - 16, e.y + 8, 32, 4);
  });
}

function drawElites() {
  elites.forEach(el => {
    ctx.fillStyle = "#ffb347";
    ctx.beginPath();
    ctx.ellipse(el.x, el.y, 30, 20, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillRect(el.x - 20, el.y + 10, 40, 4);
  });
}

function drawBoss() {
  if (!boss) return;
  ctx.fillStyle = "#ff3355";
  ctx.fillRect(boss.x - 90, boss.y - 50, 180, 100);
  // boss HP bar
  ctx.fillStyle = "#333";
  ctx.fillRect(canvas.width/2 - 80, 20, 160, 8);
  ctx.fillStyle = "#ff3355";
  const frac = boss.hp / boss.maxHp;
  ctx.fillRect(canvas.width/2 - 80, 20, 160 * frac, 8);
}

function drawPowerups() {
  powerups.forEach(p => {
    ctx.fillStyle = p.type === "heal" ? "#4cf3ff" : "#ffe35c";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI*2);
    ctx.fill();
  });
}

function drawParticles() {
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / 30);
    ctx.fillRect(p.x, p.y, 4, 4);
    ctx.globalAlpha = 1;
  });
}

function drawBullets() {
  bullets.forEach(b => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(b.x - 2, b.y, 4, 12);
  });
}

function loop() {
  if (state === "menu") {
    drawMenu();
  } else if (state === "story") {
    drawStory();
  } else {
    update();
    drawBackground();
    drawPlayer();
    drawBullets();
    drawEnemies();
    drawElites();
    drawBoss();
    drawPowerups();
    drawParticles();
    drawHUD();
  }
  requestAnimationFrame(loop);
}
loop();
