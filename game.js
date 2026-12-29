const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const uiOverlay = document.getElementById('ui-overlay');
const startBtn = document.getElementById('start-btn');
const levelCompleteOverlay = document.getElementById('level-complete-overlay');
const completeMessage = document.getElementById('complete-message');
const nextLevelBtn = document.getElementById('next-level-btn');
const victoryOverlay = document.getElementById('victory-overlay');
const victoryMessage = document.getElementById('victory-message');
const victoryRestartBtn = document.getElementById('victory-restart-btn');
const gameoverOverlay = document.getElementById('gameover-overlay');
const gameoverMessage = document.getElementById('gameover-message');
const gameoverRestartBtn = document.getElementById('gameover-restart-btn');
const touchControls = document.getElementById('touch-controls');
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnJump = document.getElementById('btn-jump');
const btnBoost = document.getElementById('btn-boost');

// Logical game resolution (16:9)
const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;
const GROUND_Y = GAME_HEIGHT - 80;
const MAX_LEVEL = 2;

let gameState = 'menu'; // 'menu' | 'playing' | 'levelComplete'
let bgOffset = 0;
let score = 0;
let levelStartScore = 0;
let currentLevel = 1;
let levelGoal = 60;
let levelTimer = 0;

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playTone(freq, endFreq, duration, type = 'sine', volume = 0.12) {
  if (!AudioCtx) return;
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), audioCtx.currentTime + duration);

  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

const sfx = {
  jump: () => playTone(260, 540, 0.14, 'sine', 0.12),
  land: () => playTone(120, 55, 0.08, 'triangle', 0.08),
  token: () => {
    playTone(587, 880, 0.1, 'sine', 0.12);
    setTimeout(() => playTone(880, 1174, 0.12, 'sine', 0.1), 55);
  },
  boost: () => playTone(220, 760, 0.22, 'sawtooth', 0.08),
  hit: () => playTone(240, 70, 0.28, 'sawtooth', 0.14),
  win: () => {
    playTone(523, 659, 0.12, 'sine', 0.12);
    setTimeout(() => playTone(659, 784, 0.12, 'sine', 0.12), 90);
    setTimeout(() => playTone(784, 1046, 0.2, 'sine', 0.14), 180);
  },
};

const clouds = [
  { x: 120, y: 90, r: 28, speed: 18 },
  { x: 380, y: 65, r: 36, speed: 12 },
  { x: 670, y: 110, r: 24, speed: 22 },
  { x: 860, y: 75, r: 32, speed: 15 },
];

const player = {
  x: 160,
  y: GROUND_Y - 48,
  width: 42,
  height: 48,
  vx: 0,
  vy: 0,
  speed: 340,
  facing: 1,
  gravity: 1900,
  fallGravityMultiplier: 1.45,
  jumpForce: -680,
  maxJumps: 2,
  jumpsLeft: 2,
  onGround: true,
  standingPlatform: null,
  coyoteTimer: 0,
  jumpBufferTimer: 0,
  animTime: 0,
  squashX: 1,
  squashY: 1,
  boostEnergy: 50,
  boostActive: false,
};

const dustParticles = [];

const platforms = [
  { baseX: 110, baseY: GROUND_Y - 105, x: 110, y: GROUND_Y - 105, baseWidth: 150, width: 150, widthOsc: 0, height: 14, dx: 50, dy: 0, speed: 0.8, phase: 0, deltaX: 0, deltaY: 0 },
  { baseX: 340, baseY: GROUND_Y - 185, x: 340, y: GROUND_Y - 185, baseWidth: 170, width: 170, widthOsc: 0, height: 14, dx: 0, dy: 35, speed: 0.9, phase: 1.2, deltaX: 0, deltaY: 0 },
  { baseX: 590, baseY: GROUND_Y - 135, x: 590, y: GROUND_Y - 135, baseWidth: 150, width: 150, widthOsc: 0, height: 14, dx: 60, dy: 20, speed: 0.7, phase: 2.4, deltaX: 0, deltaY: 0 },
  { baseX: 760, baseY: GROUND_Y - 245, x: 760, y: GROUND_Y - 245, baseWidth: 140, width: 140, widthOsc: 0, height: 14, dx: 40, dy: 0, speed: 1.0, phase: 0.7, deltaX: 0, deltaY: 0 },
  { baseX: 130, baseY: GROUND_Y - 270, x: 130, y: GROUND_Y - 270, baseWidth: 130, width: 130, widthOsc: 0, height: 14, dx: 0, dy: 30, speed: 0.75, phase: 3.1, deltaX: 0, deltaY: 0 },
];

