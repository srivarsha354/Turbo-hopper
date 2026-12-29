const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Logical game resolution (16:9)
const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;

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

let lastTime = 0;

function update(dt) {
  // Game state updates go here
}

function draw() {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Turbo Hopper', GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Canvas ready', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 24);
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
