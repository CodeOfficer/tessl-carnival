import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** How close to the centre of a bottle neck a ring must land to score. */
export const NECK_RADIUS = 14;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How far, in pixels, the thrower's hand sways either side of the aim. */
export const SWAY = 40;
const SWAY_SPEED = 2.5;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 40 } as const;
/** Back row first: bottles further back score more. */
const ROWS = [
  { y: 130, points: 30 },
  { y: 210, points: 20 },
  { y: 290, points: 10 },
];
const BOTTLES_PER_ROW = 5;

export interface Bottle {
  x: number;
  y: number;
  points: number;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** 0 when thrown, 1 when it lands. */
  progress: number;
}

export interface LandedRing {
  x: number;
  y: number;
  ringer: boolean;
}

export interface RingTossState {
  bottles: Bottle[];
  ring: Ring | null;
  landed: LandedRing[];
  ringsLeft: number;
  score: number;
  time: number;
  phase: 'playing' | 'over';
}

export function createState(rings = RINGS_PER_ROUND): RingTossState {
  const spacing = 110;
  const left = WIDTH / 2 - (spacing * (BOTTLES_PER_ROW - 1)) / 2;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: left + spacing * i,
      y: row.y,
      points: row.points,
    })),
  );
  return { bottles, ring: null, landed: [], ringsLeft: rings, score: 0, time: 0, phase: 'playing' };
}

/** The thrower's hand sways side to side, so the ring lands off the aim by this much. */
export function swayOffset(time: number): number {
  return SWAY * Math.sin(time * SWAY_SPEED);
}

/** The bottle whose neck a ring landing at (x, y) goes over, if any. */
export function ringerAt(bottles: readonly Bottle[], x: number, y: number): Bottle | undefined {
  return bottles.find((b) => Math.hypot(x - b.x, y - b.y) <= NECK_RADIUS);
}

/** Throws one ring towards the aim, shifted by the sway. Returns false if nothing was thrown. */
export function throwRing(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.ringsLeft === 0 || state.ring) return false;
  state.ring = {
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: aimX + swayOffset(state.time),
    toY: aimY,
    progress: 0,
  };
  state.ringsLeft -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const ring = state.ring;
  if (ring) {
    ring.progress = Math.min(ring.progress + dt / FLIGHT_TIME, 1);
    if (ring.progress === 1) {
      const bottle = ringerAt(state.bottles, ring.toX, ring.toY);
      if (bottle) state.score += bottle.points;
      // A ringer sits on the neck; a miss lies where it landed.
      state.landed.push(
        bottle
          ? { x: bottle.x, y: bottle.y, ringer: true }
          : { x: ring.toX, y: ring.toY, ringer: false },
      );
      state.ring = null;
    }
  }

  if (state.ringsLeft === 0 && !state.ring) state.phase = 'over';
}

/** Where a ring in flight is drawn: along the line from the thrower, lifted into an arc. */
function ringPosition(ring: Ring) {
  const t = ring.progress;
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * t,
    y: ring.fromY + (ring.toY - ring.fromY) * t - Math.sin(t * Math.PI) * 120,
  };
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(60, row.y + 30, WIDTH - 120, 8);
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('small');
    ctx.textAlign = 'left';
    ctx.fillText(`${row.points}`, 24, row.y + 36);
  }

  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 14, bottle.y + 4, 28, 26);
    ctx.fillRect(bottle.x - 5, bottle.y - 10, 10, 14);
    ctx.fillStyle = colors.surface;
    ctx.fillRect(bottle.x - 6, bottle.y - 14, 12, 5);
  }

  ctx.lineWidth = 4;
  for (const ring of state.landed) {
    ctx.strokeStyle = ring.ringer ? colors.accent : colors.muted;
    drawRing(ctx, ring.x, ring.y, ring.ringer ? 12 : 10);
  }

  if (state.ring) {
    const { x, y } = ringPosition(state.ring);
    ctx.strokeStyle = colors.accent;
    drawRing(ctx, x, y, 18 - state.ring.progress * 6);
  }

  // Where the next ring will land, swaying with the thrower's hand.
  if (state.phase === 'playing' && !state.ring && state.ringsLeft > 0) {
    const x = aim.x + swayOffset(state.time);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, aim.y, NECK_RADIUS, 0, Math.PI * 2);
    ctx.moveTo(x - NECK_RADIUS - 6, aim.y);
    ctx.lineTo(x + NECK_RADIUS + 6, aim.y);
    ctx.moveTo(x, aim.y - NECK_RADIUS - 6);
    ctx.lineTo(x, aim.y + NECK_RADIUS + 6);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