const hazards = [
  { baseX: 290, baseY: GROUND_Y - 22, x: 290, y: GROUND_Y - 22, width: 34, height: 22, dx: 0, speed: 0, phase: 0 },
  { baseX: 560, baseY: GROUND_Y - 22, x: 560, y: GROUND_Y - 22, width: 34, height: 22, dx: 0, speed: 0, phase: 0 },
  { baseX: 790, baseY: GROUND_Y - 22, x: 790, y: GROUND_Y - 22, width: 34, height: 22, dx: 0, speed: 0, phase: 0 },
];

const tokens = [
  { x: 185, y: GROUND_Y - 145, radius: 11, collected: false, phase: 0 },
  { x: 425, y: GROUND_Y - 230, radius: 11, collected: false, phase: 1.1 },
  { x: 665, y: GROUND_Y - 180, radius: 11, collected: false, phase: 2.2 },
  { x: 830, y: GROUND_Y - 290, radius: 11, collected: false, phase: 3.3 },
  { x: 195, y: GROUND_Y - 315, radius: 11, collected: false, phase: 4.4 },
  { x: 480, y: GROUND_Y - 40, radius: 11, collected: false, phase: 5.5 },
];

const keys = {
  left: false,
  right: false,
};

function resizeCanvas() {
  const container = document.getElementById('game-container');
  const style = getComputedStyle(container);
  const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

  const availableWidth = container.clientWidth - padX;
  const availableHeight = container.clientHeight - padY;

  const scale = Math.min(availableWidth / GAME_WIDTH, availableHeight / GAME_HEIGHT);
  const displayWidth = Math.floor(GAME_WIDTH * scale);
  const displayHeight = Math.floor(GAME_HEIGHT * scale);

  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;
  canvas.width = Math.floor(GAME_WIDTH * dpr);
  canvas.height = Math.floor(GAME_HEIGHT * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function setupLevel1Layout() {
  const layout = [
    { baseX: 110, baseY: GROUND_Y - 105, baseWidth: 150, widthOsc: 0, dx: 50, dy: 0, speed: 0.8, phase: 0 },
    { baseX: 340, baseY: GROUND_Y - 185, baseWidth: 170, widthOsc: 0, dx: 0, dy: 35, speed: 0.9, phase: 1.2 },
    { baseX: 590, baseY: GROUND_Y - 135, baseWidth: 150, widthOsc: 0, dx: 60, dy: 20, speed: 0.7, phase: 2.4 },
    { baseX: 760, baseY: GROUND_Y - 245, baseWidth: 140, widthOsc: 0, dx: 40, dy: 0, speed: 1.0, phase: 0.7 },
    { baseX: 130, baseY: GROUND_Y - 270, baseWidth: 130, widthOsc: 0, dx: 0, dy: 30, speed: 0.75, phase: 3.1 },
  ];
  platforms.forEach((plat, i) => {
    Object.assign(plat, layout[i], { x: layout[i].baseX, y: layout[i].baseY, width: layout[i].baseWidth, deltaX: 0, deltaY: 0 });
  });
  hazards.length = 0;
  hazards.push(
    { baseX: 290, baseY: GROUND_Y - 22, x: 290, y: GROUND_Y - 22, width: 34, height: 22, dx: 0, speed: 0, phase: 0 },
    { baseX: 560, baseY: GROUND_Y - 22, x: 560, y: GROUND_Y - 22, width: 34, height: 22, dx: 0, speed: 0, phase: 0 },
    { baseX: 790, baseY: GROUND_Y - 22, x: 790, y: GROUND_Y - 22, width: 34, height: 22, dx: 0, speed: 0, phase: 0 }
  );
}

function startGame() {
  if (gameState === 'playing') return;
  score = 0;
  levelStartScore = 0;
  currentLevel = 1;
  levelGoal = 60;
  levelTimer = 0;
  player.x = 160;
  player.y = GROUND_Y - player.height;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.standingPlatform = null;
  player.boostEnergy = 50;
  player.boostActive = false;
  keys.left = false;
  keys.right = false;
  setupLevel1Layout();
  for (const token of tokens) {
    token.collected = false;
  }
  gameState = 'playing';
  uiOverlay.classList.add('hidden');
  levelCompleteOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  touchControls.classList.remove('hidden');
}

victoryRestartBtn.addEventListener('click', startGame);
gameoverRestartBtn.addEventListener('click', startGame);

function setupLevel2Layout() {
  const layout = [
    { baseX: 120, baseY: GROUND_Y - 115, baseWidth: 120, widthOsc: 22, dx: 70, dy: 0, speed: 1.5, phase: 0 },
    { baseX: 330, baseY: GROUND_Y - 205, baseWidth: 115, widthOsc: 26, dx: 0, dy: 55, speed: 1.7, phase: 1.0 },
    { baseX: 540, baseY: GROUND_Y - 275, baseWidth: 110, widthOsc: 24, dx: 85, dy: 25, speed: 1.4, phase: 2.1 },
    { baseX: 740, baseY: GROUND_Y - 175, baseWidth: 115, widthOsc: 28, dx: 55, dy: 40, speed: 1.8, phase: 0.6 },
    { baseX: 210, baseY: GROUND_Y - 310, baseWidth: 105, widthOsc: 20, dx: 65, dy: 0, speed: 1.6, phase: 3.0 },
  ];
  platforms.forEach((plat, i) => {
    Object.assign(plat, layout[i], { x: layout[i].baseX, y: layout[i].baseY, width: layout[i].baseWidth, deltaX: 0, deltaY: 0 });
  });

  // Add challenging mid-air moving obstacles and extra ground hazards
  hazards.length = 0;
  hazards.push(
    { baseX: 250, baseY: GROUND_Y - 24, x: 250, y: GROUND_Y - 24, width: 36, height: 24, dx: 0, speed: 0, phase: 0 },
    { baseX: 470, baseY: GROUND_Y - 24, x: 470, y: GROUND_Y - 24, width: 36, height: 24, dx: 0, speed: 0, phase: 0 },
    { baseX: 690, baseY: GROUND_Y - 24, x: 690, y: GROUND_Y - 24, width: 36, height: 24, dx: 0, speed: 0, phase: 0 },
    { baseX: 430, baseY: GROUND_Y - 145, x: 430, y: GROUND_Y - 145, width: 32, height: 24, dx: 90, speed: 1.9, phase: 0.5 },
    { baseX: 660, baseY: GROUND_Y - 235, x: 660, y: GROUND_Y - 235, width: 32, height: 24, dx: 75, speed: 2.1, phase: 2.0 }
  );
}

function nextLevel() {
  currentLevel += 1;
  levelStartScore = score;
  levelGoal = score + 60 * currentLevel;
  levelTimer = 45;
  player.x = 60;
  player.y = GROUND_Y - player.height;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.standingPlatform = null;
  player.boostActive = false;
  keys.left = false;
  keys.right = false;

  if (currentLevel === 2) {
    setupLevel2Layout();
  } else {
    for (const plat of platforms) {
      plat.speed *= 1.2;
      plat.widthOsc = Math.min(40, plat.widthOsc + 4);
    }
  }

  for (const token of tokens) {
    token.collected = false;
  }
  gameState = 'playing';
  levelCompleteOverlay.classList.add('hidden');
  touchControls.classList.remove('hidden');
}

// Touch button controls
function bindHoldButton(btn, keyName) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    keys[keyName] = true;
  });
  const release = () => {
    keys[keyName] = false;
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('pointercancel', release);
}

