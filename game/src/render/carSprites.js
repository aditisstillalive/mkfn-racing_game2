// Top-down car bodies, one silhouette per class: open-wheeler, prototype, GT, muscle, rally hatch, kei car.

function rr(ctx, x, y, w, h, r) {
  if (w < 0) { x += w; w = -w; }
  if (h < 0) { y += h; h = -h; }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function wheel(ctx, x, y, len, wid, steer = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer);
  ctx.fillStyle = '#121212';
  rr(ctx, -len / 2, -wid / 2, len, wid, 0.12);
  ctx.fill();
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(-len / 2 + 0.1, -0.04, len - 0.2, 0.08);
  ctx.restore();
}

function glass(ctx, pts, tint = '#1c2836') {
  ctx.fillStyle = tint;
  ctx.beginPath();
  pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.lineTo((pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2);
  ctx.closePath();
  ctx.fill();
}

function sheen(ctx, L, W) {
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.25)');
  return g;
}

const BODIES = {
  open(ctx, L, W, c, a, steer) {
    for (const sx of [1, -1]) {
      wheel(ctx, L * 0.3, sx * W * 0.4, 0.75, 0.42, steer);
      wheel(ctx, -L * 0.32, sx * W * 0.4, 0.85, 0.5);
    }
    ctx.fillStyle = a;
    ctx.fillRect(L * 0.42, -W * 0.48, 0.32, W * 0.96);
    ctx.fillRect(-L * 0.5, -W * 0.42, 0.45, W * 0.84);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0); ctx.lineTo(L * 0.18, -0.28); ctx.lineTo(-L * 0.05, -0.58); ctx.lineTo(-L * 0.3, -0.5);
    ctx.lineTo(-L * 0.45, -0.25); ctx.lineTo(-L * 0.45, 0.25); ctx.lineTo(-L * 0.3, 0.5); ctx.lineTo(-L * 0.05, 0.58); ctx.lineTo(L * 0.18, 0.28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = sheen(ctx, L, 1.2); ctx.fill();
    ctx.fillStyle = '#101010';
    rr(ctx, -L * 0.04, -0.24, 0.8, 0.48, 0.2); ctx.fill();
    ctx.fillStyle = a;
    ctx.beginPath(); ctx.arc(L * 0.02, 0, 0.2, 0, Math.PI * 2); ctx.fill();
  },
  proto(ctx, L, W, c, a, steer) {
    for (const sx of [1, -1]) { wheel(ctx, L * 0.3, sx * W * 0.42, 0.8, 0.4, steer); wheel(ctx, -L * 0.3, sx * W * 0.42, 0.85, 0.45); }
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, -W * 0.2); ctx.quadraticCurveTo(L * 0.42, -W * 0.5, L * 0.2, -W * 0.5);
    ctx.lineTo(-L * 0.42, -W * 0.48); ctx.lineTo(-L * 0.5, -W * 0.36); ctx.lineTo(-L * 0.5, W * 0.36); ctx.lineTo(-L * 0.42, W * 0.48);
    ctx.lineTo(L * 0.2, W * 0.5); ctx.quadraticCurveTo(L * 0.42, W * 0.5, L * 0.5, W * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = sheen(ctx, L, W); ctx.fill();
    glass(ctx, [[L * 0.2, -0.15], [L * 0.02, -0.5], [-L * 0.12, -0.42], [-L * 0.1, 0.05], [L * 0.05, 0.12]]);
    ctx.fillStyle = a;
    ctx.fillRect(-L * 0.42, -0.06, L * 0.36, 0.12);
    ctx.fillRect(-L * 0.52, -W * 0.46, 0.35, W * 0.92);
  },
  gt(ctx, L, W, c, a, steer) {
    for (const sx of [1, -1]) { wheel(ctx, L * 0.3, sx * W * 0.43, 0.7, 0.32, steer); wheel(ctx, -L * 0.3, sx * W * 0.43, 0.72, 0.34); }
    ctx.fillStyle = c;
    rr(ctx, -L / 2, -W / 2, L, W, 0.7); ctx.fill();
    ctx.fillStyle = sheen(ctx, L, W); ctx.fill();
    glass(ctx, [[L * 0.12, -W * 0.38], [L * 0.12, W * 0.38], [-L * 0.02, W * 0.34], [-L * 0.02, -W * 0.34]]);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    rr(ctx, -L * 0.02, -W * 0.34, -L * 0.18, W * 0.68, 0.2); ctx.fill();
    glass(ctx, [[-L * 0.2, -W * 0.3], [-L * 0.2, W * 0.3], [-L * 0.3, W * 0.26], [-L * 0.3, -W * 0.26]]);
    ctx.fillStyle = a;
    ctx.fillRect(L * 0.18, -0.12, L * 0.3, 0.24);
    ctx.fillRect(-L * 0.49, -W * 0.44, 0.22, W * 0.88);
  },
  muscle(ctx, L, W, c, a, steer) {
    for (const sx of [1, -1]) { wheel(ctx, L * 0.32, sx * W * 0.44, 0.72, 0.34, steer); wheel(ctx, -L * 0.3, sx * W * 0.44, 0.78, 0.42); }
    ctx.fillStyle = c;
    rr(ctx, -L / 2, -W / 2, L, W, 0.25); ctx.fill();
    ctx.fillStyle = sheen(ctx, L, W); ctx.fill();
    ctx.fillStyle = a;
    ctx.fillRect(-L / 2, -0.38, L, 0.22);
    ctx.fillRect(-L / 2, 0.16, L, 0.22);
    ctx.fillStyle = '#222';
    rr(ctx, L * 0.2, -0.3, 0.6, 0.6, 0.1); ctx.fill();
    glass(ctx, [[L * 0.06, -W * 0.4], [L * 0.06, W * 0.4], [-L * 0.06, W * 0.38], [-L * 0.06, -W * 0.38]]);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-L * 0.06, -W * 0.38, -L * 0.16, W * 0.76);
    glass(ctx, [[-L * 0.22, -W * 0.34], [-L * 0.22, W * 0.34], [-L * 0.28, W * 0.32], [-L * 0.28, -W * 0.32]]);
  },
  rally(ctx, L, W, c, a, steer) {
    for (const sx of [1, -1]) { wheel(ctx, L * 0.3, sx * W * 0.43, 0.66, 0.34, steer); wheel(ctx, -L * 0.3, sx * W * 0.43, 0.66, 0.34); }
    ctx.fillStyle = c;
    rr(ctx, -L / 2, -W / 2, L, W, 0.35); ctx.fill();
    ctx.fillStyle = sheen(ctx, L, W); ctx.fill();
    glass(ctx, [[L * 0.22, -W * 0.4], [L * 0.22, W * 0.4], [L * 0.08, W * 0.36], [L * 0.08, -W * 0.36]]);
    ctx.fillStyle = a;
    rr(ctx, L * 0.08, -W * 0.36, -L * 0.42, W * 0.72, 0.15); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-L * 0.12, 0, 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.fillRect(L * 0.0, -0.18, 0.4, 0.36);
    ctx.fillStyle = '#fff6b0';
    for (const y of [-0.5, -0.17, 0.17, 0.5]) { ctx.beginPath(); ctx.arc(L * 0.46, y, 0.13, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#111';
    ctx.fillRect(-L * 0.5, -W * 0.5, 0.15, 0.35); ctx.fillRect(-L * 0.5, W * 0.5 - 0.35, 0.15, 0.35);
  },
  kei(ctx, L, W, c, a, steer) {
    for (const sx of [1, -1]) { wheel(ctx, L * 0.32, sx * W * 0.42, 0.5, 0.26, steer); wheel(ctx, -L * 0.32, sx * W * 0.42, 0.5, 0.26); }
    ctx.fillStyle = c;
    rr(ctx, -L / 2, -W / 2, L, W, 0.18); ctx.fill();
    ctx.fillStyle = sheen(ctx, L, W); ctx.fill();
    glass(ctx, [[L * 0.36, -W * 0.42], [L * 0.36, W * 0.42], [L * 0.24, W * 0.4], [L * 0.24, -W * 0.4]]);
    ctx.fillStyle = a;
    rr(ctx, L * 0.24, -W * 0.42, -L * 0.62, W * 0.84, 0.1); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-L * 0.3, -W * 0.3, L * 0.45, 0.12);
    ctx.fillRect(-L * 0.3, W * 0.3 - 0.12, L * 0.45, 0.12);
  },
};

