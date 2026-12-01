// Keyboard and mouse state for Emberhollow. The game reads this one object;
// nothing else in the game touches DOM events directly.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    // Edge-triggered presses, consumed once per frame by the game loop.
    this.pressedKeys = new Set();
    this.clicked = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressedKeys.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = event.clientX - rect.left;
      this.mouseY = event.clientY - rect.top;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) {
        this.mouseDown = true;
        this.clicked = true;
      }
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
  }

  // Was the key held down this frame?
  held(key) {
    return this.keys.has(key.toLowerCase());
  }

  // Was the key pressed since the last frame? Consumes the press.
  pressed(key) {
    const k = key.toLowerCase();
    if (this.pressedKeys.has(k)) {
      this.pressedKeys.delete(k);
      return true;
    }
    return false;
  }

  // Was the mouse clicked since the last frame? Consumes the click.
  consumeClick() {
    const was = this.clicked;
    this.clicked = false;
    return was;
  }

  // Clear the edge-triggered state at the end of a frame.
  endFrame() {
    this.pressedKeys.clear();
    this.clicked = false;
  }

  // Movement vector from WASD / arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held('a') || this.held('arrowleft')) x -= 1;
    if (this.held('d') || this.held('arrowright')) x += 1;
    if (this.held('w') || this.held('arrowup')) y -= 1;
    if (this.held('s') || this.held('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }
}