bindHoldButton(btnLeft, 'left');
bindHoldButton(btnRight, 'right');

btnJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (gameState === 'playing') requestJump();
});
btnJump.addEventListener('pointerup', () => {
  if (player.vy < -180) player.vy *= 0.5;
});

btnBoost.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (gameState === 'playing' && !player.boostActive && player.boostEnergy >= 30) {
    player.boostActive = true;
    sfx.boost();
  }
});

nextLevelBtn.addEventListener('click', nextLevel);

function spawnDust(x, y, count, spread = 90) {
  for (let i = 0; i < count; i++) {
    dustParticles.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y - Math.random() * 4,
      vx: (Math.random() - 0.5) * spread * 2,
      vy: -20 - Math.random() * 60,
      radius: 3 + Math.random() * 4,
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.55,
    });
  }
}

function executeJump() {
  const jumpMultiplier = player.boostActive ? 1.22 : 1;
  player.vy = player.jumpForce * jumpMultiplier;
  player.onGround = false;
  player.coyoteTimer = 0;
  player.jumpBufferTimer = 0;
  player.jumpsLeft -= 1;
  player.squashX = 0.8;
  player.squashY = 1.24;
  sfx.jump();
  spawnDust(player.x + player.width / 2, player.y + player.height, 5, 70);
}

