import { Application, Container, Graphics, Text } from 'pixi.js';
import type { BallEvent } from '@cricanytime/shared';

/**
 * Cartoon top-down ground. World units are metres; the batter's crease is near the bottom of the
 * pitch and the bowler runs in from the top. Off side for a right-hander is to the right (+x).
 */
const BOUNDARY = 68;
const INNER_RING = 27;
const PITCH_HALF = 10.06;
const OUTLINE = 0x1b2a1b;

const COLORS = {
  stands: 0x2c3e66,
  boards: 0xffcf33,
  grassA: 0x5ccf5a,
  grassB: 0x4fbf4d,
  pitch: 0xe8d29a,
  crease: 0xffffff,
  batting: 0x2f7dff,
  fielding: 0xff5a5f,
  ball: 0xffffff,
  trail: 0xfff3a6,
};

/** T20 death-overs field for a right-hander: [angleDeg, metres from striker]. */
const T20_FIELD: [number, number][] = [
  [175, 12], // keeper
  [-15, 66], // long-on
  [15, 66], // long-off
  [-65, 64], // deep midwicket
  [-115, 62], // deep backward square
  [70, 25], // cover
  [95, 24], // point
  [150, 60], // third man
  [-150, 58], // fine leg
];

export class Stage {
  app = new Application();
  world = new Container();
  fx = new Container();
  private ball = new Graphics();
  private shadow = new Graphics();
  private striker = { x: 0, y: PITCH_HALF - 1.2 };

  async init(host: HTMLElement) {
    await this.app.init({ background: COLORS.stands, antialias: true, resizeTo: host, resolution: devicePixelRatio, autoDensity: true });
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.drawGround();
    this.drawPlayers();
    this.shadow.ellipse(0, 0, 0.9, 0.5).fill({ color: 0x000000, alpha: 0.25 });
    this.ball.circle(0, 0, 0.7).fill(COLORS.ball).stroke({ width: 0.25, color: OUTLINE });
    this.ball.visible = this.shadow.visible = false;
    this.world.addChild(this.fx, this.shadow, this.ball);
    this.layout();
    this.app.renderer.on('resize', () => this.layout());
  }

  private layout() {
    const { width, height } = this.app.screen;
    const scale = Math.min(width, height) / ((BOUNDARY + 10) * 2);
    this.world.scale.set(scale);
    this.world.position.set(width / 2, height / 2);
  }

  private drawGround() {
    const g = new Graphics();
    // Advertising boards ring.
    g.circle(0, 0, BOUNDARY + 5).fill(COLORS.boards).stroke({ width: 0.8, color: OUTLINE });
    // Mowed stripes: alternating bands clipped by drawing the outfield in two passes.
    g.circle(0, 0, BOUNDARY + 2).fill(COLORS.grassA).stroke({ width: 0.8, color: OUTLINE });
    const stripes = new Graphics();
    for (let x = -BOUNDARY; x < BOUNDARY; x += 12) stripes.rect(x, -BOUNDARY - 2, 6, (BOUNDARY + 2) * 2).fill(COLORS.grassB);
    const mask = new Graphics().circle(0, 0, BOUNDARY + 2).fill(0xffffff);
    stripes.mask = mask;
    // Boundary rope.
    const rope = new Graphics().circle(0, 0, BOUNDARY).stroke({ width: 0.7, color: 0xffffff });
    // 30-yard circle as cartoon dots.
    const ring = new Graphics();
    for (let a = 0; a < 360; a += 6) {
      const r = (a * Math.PI) / 180;
      ring.circle(Math.sin(r) * INNER_RING, Math.cos(r) * INNER_RING, 0.45).fill({ color: 0xffffff, alpha: 0.9 });
    }
    // Pitch, creases, stumps.
    const pitch = new Graphics()
      .roundRect(-1.6, -PITCH_HALF - 1.5, 3.2, PITCH_HALF * 2 + 3, 0.6)
      .fill(COLORS.pitch)
      .stroke({ width: 0.3, color: OUTLINE });
    for (const y of [-PITCH_HALF + 1.22, PITCH_HALF - 1.22]) pitch.rect(-1.6, y - 0.05, 3.2, 0.1).fill(COLORS.crease);
    for (const y of [-PITCH_HALF, PITCH_HALF]) pitch.rect(-0.12, y - 0.12, 0.24, 0.24).fill(0x8a5a2b);
    this.world.addChild(g, stripes, mask, rope, ring, pitch);
  }

  private player(x: number, y: number, color: number) {
    const p = new Container();
    p.addChild(new Graphics().ellipse(0.4, 0.6, 1.6, 1).fill({ color: 0x000000, alpha: 0.2 }));
    p.addChild(new Graphics().circle(0, 0, 1.4).fill(color).stroke({ width: 0.35, color: OUTLINE })); // body
    p.addChild(new Graphics().circle(0, -0.9, 1.05).fill(0xffd9b3).stroke({ width: 0.3, color: OUTLINE })); // big cartoon head
    p.position.set(x, y);
    this.world.addChild(p);
    return p;
  }

  private drawPlayers() {
    this.player(0.9, PITCH_HALF - 0.6, COLORS.batting); // striker
    this.player(-1.4, -PITCH_HALF + 0.6, COLORS.batting); // non-striker
    this.player(0.8, -PITCH_HALF - 3, COLORS.fielding); // bowler
    for (const [angle, dist] of T20_FIELD) {
      const p = this.point(angle, dist);
      this.player(p.x, p.y, COLORS.fielding);
    }
  }

