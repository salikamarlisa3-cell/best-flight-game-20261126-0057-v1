// Aurora Pass — the instrument cluster: three lit dials drawn on one canvas —
// airspeed, artificial horizon and altimeter — with the heading read out
// under the horizon. Drawn fresh every frame from the flight state; the
// amber-on-dusk styling keeps them readable at thumbnail size.

const FACE = '#0d1424';
const RIM = '#ffc46e';
const TICK = '#ffe9bb';
const NEEDLE = '#ffd34d';
const RED = '#ff6b5e';
const GREEN = '#69d97c';
const SKY = '#3f7fbf';
const GROUND = '#8a5a30';

function drawDialFace(ctx, x, y, r, label) {
  const grad = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  grad.addColorStop(0, '#16203a');
  grad.addColorStop(1, FACE);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = RIM;
  ctx.stroke();
  ctx.fillStyle = RIM;
  ctx.font = `700 ${Math.round(r * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.7);
}

function polar(cx, cy, r, angle) {
  return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
}

function drawNeedle(ctx, x, y, r, angle, colour) {
  const [tx, ty] = polar(x, y, r * 0.82, angle);
  const [bx, by] = polar(x, y, r * 0.2, angle + Math.PI);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.lineWidth = 4;
  ctx.strokeStyle = colour;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawTicks(ctx, x, y, r, count, majorEvery, labelFn, startAngle, sweep) {
  ctx.fillStyle = TICK;
  ctx.strokeStyle = TICK;
  ctx.font = `700 ${Math.round(r * 0.17)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= count; i++) {
    const angle = startAngle + (i / count) * sweep;
    const major = i % majorEvery === 0;
    const [x0, y0] = polar(x, y, r * (major ? 0.78 : 0.85), angle);
    const [x1, y1] = polar(x, y, r * 0.94, angle);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.stroke();
    if (major && labelFn) {
      const [lx, ly] = polar(x, y, r * 0.6, angle);
      ctx.fillText(labelFn(i), lx, ly);
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function drawArc(ctx, x, y, r, startAngle, sweep, colour, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, startAngle, startAngle + sweep);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

export class Instruments {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  // state: { speedKmh, altitudeM, headingDeg, pitchRad, rollRad, vsi, throttle01, stall }
  update(state) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    this.drawAirspeed(ctx, 108, 110, 86, state);
    this.drawHorizon(ctx, 310, 110, 92, state);
    this.drawAltimeter(ctx, 512, 110, 86, state);
  }

  drawAirspeed(ctx, x, y, r, state) {
    drawDialFace(ctx, x, y, r, 'KM/H');
    const start = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    const max = 260;
    drawArc(ctx, x, y, r * 0.9, start + (60 / max) * sweep, ((180 - 60) / max) * sweep, GREEN, 5);
    drawArc(ctx, x, y, r * 0.9, start + (180 / max) * sweep, ((232 - 180) / max) * sweep, RIM, 5);
    drawArc(ctx, x, y, r * 0.9, start + (232 / max) * sweep, ((max - 232) / max) * sweep, RED, 5);
    drawTicks(ctx, x, y, r, 13, 2, (i) => String(i * 20), start, sweep);
    const angle = start + (Math.min(state.speedKmh, max) / max) * sweep;
    drawNeedle(ctx, x, y, r, angle, state.stall ? RED : NEEDLE);
    if (state.stall) {
      ctx.fillStyle = RED;
      ctx.font = `800 ${Math.round(r * 0.19)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('STALL', x, y - r * 0.34);
    }
  }

  drawHorizon(ctx, x, y, r, state) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-state.rollRad);
    const pitchPx = Math.max(-r, Math.min(r, state.pitchRad * r * 1.6));
    ctx.fillStyle = SKY;
    ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
    ctx.fillStyle = GROUND;
    ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 1.5, pitchPx - 1.5, r * 3, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    for (const deg of [-20, -10, 10, 20]) {
      const ly = pitchPx + (deg * Math.PI / 180) * r * 1.6;
      const half = deg % 20 === 0 ? r * 0.3 : r * 0.18;
      ctx.beginPath();
      ctx.moveTo(-half, ly);
      ctx.lineTo(half, ly);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = RIM;
    ctx.stroke();
    // Fixed aircraft symbol: the pilot's reference mark.
    ctx.strokeStyle = NEEDLE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.52, y);
    ctx.lineTo(x - r * 0.16, y);
    ctx.lineTo(x - r * 0.16, y + r * 0.12);
    ctx.moveTo(x + r * 0.52, y);
    ctx.lineTo(x + r * 0.16, y);
    ctx.lineTo(x + r * 0.16, y + r * 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = NEEDLE;
    ctx.fill();
    // Heading read-out under the ball.
    ctx.fillStyle = TICK;
    ctx.font = `700 ${Math.round(r * 0.24)}px Consolas, monospace`;
    ctx.textAlign = 'center';
    const hdg = String(Math.round(state.headingDeg) % 360).padStart(3, '0');
    ctx.fillText(`${hdg}°`, x, y + r * 0.86);
    ctx.fillStyle = RIM;
    ctx.font = `700 ${Math.round(r * 0.15)}px system-ui, sans-serif`;
    ctx.fillText('HEADING', x, y + r * 0.62);
  }

  drawAltimeter(ctx, x, y, r, state) {
    drawDialFace(ctx, x, y, r, 'ALT · M');
    const start = -Math.PI / 2;
    const sweep = Math.PI * 2;
    drawTicks(ctx, x, y, r, 10, 1, (i) => String(i % 10), start, sweep);
    const angle = start + ((state.altitudeM % 1000) / 1000) * sweep;
    drawNeedle(ctx, x, y, r, angle, NEEDLE);
    ctx.fillStyle = TICK;
    ctx.font = `700 ${Math.round(r * 0.19)}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.round(state.altitudeM))), x, y + r * 0.38);
    const vsi = state.vsi;
    ctx.fillStyle = vsi >= 0 ? GREEN : RED;
    ctx.font = `700 ${Math.round(r * 0.16)}px Consolas, monospace`;
    ctx.fillText(`${vsi >= 0 ? '▲' : '▼'} ${Math.abs(vsi).toFixed(1)}`, x, y - r * 0.42);
  }
}