function requestJump() {
  if (gameState !== 'playing') return;
  if (player.onGround || player.coyoteTimer > 0) {
    player.jumpsLeft = player.maxJumps;
    executeJump();
  } else if (player.jumpsLeft > 0) {
    executeJump();
  } else {
    player.jumpBufferTimer = 0.12;
  }
}

startBtn.addEventListener('click', startGame);
window.addEventListener('keydown', (e) => {
  if (gameState === 'menu' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    startGame();
    return;
  }
  if (gameState === 'playing') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      keys.left = true;
    }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      keys.right = true;
    }
    if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
      e.preventDefault();
      requestJump();
    }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') && !e.repeat) {
      if (!player.boostActive && player.boostEnergy >= 30) {
        player.boostActive = true;
        sfx.boost();
      }
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = false;
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = false;
  }
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    // Variable jump height: cut upward velocity when releasing jump early
    if (player.vy < -180) {
      player.vy *= 0.5;
    }
  }
});
canvas.addEventListener('pointerdown', () => {
  if (gameState === 'playing') requestJump();
});

let lastTime = 0;

function updatePlayer(dt) {
  player.animTime += dt;

  if (gameState === 'playing') {
    if (player.boostActive) {
      player.boostEnergy -= 25 * dt;
      if (player.boostEnergy <= 0) {
        player.boostEnergy = 0;
        player.boostActive = false;
      }
    }

    // Carry player with moving platform they are standing on
    if (player.onGround && player.standingPlatform) {
      player.x += player.standingPlatform.deltaX;
      player.y += player.standingPlatform.deltaY;
    }

    const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const activeSpeed = player.boostActive ? player.speed * 1.45 : player.speed;
    player.vx = moveDir * activeSpeed;
    if (moveDir !== 0) {
      player.facing = moveDir;
    }
    player.x = Math.max(0, Math.min(GAME_WIDTH - player.width, player.x + player.vx * dt));

    const prevBottom = player.y + player.height;
    const activeGravity = player.vy > 0 ? player.gravity * player.fallGravityMultiplier : player.gravity;
    player.vy += activeGravity * dt;
    player.y += player.vy * dt;

    if (player.onGround) {
      player.coyoteTimer = 0.1;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);

    let landedY = null;
    let landedPlatform = null;

    // Check one-way platform landings when falling or standing
    if (player.vy >= 0) {
      const newBottom = player.y + player.height;
      for (const plat of platforms) {
        const horizOverlap = player.x + player.width > plat.x && player.x < plat.x + plat.width;
        const platPrevY = plat.y - plat.deltaY;
        if (horizOverlap && prevBottom <= platPrevY + 2 && newBottom >= plat.y) {
          if (landedY === null || plat.y < landedY) {
            landedY = plat.y;
            landedPlatform = plat;
          }
        }
      }
    }

    // Check ground landing (always takes precedence if below ground)
    if (player.y + player.height >= GROUND_Y) {
      landedY = GROUND_Y;
      landedPlatform = null;
    }

    if (landedY !== null) {
      if (!player.onGround) {
        const impact = Math.min(1, player.vy / 900);
        player.squashX = 1 + 0.32 * impact;
        player.squashY = 1 - 0.28 * impact;
        if (impact > 0.25) sfx.land();
        spawnDust(player.x + player.width / 2, landedY, Math.round(4 + impact * 6), 110);
      }
      player.y = landedY - player.height;
      player.vy = 0;
      player.onGround = true;
      player.standingPlatform = landedPlatform;
      player.jumpsLeft = player.maxJumps;

      if (player.jumpBufferTimer > 0) {
        executeJump();
      }
    } else {
      player.onGround = false;
      player.standingPlatform = null;
    }
  }

  // Update landing/takeoff dust particles
  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const p = dustParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 180 * dt;
    p.life -= dt;
    if (p.life <= 0) {
      dustParticles.splice(i, 1);
    }
  }

  // Smoothly return squash/stretch to normal
  player.squashX += (1 - player.squashX) * Math.min(1, 12 * dt);
  player.squashY += (1 - player.squashY) * Math.min(1, 12 * dt);
}

let platformTime = 0;

function updatePlatforms(dt) {
  platformTime += dt;
  for (const plat of platforms) {
    const prevX = plat.x;
    const prevY = plat.y;
    plat.width = plat.baseWidth + Math.sin(platformTime * plat.speed * 1.4 + plat.phase) * plat.widthOsc;
    plat.x = plat.baseX + Math.sin(platformTime * plat.speed + plat.phase) * plat.dx;
    plat.y = plat.baseY + Math.cos(platformTime * plat.speed + plat.phase) * plat.dy;
    plat.deltaX = plat.x - prevX;
    plat.deltaY = plat.y - prevY;
  }
}

