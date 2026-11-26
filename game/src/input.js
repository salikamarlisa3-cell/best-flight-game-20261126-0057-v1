// Aurora Pass — pilot input: the keyboard flight controls plus a mouse-drag
// virtual stick for fine corrections. Everything is polled once a frame by
// the game loop; one-shot actions (start, restart, mute) go through onAction.

export class Input {
  constructor() {
    this.keys = new Set();
    this.drag = { active: false, startX: 0, startY: 0, dx: 0, dy: 0 };
    this.onAction = null;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.keys.add(event.code);
        if (this.onAction) this.onAction(event.code);
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.drag.active = false;
    });

    window.addEventListener('pointerdown', (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('button')) return;
      this.drag.active = true;
      this.drag.startX = event.clientX;
      this.drag.startY = event.clientY;
      this.drag.dx = 0;
      this.drag.dy = 0;
    });
    window.addEventListener('pointermove', (event) => {
      if (!this.drag.active) return;
      this.drag.dx = Math.max(-1, Math.min(1, (event.clientX - this.drag.startX) / 110));
      this.drag.dy = Math.max(-1, Math.min(1, (event.clientY - this.drag.startY) / 110));
    });
    const endDrag = () => {
      this.drag.active = false;
      this.drag.dx = 0;
      this.drag.dy = 0;
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  held(code) {
    return this.keys.has(code);
  }

  // +1 climbs, -1 dives. Arrow keys are the stick; a mouse drag nudges it.
  pitchInput() {
    let value = 0;
    if (this.held('ArrowUp')) value += 1;
    if (this.held('ArrowDown')) value -= 1;
    if (this.drag.active) value += -this.drag.dy;
    return Math.max(-1, Math.min(1, value));
  }

  // +1 banks right, -1 banks left.
  rollInput() {
    let value = 0;
    if (this.held('ArrowRight') || this.held('KeyD')) value += 1;
    if (this.held('ArrowLeft') || this.held('KeyA')) value -= 1;
    if (this.drag.active) value += this.drag.dx;
    return Math.max(-1, Math.min(1, value));
  }

  // +1 yaws right, -1 yaws left.
  rudderInput() {
    let value = 0;
    if (this.held('KeyE')) value += 1;
    if (this.held('KeyQ')) value -= 1;
    return value;
  }

  throttleUpHeld() { return this.held('KeyW'); }
  throttleDownHeld() { return this.held('KeyS'); }
  brakeHeld() { return this.held('KeyB') || this.held('Space'); }
}
