const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const uiOverlay = document.getElementById('ui-overlay');
const startBtn = document.getElementById('start-btn');

// Logical game resolution (16:9)
const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;
const GROUND_Y = GAME_HEIGHT - 80;

let gameState = 'menu'; // 'menu' | 'playing'
let bgOffset = 0;

const clouds = [
  { x: 120, y: 90, r: 28, speed: 18 },
  { x: 380, y: 65, r: 36, speed: 12 },
  { x: 670, y: 110, r: 24, speed: 22 },
  { x: 860, y: 75, r: 32, speed: 15 },
];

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

function startGame() {
  if (gameState === 'playing') return;
  gameState = 'playing';
  uiOverlay.classList.add('hidden');
}

startBtn.addEventListener('click', startGame);
window.addEventListener('keydown', (e) => {
  if (gameState === 'menu' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    startGame();
  }
});

let lastTime = 0;

function update(dt) {
  bgOffset = (bgOffset + 120 * dt) % 64;

  for (const cloud of clouds) {
    cloud.x -= cloud.speed * dt;
    if (cloud.x + cloud.r * 2 < 0) {
      cloud.x = GAME_WIDTH + cloud.r * 2;
    }
  }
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

function draw() {
  drawBackground();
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