function updateTokens() {
  if (gameState !== 'playing') return;

  let remaining = 0;
  for (const token of tokens) {
    if (token.collected) continue;
    remaining += 1;

    const bobY = token.y + Math.sin(platformTime * 3 + token.phase) * 5;
    const closestX = Math.max(player.x, Math.min(token.x, player.x + player.width));
    const closestY = Math.max(player.y, Math.min(bobY, player.y + player.height));
    const dx = token.x - closestX;
    const dy = bobY - closestY;

    if (dx * dx + dy * dy <= token.radius * token.radius) {
      token.collected = true;
      score += 10;
      player.boostEnergy = Math.min(100, player.boostEnergy + 25);
      sfx.token();
      spawnDust(token.x, bobY, 8, 120);
      remaining -= 1;
    }
  }

  // Respawn all tokens once the set is cleared
  if (remaining === 0) {
    for (const token of tokens) {
      token.collected = false;
    }
  }

  // Check level objective completion
  if (score >= levelGoal) {
    touchControls.classList.add('hidden');
    sfx.win();
    if (currentLevel >= MAX_LEVEL) {
      gameState = 'victory';
      victoryMessage.textContent = `You cleared all ${MAX_LEVEL} levels with ${score} points!`;
      victoryOverlay.classList.remove('hidden');
    } else {
      gameState = 'levelComplete';
      completeMessage.textContent = `Level ${currentLevel} cleared with ${score} points!`;
      levelCompleteOverlay.classList.remove('hidden');
    }
  }
}

function triggerGameOver(reason) {
  gameState = 'gameover';
  keys.left = false;
  keys.right = false;
  sfx.hit();
  touchControls.classList.add('hidden');
  gameoverMessage.textContent = `${reason} Final Score: ${score}`;
  gameoverOverlay.classList.remove('hidden');
}

function checkHazards() {
  if (gameState !== 'playing') return;
  const pad = 4;
  for (const h of hazards) {
    const hit =
      player.x + player.width - pad > h.x + pad &&
      player.x + pad < h.x + h.width - pad &&
      player.y + player.height - pad > h.y + pad &&
      player.y + pad < h.y + h.height;
    if (hit) {
      spawnDust(player.x + player.width / 2, player.y + player.height / 2, 10, 140);
      triggerGameOver('You hit a hazard!');
      break;
    }
  }
}

function updateHazards() {
  for (const h of hazards) {
    if (h.dx > 0) {
      h.x = h.baseX + Math.sin(platformTime * h.speed + h.phase) * h.dx;
    }
  }
}

function update(dt) {
  bgOffset = (bgOffset + 120 * dt) % 64;

  for (const cloud of clouds) {
    cloud.x -= cloud.speed * dt;
    if (cloud.x + cloud.r * 2 < 0) {
      cloud.x = GAME_WIDTH + cloud.r * 2;
    }
  }

  if (gameState === 'playing' && currentLevel >= 2) {
    levelTimer -= dt;
    if (levelTimer <= 0) {
      levelTimer = 0;
      triggerGameOver("Time's up!");
    }
  }

  updatePlatforms(dt);
  updateHazards();
  updatePlayer(dt);
  updateTokens();
  checkHazards();
}

function drawBackground() {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.6, '#1e293b');
  sky.addColorStop(1, '#334155');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, GAME_WIDTH, GROUND_Y);

  // Drifting clouds
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (const c of clouds) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.arc(c.x + c.r * 0.8, c.y + 4, c.r * 0.75, 0, Math.PI * 2);
    ctx.arc(c.x - c.r * 0.8, c.y + 6, c.r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(180, GROUND_Y - 90, 380, GROUND_Y);
  ctx.quadraticCurveTo(580, GROUND_Y - 110, 780, GROUND_Y);
  ctx.quadraticCurveTo(880, GROUND_Y - 60, GAME_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Ground
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, GROUND_Y, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);

  // Ground top border
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, GROUND_Y, GAME_WIDTH, 4);

  // Scrolling track stripes
  ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
  for (let x = -bgOffset; x < GAME_WIDTH; x += 64) {
    ctx.fillRect(x, GROUND_Y + 20, 32, 6);
  }
}

