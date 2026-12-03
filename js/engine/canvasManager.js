export class CanvasManager {
  constructor(canvas, { onResize = null, maxDpr = 2.5 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onResize = onResize;
    this.maxDpr = maxDpr;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.rafId = null;
    this.lastTs = 0;
    this.startTs = 0;
    this.running = false;
    this.frameCb = null;
    this.onceCb = null;

    this._measure();
    const target = canvas.parentElement || canvas;
    this.observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => this._handleResize())
        : null;
    if (this.observer) {
      this.observer.observe(target);
    }
    window.addEventListener('resize', this._boundWindowResize);
  }

  _boundWindowResize = () => {
    this._handleResize();
  };

  _measure() {
    const target = this.canvas.parentElement || this.canvas;
    const rect = target.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width || this.canvas.clientWidth || 320));
    const h = Math.max(1, Math.floor(rect.height || this.canvas.clientHeight || 200));
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

    if (w !== this.width || h !== this.height || dpr !== this.dpr) {
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      return true;
    }
    return false;
  }

  _handleResize() {
    const changed = this._measure();
    if (changed && this.onResize) {
      this.onResize(this.width, this.height, this.dpr);
    }
    if (!this.running && this.onceCb) {
      this.renderOnce(this.onceCb);
    }
  }

  renderOnce(drawCallback) {
    this.onceCb = drawCallback;
    this._measure();
    const { ctx, width, height, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    drawCallback(ctx, { width, height, dt: 0, elapsed: 0 });
  }

  startLoop(frameCallback) {
    this.stopLoop();
    this.frameCb = frameCallback;
    this.running = true;
    this.lastTs = performance.now();
    this.startTs = this.lastTs;

    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      const elapsed = (now - this.startTs) / 1000;
      this.lastTs = now;

      this._measure();
      const { ctx, width, height, dpr } = this;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (this.frameCb) {
        this.frameCb(ctx, { width, height, dt, elapsed });
      }
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stopLoop();
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    window.removeEventListener('resize', this._boundWindowResize);
  }
}
