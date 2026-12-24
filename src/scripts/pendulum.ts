/**
 * 紐に吊った板の物理。紐はたるむことも張ることもあり、板は紐とは別の角度で振れる（二重振り子）。
 * 板は「同じ重さの2点を棒でつないだもの」として解く。2点の間隔を 高さ/√3 にすると、
 * 重心も回りにくさ（慣性モーメント）も、均一な板と同じになる。
 * 単位は px と秒。y は下向き。
 */
import { COUNT } from './glass';

/** 板の上端 = A + (A - B) × ALPHA */
const ALPHA = (Math.sqrt(3) - 1) / 2;
const SUB = 1 / 480;

export interface Hung {
  ax: number; cord: number; hw: number; hh: number;
  // 2点の位置と速さ
  x1: number; y1: number; x2: number; y2: number;
  u1: number; v1: number; u2: number; v2: number;
  yaw: number; yawV: number;
  /** 画面の上から落ちてくる途中（まだ紐が張っていない） */
  fall: boolean;
}
export interface Hand {
  x: number; y: number; vx: number; vy: number;
  /** つまんでいる板。-1 なら、なし */
  grab: number;
  /** つまんだ場所（板の中心から下へ何 px か） */
  at: number;
  /** 触れている板と、その残り時間 */
  touch: Map<number, number>;
}

