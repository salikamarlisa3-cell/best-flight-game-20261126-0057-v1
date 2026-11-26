// Aurora Pass — the heads-up display: DOM readouts over the 3D view. Digital
// altitude / speed / heading on the left, score / clock / rings on the
// right, the objective arrow up top, a fuel gauge beside the instrument
// canvas, and the banner that calls out rings, warnings and the win.

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.alt = document.getElementById('hud-alt');
    this.spd = document.getElementById('hud-spd');
    this.hdg = document.getElementById('hud-hdg');
    this.points = document.getElementById('hud-points');
    this.time = document.getElementById('hud-time');
    this.rings = document.getElementById('hud-rings');
    this.objectiveLabel = document.getElementById('objective-label');
    this.objectiveDist = document.getElementById('objective-dist');
    this.objectiveArrow = document.getElementById('objective-arrow');
    this.banner = document.getElementById('banner');
    this.fuelFill = document.getElementById('fuel-fill');
    this.menu = document.getElementById('menu');
    this.endpanel = document.getElementById('endpanel');
    this.endTitle = document.getElementById('end-title');
    this.endDetail = document.getElementById('end-detail');
    this.endScore = document.getElementById('end-score');
    this.bannerLeft = 0;
  }

  showHud() { this.root.classList.remove('hidden'); }
  hideHud() { this.root.classList.add('hidden'); }
  showMenu() { this.menu.classList.remove('hidden'); }
  hideMenu() { this.menu.classList.add('hidden'); }

  showEnd(title, detail, scoreLine) {
    this.endTitle.textContent = title;
    this.endDetail.textContent = detail;
    this.endScore.textContent = scoreLine;
    this.endpanel.classList.remove('hidden');
  }
  hideEnd() { this.endpanel.classList.add('hidden'); }

  flashBanner(text, seconds = 2.4) {
    this.banner.textContent = text;
    this.banner.classList.remove('hidden');
    this.bannerLeft = seconds;
  }

  tick(dt) {
    if (this.bannerLeft > 0) {
      this.bannerLeft -= dt;
      if (this.bannerLeft <= 0) this.banner.classList.add('hidden');
    }
  }

  // frame: { altitudeM, speedKmh, headingDeg, score, timeLeft, ringsDone,
  //          ringsTotal, fuel01, objective: { label, distM, relBearingDeg } }
  update(frame) {
    this.alt.textContent = `${Math.max(0, Math.round(frame.altitudeM))} m`;
    this.spd.textContent = `${Math.round(frame.speedKmh)} km/h`;
    this.hdg.textContent = `${String(Math.round(frame.headingDeg) % 360).padStart(3, '0')}°`;
    this.points.textContent = String(frame.score);
    this.time.textContent = formatClock(frame.timeLeft);
    this.time.style.color = frame.timeLeft < 30 ? '#ff8a7a' : '';
    this.rings.textContent = `${frame.ringsDone} / ${frame.ringsTotal}`;
    this.fuelFill.style.width = `${Math.max(0, Math.min(1, frame.fuel01)) * 100}%`;
    this.fuelFill.classList.toggle('low', frame.fuel01 < 0.25);
    if (frame.objective) {
      this.objectiveLabel.textContent = frame.objective.label;
      this.objectiveDist.textContent = `${Math.round(frame.objective.distM)} m`;
      // The arrow glyph points right; rotate it so 0° of relative bearing
      // (target dead ahead) points up.
      this.objectiveArrow.style.transform = `rotate(${frame.objective.relBearingDeg - 90}deg)`;
    }
  }
}