  /** World point at `angle` degrees and `dist` metres from the striker. */
  point(angleDeg: number, dist: number) {
    const r = (angleDeg * Math.PI) / 180;
    const x = this.striker.x + Math.sin(r) * dist;
    const y = this.striker.y - Math.cos(r) * dist;
    // Keep inside the boundary.
    const d = Math.hypot(x, y);
    return d > BOUNDARY ? { x: (x / d) * BOUNDARY, y: (y / d) * BOUNDARY } : { x, y };
  }

  /** Play one ball: delivery, then the shot travelling to where the data says it went. */
  async play(ev: BallEvent) {
    const from = { x: 0.8, y: -PITCH_HALF + 1 };
    await this.tween(900, (t) => this.placeBall(from.x + (this.striker.x - from.x) * t, from.y + (this.striker.y - from.y) * t, Math.sin(t * Math.PI) * 1.2));

    const angle = ev.direction.angleDeg;
    if (angle === null || (ev.runs === 0 && !ev.wicket && ev.direction.confidence === 'low')) {
      this.hideBall();
      if (ev.wicket) this.pop('OUT!', 0xff3b3b);
      return;
    }
    const big = ev.isFour || ev.isSix;
    if (big) await this.impact(ev.isSix ? 1.6 : 1);
    const reach = (big ? 1.1 : ev.direction.distance ?? 0.4) * BOUNDARY;
    const to = this.point(angle, reach);
    const airborne = ev.direction.airborne || ev.isSix;
    const trail = new Graphics();
    this.fx.addChild(trail);
    const start = { ...this.striker };
    await this.tween(ev.isSix ? 1600 : 1200, (t) => {
      const e = 1 - Math.pow(1 - t, 2);
      const x = start.x + (to.x - start.x) * e;
      const y = start.y + (to.y - start.y) * e;
      this.placeBall(x, y, airborne ? Math.sin(t * Math.PI) * (ev.isSix ? 14 : 7) : 0);
      trail.clear().moveTo(start.x, start.y).lineTo(x, y).stroke({ width: 0.6, color: COLORS.trail, alpha: 0.8 });
    });
    if (ev.isSix) this.pop('SIX!', 0xffcf33);
    else if (ev.isFour) this.pop('FOUR!', 0x2f7dff);
    else if (ev.wicket) {
      this.flash(0xff3b3b);
      this.shake(0.8, 300);
      this.pop('OUT!', 0xff3b3b);
    } else if (ev.runs > 0) this.pop(String(ev.runs), 0xffffff, 0.6);
    setTimeout(() => trail.destroy(), 2500);
    this.hideBall();
  }

  /** Fighting-game hit: freeze frame, white flash, camera shake and a spark burst at the bat. */
  private async impact(power: number) {
    this.flash(0xffffff);
    this.sparks(this.striker.x, this.striker.y, power);
    await new Promise((r) => setTimeout(r, 120)); // hit-stop
    this.shake(power, 350);
  }

  private flash(color: number) {
    const { width, height } = this.app.screen;
    const f = new Graphics().rect(0, 0, width, height).fill(color);
    f.alpha = 0.55;
    this.app.stage.addChild(f);
    void this.tween(220, (t) => (f.alpha = 0.55 * (1 - t))).then(() => f.destroy());
  }

  private shake(power: number, ms: number) {
    const base = { x: this.world.position.x, y: this.world.position.y };
    const amp = 6 * power;
    void this.tween(ms, (t) => {
      const k = amp * (1 - t);
      this.world.position.set(base.x + (Math.random() - 0.5) * k, base.y + (Math.random() - 0.5) * k);
    }).then(() => this.world.position.set(base.x, base.y));
  }

  private sparks(x: number, y: number, power: number) {
    const g = new Graphics();
    this.world.addChild(g);
    const rays = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2 + Math.random() * 0.2);
    void this.tween(380, (t) => {
      g.clear();
      for (const a of rays) {
        const r1 = 1.5 + t * 9 * power;
        const r2 = r1 + 3 * (1 - t);
        g.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1).lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
      }
      g.stroke({ width: 0.6, color: 0xfff3a6, alpha: 1 - t });
    }).then(() => g.destroy());
  }

  private placeBall(x: number, y: number, h: number) {
    this.ball.visible = this.shadow.visible = true;
    this.shadow.position.set(x + h * 0.35, y + h * 0.35);
    this.ball.position.set(x, y - h * 0.15);
    this.ball.scale.set(1 + h / 14);
  }

  private hideBall() {
    this.ball.visible = this.shadow.visible = false;
  }

  /** Comic-book lettering that bounces in and fades. */
  private pop(word: string, color: number, size = 1) {
    const t = new Text({
      text: word,
      style: { fontFamily: 'Impact, Arial Black, sans-serif', fontSize: 120, fill: color, stroke: { color: OUTLINE, width: 14 }, fontWeight: '900' },
    });
    t.anchor.set(0.5);
    t.position.set(0, -20);
    t.rotation = -0.08;
    this.world.addChild(t);
    void this.tween(1400, (k) => {
      const s = (k < 0.25 ? (k / 0.25) * 1.2 : 1.2 - Math.min(0.2, (k - 0.25) * 0.8)) * 0.12 * size;
      t.scale.set(s);
      t.alpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    }).then(() => t.destroy());
  }

  private tween(ms: number, step: (t: number) => void) {
    return new Promise<void>((resolve) => {
      const t0 = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - t0) / ms);
        step(t);
        if (t >= 1) {
          this.app.ticker.remove(tick);
          resolve();
        }
      };
      this.app.ticker.add(tick);
    });
  }
}