export function createPendulums() {
  const list: Hung[] = Array.from({ length: COUNT }, () => ({ ax: 0, cord: 0, hw: 1, hh: 1, x1: 0, y1: 0, x2: 0, y2: 1, u1: 0, v1: 0, u2: 0, v2: 0, yaw: 0, yawV: 0, fall: false }));
  const hand: Hand = { x: 0, y: 0, vx: 0, vy: 0, grab: -1, at: 0, touch: new Map() };
  let H = 800, clock = 0, rest = 0;

  const pose = (p: Hung) => {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1;
    return { x: (p.x1 + p.x2) / 2, y: (p.y1 + p.y2) / 2, a: Math.atan2(dx, dy) };
  };

  /** spec は [横位置, 紐の長さ, 幅, 高さ]（画面に対する割合）。drop なら画面の上から落とす */
  const layout = (spec: number[][], W: number, height: number, drop: boolean) => {
    const first = list[0].cord === 0;
    H = height;
    list.forEach((p, i) => {
      const [x, c, w, h] = spec[i];
      p.ax = x * W; p.cord = c * H; p.hw = (w * W) / 2; p.hh = (h * H) / 2;
      const half = p.hh / Math.sqrt(3), top = drop && first ? -p.hh * 2 - H * (0.05 + ((i * 3) % 7) * 0.09) : p.cord;
      p.x1 = p.x2 = p.ax; p.y1 = top + p.hh - half; p.y2 = top + p.hh + half;
      p.fall = drop && first;
      if (p.fall) { p.x2 += half * 0.14 * Math.sin(i * 2.1 + 1); p.yaw = Math.sin(i * 1.9) * 0.9; }
      p.u1 = p.u2 = p.v1 = p.v2 = 0;
      if (!Number.isFinite(p.yaw + p.yawV)) p.yaw = p.yawV = 0;
    });
  };

  const hit = (x: number, y: number, pad = 0) => list.findIndex((p) => {
    const c = pose(p), rx = x - c.x, ry = y - c.y, s = Math.sin(c.a), k = Math.cos(c.a);
    return Math.abs(rx * k - ry * s) < p.hw * Math.max(Math.abs(Math.cos(p.yaw)), 0.3) + pad && Math.abs(rx * s + ry * k) < p.hh + pad;
  });

  const sub = (p: Hung, i: number, dt: number, breeze: number, gust: number) => {
    const g = H * 6.4;
    const L = (p.hh * 2) / Math.sqrt(3);
    // 風：左から右へ、強弱の波になって渡る。空気の抵抗は、風と板の速さの差に比例する
    const t = clock * 0.9 - p.ax * 0.0016;
    const wave = 0.45 + 0.55 * Math.sin(t) + 0.35 * Math.sin(t * 2.7 + 1.3) + 0.2 * Math.sin(t * 6.1 + i);
    const wind = H * (0.42 * breeze * wave + gust * (0.75 + 0.35 * Math.sin(clock * 5 + i * 1.7)));
    const face = 0.35 + 0.65 * Math.abs(Math.cos(p.yaw));
    const drag = 0.95 * face;
    p.u1 += (wind * 0.85 - p.u1) * drag * dt; p.u2 += (wind * 1.1 - p.u2) * drag * dt;
    p.v1 += (g - p.v1 * drag * 0.4) * dt; p.v2 += (g - p.v2 * drag * 0.4) * dt;
    p.yawV += (-4.2 * Math.sin(p.yaw) - 0.75 * p.yawV + (wind / H) * 3.4 * Math.sin(i * 2.3 + clock * 0.7)) * dt;

    // 手が触れているあいだだけ、触れた場所が手の速さに近づく。手より速くは飛ばない
    if (hand.touch.has(i) && hand.grab !== i) {
      const c = pose(p), s = Math.sin(c.a), k = Math.cos(c.a);
      const down = Math.max(-p.hh, Math.min(p.hh, (hand.x - c.x) * s + (hand.y - c.y) * k));
      const w2 = 0.5 + down / L, w1 = 1 - w2;
      const speed = Math.hypot(hand.vx, hand.vy);
      if (speed > 1) {
        const nx = hand.vx / speed, ny = hand.vy / speed;
        const own = (p.u1 * w1 + p.u2 * w2) * nx + (p.v1 * w1 + p.v2 * w2) * ny;
        const dv = Math.max(0, speed - own) * (1 - Math.exp(-dt * 15));
        const m = w1 * w1 + w2 * w2;
        p.u1 += (dv * nx * w1) / m; p.u2 += (dv * nx * w2) / m;
        p.v1 += (dv * ny * w1) / m; p.v2 += (dv * ny * w2) / m;
        // 端を押すほど、くるっと回る
        const side = ((hand.x - c.x) * k - (hand.y - c.y) * s) / p.hw;
        p.yawV += Math.max(-1, Math.min(1, side)) * (dv / H) * 5;
      }
    }

    const ox1 = p.x1, oy1 = p.y1, ox2 = p.x2, oy2 = p.y2;
    p.x1 += p.u1 * dt; p.y1 += p.v1 * dt; p.x2 += p.u2 * dt; p.y2 += p.v2 * dt;
    for (let n = 0; n < 4; n++) {
      if (hand.grab === i) {
        const w2 = 0.5 + hand.at / L, w1 = 1 - w2, m = w1 * w1 + w2 * w2;
        const ex = (hand.x - (p.x1 * w1 + p.x2 * w2)) * 0.06, ey = (hand.y - (p.y1 * w1 + p.y2 * w2)) * 0.06;
        p.x1 += (ex * w1) / m; p.x2 += (ex * w2) / m; p.y1 += (ey * w1) / m; p.y2 += (ey * w2) / m;
      }
      // 板の長さを保つ
      let dx = p.x2 - p.x1, dy = p.y2 - p.y1, d = Math.hypot(dx, dy) || 1, e = ((d - L) / d) * 0.5;
      p.x1 += dx * e; p.y1 += dy * e; p.x2 -= dx * e; p.y2 -= dy * e;
      // 紐は、張ったときだけ引く
      const tx = p.x1 + (p.x1 - p.x2) * ALPHA - p.ax, ty = p.y1 + (p.y1 - p.y2) * ALPHA;
      d = Math.hypot(tx, ty) || 1;
      if (p.fall && ty > p.cord * 0.6) p.fall = false;
      if (d > p.cord && !p.fall) {
        const b = 1 + ALPHA, c = -ALPHA, m = b * b + c * c;
        e = ((p.cord - d) / d) / m;
        dx = tx * e; dy = ty * e;
        p.x1 += dx * b; p.y1 += dy * b; p.x2 += dx * c; p.y2 += dy * c;
      }
    }
    p.u1 = (p.x1 - ox1) / dt; p.v1 = (p.y1 - oy1) / dt; p.u2 = (p.x2 - ox2) / dt; p.v2 = (p.y2 - oy2) / dt;
    p.yaw += p.yawV * dt;
  };

  const step = (dt: number, breeze: number, gust: number) => {
    rest = Math.min(rest + dt, 0.05);
    while (rest >= SUB) {
      rest -= SUB; clock += SUB;
      list.forEach((p, i) => sub(p, i, SUB, breeze, gust));
      hand.touch.forEach((left, i) => { if (left <= SUB) hand.touch.delete(i); else hand.touch.set(i, left - SUB); });
    }
  };
  return { list, hand, layout, pose, hit, step };
}
