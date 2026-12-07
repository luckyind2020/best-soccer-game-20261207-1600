// Stadium Strikers — keyboard + mouse + on-screen buttons, one small state object.
// Keys are tracked as a live set; the match reads intents (move vector, pass, shoot...).

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickedAt: 0 };
    this.canvas = canvas;
    this.onPause = null;
    this.onRestart = null;
    this.onMute = null;
    this.onAnyKey = null;
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyP' && this.onPause) this.onPause();
      if (e.code === 'Escape' && this.onPause) this.onPause();
      if (e.code === 'KeyR' && this.onRestart) this.onRestart();
      if (e.code === 'KeyM' && this.onMute) this.onMute();
      if (this.onAnyKey) this.onAnyKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    this.canvas.addEventListener('pointermove', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * this.canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * this.canvas.height;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * this.canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * this.canvas.height;
      this.mouse.clicked = true;
      this.mouse.clickedAt = performance.now();
      if (this.onAnyKey) this.onAnyKey('PointerDown');
    });
  }

  /** Normalized WASD/arrows movement vector for the controlled player. */
  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  get shootHeld() { return this.keys.has('Space'); }
  get passPressed() { return this.keys.has('KeyX') || this.consumeClick(); }

  /** A mouse click is a one-shot pass intent; consume it so it fires once. */
  consumeClick() {
    if (!this.mouse.clicked) return false;
    this.mouse.clicked = false;
    return true;
  }

  get shootPressed() {
    // Space release is handled by the match (charge then release); this is the raw edge.
    return this.keys.has('Space');
  }
}