export function drawCar(ctx, car, livery, opts = {}) {
  const L = car.spec.length, W = car.spec.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  if (opts.ghost) ctx.globalAlpha = opts.ghost;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  rr(ctx, -L / 2 + 0.35, -W / 2 + 0.45, L, W, 0.5);
  ctx.fill();
  (BODIES[car.spec.body] || BODIES.gt)(ctx, L, W, livery.color, livery.accent, car.steer * 2.2);
  if (car.brake > 0.15 || opts.night) {
    const glow = car.brake > 0.15 ? 0.9 : 0.4;
    ctx.fillStyle = `rgba(255,40,40,${glow})`;
    ctx.fillRect(-L / 2 - 0.05, -W * 0.38, 0.18, 0.32);
    ctx.fillRect(-L / 2 - 0.05, W * 0.38 - 0.32, 0.18, 0.32);
    if (car.brake > 0.15) {
      ctx.fillStyle = 'rgba(255,30,30,0.22)';
      ctx.beginPath(); ctx.ellipse(-L / 2 - 0.6, 0, 1.1, W * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (car.shiftFlash > 0.05) {
    ctx.fillStyle = `rgba(255,190,60,${car.shiftFlash * 4})`;
    ctx.beginPath(); ctx.moveTo(-L / 2, -0.15); ctx.lineTo(-L / 2 - 1.1, 0); ctx.lineTo(-L / 2, 0.15); ctx.fill();
  }
  ctx.restore();
}

export function drawCarIcon(ctx, spec, livery, x, y, metresToPx, heading = -Math.PI / 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(metresToPx, metresToPx);
  drawCar(ctx, { spec, x: 0, y: 0, heading, steer: 0, brake: 0, shiftFlash: 0 }, livery);
  ctx.restore();
}
