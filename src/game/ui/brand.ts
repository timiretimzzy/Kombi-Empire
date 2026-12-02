const BRAND_WIDTH = 620;
const BRAND_HEIGHT = 130;

export function drawBrandCanvas(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(1, bounds.width || BRAND_WIDTH);
  const height = Math.max(1, bounds.height || BRAND_HEIGHT);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(
    (canvas.width / BRAND_WIDTH),
    0,
    0,
    (canvas.height / BRAND_HEIGHT),
    0,
    0
  );
  context.clearRect(0, 0, BRAND_WIDTH, BRAND_HEIGHT);

  context.fillStyle = '#252b30';
  context.beginPath();
  context.roundRect(2, 8, 116, 112, 14);
  context.fill();
  context.strokeStyle = '#e9a13b';
  context.lineWidth = 3;
  context.stroke();

  context.fillStyle = '#f1e8d7';
  context.beginPath();
  context.moveTo(16, 72);
  context.lineTo(22, 43);
  context.quadraticCurveTo(25, 34, 37, 32);
  context.lineTo(87, 32);
  context.quadraticCurveTo(96, 33, 100, 43);
  context.lineTo(107, 62);
  context.lineTo(107, 76);
  context.lineTo(16, 76);
  context.closePath();
  context.fill();
  context.fillStyle = '#579b4b';
  context.fillRect(18, 61, 88, 6);
  context.fillStyle = '#313940';
  context.fillRect(29, 39, 19, 17);
  context.fillRect(52, 39, 19, 17);
  context.fillRect(75, 39, 17, 17);
  context.fillStyle = '#e9a13b';
  context.fillRect(17, 70, 8, 6);
  context.fillRect(98, 70, 8, 6);
  context.fillStyle = '#a95637';
  for (const x of [37, 87]) {
    context.beginPath();
    context.arc(x, 81, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f1e8d7';
    context.beginPath();
    context.arc(x, 81, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#a95637';
  }
  context.fillStyle = '#f1e8d7';
  context.fillRect(13, 101, 94, 3);

  context.textBaseline = 'alphabetic';
  context.font = '44px Bungee, sans-serif';
  context.fillStyle = '#f1e8d7';
  context.fillText('KOMBI', 137, 58);
  context.fillStyle = '#e9a13b';
  context.fillText('EMPIRE', 137, 103);
  context.fillStyle = '#d6cab4';
  context.font = '600 14px Inter, sans-serif';
  context.letterSpacing = '3px';
  context.fillText('HARARE  •  ZIMBABWE', 140, 124);
  canvas.dataset.brandReady = 'true';
  installCanvasFavicon(canvas);
}

function installCanvasFavicon(source: HTMLCanvasElement): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link || link.dataset.canvasBrand === 'true') return;
  const icon = document.createElement('canvas');
  icon.width = 64;
  icon.height = 64;
  const context = icon.getContext('2d');
  if (!context) return;
  context.fillStyle = '#252b30';
  context.beginPath();
  context.roundRect(2, 2, 60, 60, 10);
  context.fill();
  context.strokeStyle = '#e9a13b';
  context.lineWidth = 3;
  context.stroke();
  context.drawImage(source, 1, 21, 116, 112, 7, 12, 50, 42);
  link.href = icon.toDataURL('image/png');
  link.dataset.canvasBrand = 'true';
}

export function drawBrandCanvases(root: ParentNode = document): void {
  root.querySelectorAll<HTMLCanvasElement>('[data-ke-brand]').forEach(drawBrandCanvas);
}

if (typeof document !== 'undefined') {
  const initialize = () => drawBrandCanvases();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
  void document.fonts?.ready.then(initialize);
}