function drawPlayer() {
  const cx = player.x + player.width / 2;
  const bottomY = player.y + player.height;

  // Idle breathing bob when on ground
  const idleBob = player.onGround ? Math.sin(player.animTime * 6) * 2.5 : 0;
  const idleScaleY = player.onGround ? 1 + Math.sin(player.animTime * 6) * 0.03 : 1;
  const idleScaleX = player.onGround ? 1 - Math.sin(player.animTime * 6) * 0.02 : 1;

  const scaleX = player.squashX * idleScaleX;
  const scaleY = player.squashY * idleScaleY;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scaleX * player.facing, scaleY);

  // Turbo thruster flame when jumping
  if (!player.onGround) {
    const flameH = 12 + Math.sin(player.animTime * 40) * 5;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, flameH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, flameH * 0.6);
    ctx.closePath();
    ctx.fill();
  }

  // Body
  const w = player.width;
  const h = player.height;
  if (player.boostActive) {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.32)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 5, -h + idleBob - 5, w + 10, h + 10, 14);
    ctx.fill();
  }
  ctx.fillStyle = player.boostActive ? '#f472b6' : '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h + idleBob, w, h, 10);
  ctx.fill();

  // Visor
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 8, -h + 10 + idleBob, w - 12, 14, 5);
  ctx.fill();

  // Glowing eye (blinks briefly every ~3.5s when idle)
  const isBlinking = player.onGround && (player.animTime % 3.5) > 3.35;
  ctx.fillStyle = '#22d3ee';
  if (isBlinking) {
    ctx.fillRect(2, -h + 16 + idleBob, 10, 2);
  } else {
    ctx.beginPath();
    ctx.arc(8, -h + 17 + idleBob, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDust() {
  for (const p of dustParticles) {
    const alpha = Math.max(0, p.life / p.maxLife) * 0.6;
    ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlatforms() {
  for (const plat of platforms) {
    // Platform body
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, plat.width, plat.height, 6);
    ctx.fill();

    // Glowing top edge
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, plat.width, 4, [6, 6, 0, 0]);
    ctx.fill();
  }
}

function drawTokens() {
  for (const token of tokens) {
    if (token.collected) continue;
    const bobY = token.y + Math.sin(platformTime * 3 + token.phase) * 5;
    const pulse = 1 + Math.sin(platformTime * 5 + token.phase) * 0.12;

    // Outer glow
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.beginPath();
    ctx.arc(token.x, bobY, token.radius * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Token body
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(token.x, bobY, token.radius, 0, Math.PI * 2);
    ctx.fill();

    // Inner highlight
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(token.x - 3, bobY - 3, token.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHUD() {
  if (gameState !== 'playing') return;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`Score: ${score} / ${levelGoal}`, 20, 18);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Level ${currentLevel} — Objective: Reach ${levelGoal} pts`, 20, 46);

  ctx.textAlign = 'center';
  if (currentLevel >= 2) {
    const secs = Math.max(0, Math.ceil(levelTimer));
    ctx.fillStyle = secs <= 10 ? '#f87171' : '#f8fafc';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Time: ${secs}s`, GAME_WIDTH / 2, 18);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('Time: ∞', GAME_WIDTH / 2, 20);
  }

  // Boost meter (top-right)
  const barW = 160;
  const barH = 14;
  const barX = GAME_WIDTH - barW - 20;
  const barY = 22;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 7);
  ctx.fill();

  const fillW = (player.boostEnergy / 100) * barW;
  if (fillW > 0) {
    ctx.fillStyle = player.boostActive ? '#f472b6' : '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(barX, barY, fillW, barH, 7);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 7);
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  const label = player.boostActive ? 'BOOSTING!' : player.boostEnergy >= 30 ? 'BOOST [Shift]' : 'BOOST';
  ctx.fillText(label, GAME_WIDTH - 20, barY + barH + 6);
}

function drawHazards() {
  for (const h of hazards) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(h.x, h.y + h.height);
    ctx.lineTo(h.x + h.width / 2, h.y);
    ctx.lineTo(h.x + h.width, h.y + h.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.moveTo(h.x + h.width * 0.25, h.y + h.height);
    ctx.lineTo(h.x + h.width / 2, h.y + 6);
    ctx.lineTo(h.x + h.width * 0.75, h.y + h.height);
    ctx.closePath();
    ctx.fill();
  }
}

function draw() {
  drawBackground();
  drawPlatforms();
  drawHazards();
  drawTokens();
  drawDust();
  drawPlayer();
  drawHUD();
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame((timestamp) => {
  lastTime = timestamp;
  requestAnimationFrame(gameLoop);
});
