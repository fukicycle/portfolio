/**
 * ガラスの振り付け。同じ7枚が、スクロールに合わせて姿を変える。
 *   吊られる（ヒーロー）→ 作品のパネルに組み上がる → 車輪になって年を転がる → 車輪のまま休む → また吊られる（連絡）
 * それぞれの姿は「いまの DOM の枠の位置」から決め、あいだは1枚ずつ時間をずらして飛ばす。
 */
import { COUNT, createGlass, type Ink, type Pose, type Wheel } from './glass';
import { createPendulums } from './pendulum';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };

// 吊る場所。[横位置, 紐の長さ, 幅, 高さ]。手前から順
const WIDE = [[0.6, 0.12, 0.082, 0.56], [0.13, 0.07, 0.09, 0.5], [0.695, 0.03, 0.098, 0.42], [0.225, 0.19, 0.074, 0.48], [0.865, 0.06, 0.09, 0.54], [0.395, 0.2, 0.066, 0.4], [0.48, 0.03, 0.074, 0.32]];
const TALL = [[0.6, 0.1, 0.14, 0.3], [0.13, 0.05, 0.16, 0.24], [0.77, 0.03, 0.17, 0.2], [0.33, 0.13, 0.13, 0.3], [0.91, 0.08, 0.15, 0.36], [0.45, 0.03, 0.12, 0.16], [0.02, 0.15, 0.13, 0.26]];

export async function start() {
  const root = document.documentElement;
  const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const all = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
  if (!root.classList.contains('is-live')) return;
  const canvas = $<HTMLCanvasElement>('#glass');
  const first = createGlass(canvas);
  if (!first) { root.classList.remove('is-live'); return; }
  let glass = first;

  const hero = $('#hero'), worksEl = $('#works'), pathEl = $('#path'), contact = $('#contact');
  const panel = $('#panel'), wheelA = $('#wheel-a'), wheelB = $('#wheel-b');
  const workEls = all('.work'), workBtns = all<HTMLButtonElement>('.work-nav button'), stepEls = all('.step');
  const yearEls = all('.year'), yearBtns = all<HTMLButtonElement>('.year-nav button');
  const pinW = $('#works .pin'), pinP = $('#path .pin');
  const swing = createPendulums();
  const { hand } = swing;

  let W = 0, H = 0, scale = 1, ratio = 1, best = 1;
  let breeze = true, gust = 0, lastY = scrollY, smoothY = scrollY;
  let from = 0, now = 0;
  let spin = 0, spinV = 0;
  let intro = -0.35;

  // ---- 見出しの文字を1つずつ吊る。風が来たように、順に揺れて止まる ----
  all('[data-swing]').forEach((el) => {
    const text = el.textContent ?? '';
    el.setAttribute('aria-label', text);
    el.innerHTML = '';
    let i = 0;
    text.split(/(\s+)/).forEach((word) => {
      const w = document.createElement('span');
      w.className = /[a-z]/i.test(word) ? 'wd' : '';
      w.ariaHidden = 'true';
      [...word].forEach((c) => {
        const s = document.createElement('span');
        s.className = 'ch';
        s.style.setProperty('--i', String(i++));
        s.textContent = c;
        w.append(c.trim() ? s : c);
      });
      el.append(w);
    });
  });
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.6 });
  all('h2[data-swing]').forEach((el) => seen.observe(el));

  // ---- 文字を絵にする（ガラス越しに曲げるため）。DOM と同じ場所・同じ書体で描く ----
  const nameEl = $('#name'), contactEl = $('#contact-t');
  interface Sheet extends Ink { px: number }
  const sheet = (el: HTMLElement, old?: Sheet): Sheet => {
    const cs = getComputedStyle(el), o = el.getBoundingClientRect(), pad = 24;
    const q = Math.min(devicePixelRatio || 1, 2, 4000 / (o.width + pad * 2));
    const c = document.createElement('canvas');
    c.width = Math.ceil((o.width + pad * 2) * q); c.height = Math.ceil((o.height + pad * 2) * q);
    const g = c.getContext('2d')!;
    g.scale(q, q);
    g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const lines = el.querySelectorAll<HTMLElement>('.line');
    (lines.length ? [...lines] : [el]).forEach((l) => {
      const r = l.getBoundingClientRect(), m = g.measureText('永');
      const lead = (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
      g.fillText(l.textContent ?? '', r.left - o.left + pad, r.top - o.top + pad + lead + m.fontBoundingBoxAscent);
    });
    return { tex: glass.texture(c, old?.tex), px: o.left - pad, x: 0, y: 0, w: o.width + pad * 2, h: o.height + pad * 2 };
  };
  let nameInk: Sheet | undefined, contactInk: Sheet | undefined, yearInks: Sheet[] = [];

  // ---- 作品の画面を、パネル1枚の絵に組む ----
  let pics: WebGLTexture[] = [];
  const imgs = workEls.map((w) => [...w.querySelectorAll('img')]);
  const compose = () => {
    const r = panel.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 2);
    pics = imgs.map((set, k) => {
      const c = document.createElement('canvas');
      c.width = Math.round(r.width * q); c.height = Math.round(r.height * q);
      const g = c.getContext('2d')!;
      g.scale(q, q);
      const gap = r.width * 0.035, aspect = 585 / 1144;
      const h = Math.min(r.height * 0.93, (r.width * 0.94 - gap * (set.length - 1)) / set.length / aspect), w = h * aspect;
      set.forEach((im, i) => {
        if (!im.naturalWidth) return;
        const x = (r.width - w * set.length - gap * (set.length - 1)) / 2 + i * (w + gap), y = (r.height - h) / 2;
        g.save();
        g.beginPath();
        g.roundRect(x, y, w, h, w * 0.1);
        g.shadowColor = 'rgba(19,38,59,.35)'; g.shadowBlur = 26 * q; g.shadowOffsetY = 12 * q;
        g.fillStyle = '#fff'; g.fill();
        g.shadowColor = 'transparent';
        g.clip();
        g.drawImage(im, x, y, w, h);
        g.restore();
      });
      return glass.texture(c, pics[k]);
    });
  };

  const tall = () => W < 900 && H > W;

  /**
   * 高さの基準（--sv）を px で決めて持っておく。
   * アプリ内ブラウザ（Threads など）は、帯が出入りするたびに画面の高さが変わり、svh まで動く。
   * そのままだと何十画面ぶんもあるページ全体が伸び縮みして、文字やガラスの位置がずれる。
   */
  const coarse = matchMedia('(pointer: coarse)');
  let sv = 0, svW = 0, stickW = 0, stickP = 0;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:100svh';
  document.body.append(probe);
  const fixHeight = () => {
    const h = probe.offsetHeight || innerHeight;
    if (!coarse.matches || svW !== innerWidth || Math.abs(h - sv) > 140) {
      sv = h; svW = innerWidth;
      root.style.setProperty('--sv', `${sv}px`);
    }
    // 画面より背の高い区画は、下端をそろえて止める（top が負になる）
    stickW = parseFloat(getComputedStyle(pinW).top) || 0;
    stickP = parseFloat(getComputedStyle(pinP).top) || 0;
  };
  /** 区画が画面に止まっているあいだの、スクロール位置のはじめと終わり */
  const held = (sec: HTMLElement, pin: HTMLElement, stick: number) => [sec.offsetTop - stick, sec.offsetTop + sec.offsetHeight - pin.offsetHeight - stick];

  const layout = () => {
    canvas.style.height = '';
    W = canvas.clientWidth; H = Math.max(canvas.clientHeight, innerHeight);
    canvas.style.height = `${H}px`;
    scale = tall() ? 0.72 : clamp(W / 1440, 0.7, 1.35);
    best = Math.min(devicePixelRatio || 1, W < 900 ? 2 : 1.5);
    ratio = Math.min(ratio === 1 ? best : ratio, best);
    glass.resize(ratio, scale);
    swing.layout(tall() ? TALL : WIDE, W, H, scrollY < H * 0.5);
    nameInk = sheet(nameEl, nameInk);
    contactInk = sheet(contactEl, contactInk);
    yearInks = yearEls.map((el, i) => sheet(el, yearInks[i]));
    compose();
  };

  // 左から何枚目のパネルになるか。吊ってある横の並び順のまま組むと、飛ぶ道が交わらない
  const slots = WIDE.map((s) => WIDE.filter((o) => o[0] < s[0]).length);
  // パネルの1枚ずつの回転。0 が正面で、めくるたびに半回転ぶん戻ってくる
  const flips = Array.from({ length: COUNT }, () => ({ a: 0, v: 0, wait: 0, turn: 0 }));
  const show = (k: number) => {
    if (k === now) return;
    const dir = k > now ? 1 : -1;
    from = now; now = k;
    flips.forEach((f, i) => { f.wait = (dir > 0 ? slots[i] : COUNT - 1 - slots[i]) * 0.075; f.turn = dir; });
    workEls.forEach((el, i) => el.classList.toggle('is-now', i === k));
    workBtns.forEach((b, i) => (i === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  };
  // 選んだ項目の「ちょうど真ん中」まで進む
  const jump = (range: () => number[], btns: HTMLButtonElement[]) => btns.forEach((b, k) => b.addEventListener('click', () => {
    const [a, z] = range();
    scrollTo({ top: a + ((z - a) * (k + 0.5)) / btns.length, behavior: 'smooth' });
  }));
  jump(() => held(worksEl, pinW, stickW), workBtns);
  jump(() => held(pathEl, pinP, stickP), yearBtns);

  // 年表の位置（0 が最初の年）。スクロールでは行き先の年だけを決め、車輪は自分の勢いで転がって必ず年の上で止まる
  let at = 0, atV = 0;

  // ---- 音：最初は止めてある ----
  let audio: AudioContext | undefined, out: AudioNode | undefined, soundOn = false;
  const notes = [1318.5, 1480, 1760, 1975.5, 2217.5, 2637, 2960];
  /** iPhone は、マナーモード中だと Web の効果音を消す。自分でボタンを押した人には、音楽と同じ扱いで鳴らす */
  const session = (type: string) => { const n = navigator as Navigator & { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = type; };
  const wake = async () => {
    if (!audio) {
      audio = new AudioContext();
      // 続けて鳴っても割れないように、まとめて抑える
      out = audio.createDynamicsCompressor();
      out.connect(audio.destination);
    }
    // 電話や別のアプリから戻ると止まっていることがあるので、触れるたびに確かめる
    if (audio.state !== 'running') await audio.resume();
  };
  const chime = (i: number, power: number) => {
    if (!soundOn || power < 0.02) return;
    void wake().then(() => {
      const t = audio!.currentTime + 0.005, loud = clamp(Math.sqrt(power), 0.35, 1) * 0.3;
      [[1, 1, 2.4], [2.76, 0.35, 1.1], [5.4, 0.12, 0.5]].forEach(([r, g, len]) => {
        const o = audio!.createOscillator(), v = audio!.createGain();
        o.frequency.value = notes[i] * r;
        v.gain.setValueAtTime(loud * g, t);
        v.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(v).connect(out!);
        o.start(t); o.stop(t + len);
      });
    }).catch(() => {});
  };
  const setButton = (b: HTMLButtonElement, on: boolean) => {
    b.classList.toggle('is-on', on);
    b.title = (on ? b.dataset.on : b.dataset.off)!;
    b.setAttribute('aria-label', b.title);
  };
  const windBtn = $<HTMLButtonElement>('#wind'), soundBtn = $<HTMLButtonElement>('#sound');
  windBtn.addEventListener('click', () => { breeze = !breeze; setButton(windBtn, breeze); });
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    session(soundOn ? 'playback' : 'auto');
    if (!soundOn) void audio?.suspend();
    setButton(soundBtn, soundOn);
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    chime(3, 1);
  });

  // ---- 手。押すと押した向きへ動き、つまむと付いてきて、離すと振れる ----
  let frameTop = 0; // 吊ってある区画の上端（画面の座標）
  let hanging = true, lastMove = 0;
  const onUI = (e: Event) => (e.target as Element).closest?.('a, button');
  /** 手（マウス・指）が動いた。通り道にあるガラスを押す */
  const moveHand = (cx: number, cy: number, pad: number) => {
    const t = performance.now(), dt = clamp((t - lastMove) / 1000, 0.004, 0.05);
    lastMove = t;
    const x = cx, y = cy - frameTop, px = hand.x, py = hand.y;
    const cap = H * 2.4, k = 0.6;
    hand.vx = mix(hand.vx, clamp((x - px) / dt, -cap, cap), k); hand.vy = mix(hand.vy, clamp((y - py) / dt, -cap, cap), k);
    hand.x = x; hand.y = y;
    if (hanging) {
      // 速く動かしても素通りしないよう、通った道の上で当たりを見る
      for (let n = 1; n <= 8; n++) {
        const i = swing.hit(mix(px, x, n / 8), mix(py, y, n / 8), pad);
        if (i < 0 || i === hand.grab) continue;
        if (!hand.touch.has(i)) chime(i, Math.hypot(hand.vx, hand.vy) / cap);
        hand.touch.set(i, 0.05);
      }
      return;
    }
    // 組み上がったパネルも、なでると波打つ
    const r = panel.getBoundingClientRect();
    if (cy > r.top && cy < r.bottom && x > r.left && x < r.right) {
      const i = slots.indexOf(Math.floor(((x - r.left) / r.width) * COUNT));
      if (i >= 0) flips[i].v += clamp(x - px, -30, 30) * 0.16;
    }
  };
  /** 手を置いた。ガラスの上なら、つまむ */
  const putHand = (e: Event, cx: number, cy: number, pad: number) => {
    hand.x = cx; hand.y = cy - frameTop; hand.vx = hand.vy = 0; lastMove = performance.now();
    if (!hanging || onUI(e)) return;
    const i = swing.hit(hand.x, hand.y, pad);
    if (i < 0) return;
    const p = swing.list[i], c = swing.pose(p);
    hand.at = clamp((hand.x - c.x) * Math.sin(c.a) + (hand.y - c.y) * Math.cos(c.a), -p.hh, p.hh);
    hand.grab = i;
    p.yawV += clamp((hand.x - c.x) / p.hw, -1, 1) * 2.2;
    document.body.classList.add('is-grab');
    chime(i, 0.6);
  };
  const release = () => { hand.grab = -1; document.body.classList.remove('is-grab'); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    moveHand(e.clientX, e.clientY, 0);
    document.body.classList.toggle('can-grab', hanging && hand.grab < 0 && !onUI(e) && swing.hit(hand.x, hand.y) >= 0);
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' && !e.button) putHand(e, e.clientX, e.clientY, 0); });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') release(); });
  addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') release(); });
  // 文字の選択や画像のドラッグが始まると、つまんだ手が切れてしまう
  addEventListener('mousedown', (e) => { if (hand.grab >= 0) e.preventDefault(); });
  addEventListener('dragstart', (e) => { if (hand.grab >= 0) e.preventDefault(); });

  // 指は touch で受ける。pointer だと、縦スクロールが始まったとたんに届かなくなる。
  // スクロールは止めない（passive）。縦に動かしたら離し、横や斜めならつまんだまま付いてくる
  const FINGER = 14;
  let downX = 0, downY = 0;
  addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { release(); return; }
    const f = e.touches[0];
    downX = f.clientX; downY = f.clientY;
    putHand(e, f.clientX, f.clientY, FINGER);
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) return;
    const f = e.touches[0], dx = Math.abs(f.clientX - downX), dy = Math.abs(f.clientY - downY);
    if (hand.grab >= 0 && dy > 14 && dy > dx * 1.3) release();
    moveHand(f.clientX, f.clientY, FINGER);
  }, { passive: true });
  addEventListener('touchend', release, { passive: true });
  addEventListener('touchcancel', release, { passive: true });

  // ---- 7枚の姿 ----
  const stagger = (t: number, i: number, order: number[]) => ease((t * 1.55 - (order[i] / (COUNT - 1)) * 0.55));
  const blend = (a: Pose, b: Pose, t: number, i: number, turns: number): Pose => {
    if (t <= 0) return a;
    if (t >= 1) return b;
    // まっすぐ飛ばず、風にあおられて弧を描く
    const lift = Math.sin(t * Math.PI);
    return {
      x: mix(a.x, b.x, t) + lift * W * 0.05 * Math.sin(i * 2.4), y: mix(a.y, b.y, t) - lift * H * (0.07 + 0.05 * Math.cos(i * 1.7)),
      hw: mix(a.hw, b.hw, t), hh: mix(a.hh, b.hh, t), a: mix(a.a, b.a, t) + lift * 0.5 * Math.sin(i * 1.3 + 1),
      yaw: mix(a.yaw, b.yaw, t) + t * Math.PI * 2 * turns, radius: mix(a.radius, b.radius, t),
      print: b.print * clamp((t - 0.72) / 0.28) + a.print * clamp(1 - t / 0.25), to: t > 0.5 ? b.to : a.to,
      ax: a.cord ? a.ax : b.ax, ay: a.cord ? a.ay : b.ay, cord: a.cord * clamp(1 - t * 12) + b.cord * clamp((t - 0.8) / 0.2),
    };
  };
  const hung = (i: number, top: number): Pose => {
    const p = swing.list[i], c = swing.pose(p);
    return { x: c.x, y: c.y + top, hw: p.hw, hh: p.hh, a: c.a, yaw: p.yaw, radius: 13 * scale, print: 0, to: true, ax: p.ax, ay: top, cord: 1 };
  };
  const slat = (i: number, r: DOMRect): Pose => {
    const f = flips[i], w = r.width / COUNT;
    return { x: r.left + w * (slots[i] + 0.5), y: r.top + r.height / 2, hw: w / 2 - 0.5, hh: r.height / 2, a: 0, yaw: f.a, radius: 5 * scale, print: 1, to: Math.abs(f.a) < Math.PI / 2 && f.wait <= 0, ax: 0, ay: 0, cord: 0 };
  };
  const spokeOf = (i: number, w: Wheel): Pose => {
    const a = w.a + (slots[i] * Math.PI * 2) / COUNT, mid = w.r * 0.6;
    return { x: w.x + Math.sin(a) * mid, y: w.y + Math.cos(a) * mid, hw: w.r * 0.088, hh: w.r * 0.33, a, yaw: Math.sin(a * 1 + 0.6) * 0.22, radius: 12 * scale, print: 0, to: true, ax: 0, ay: 0, cord: 0 };
  };
  const rev = slots.map((s) => COUNT - 1 - s);

  let slow = 0, frames = 0, last = performance.now(), stepNow = 0;
  const nextAt = stepEls.findIndex((el) => el.classList.contains('is-next'));
  let alive = true, stopped = false;
  const frame = (t: number) => {
    if (stopped) return;
    requestAnimationFrame(frame);
    // 見えていない・大きさがまだ無い・描く権利を失っているあいだは、計算も進めない
    if (document.hidden || !alive || !W || !H || !nameInk || !contactInk) { last = t; return; }
    const raw = (t - last) / 1000, dt = clamp(raw, 0.001, 0.05);
    last = t;
    // 重い端末では、描く細かさを自動で下げる
    if (raw < 0.2) { slow = mix(slow, raw, 0.05); frames++; }
    if (frames > 90 && slow > 0.024 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.82); frames = 0; glass.resize(ratio, scale); }

    const y = scrollY, dy = (y - lastY) / dt;
    lastY = y;
    smoothY = mix(smoothY, y, 1 - Math.exp(-dt * 9));
    if (Math.abs(y - smoothY) > H * 4) smoothY = y;
    gust = mix(gust, clamp(Math.abs(dy) / H, 0, 3) * 0.75, 1 - Math.exp(-dt * 5));
    if (t - lastMove > 50) { hand.vx *= 0.8; hand.vy *= 0.8; }
    intro = Math.min(intro + dt * 0.95, 1.4);

    const vh = innerHeight;
    const [wTop, wEnd] = held(worksEl, pinW, stickW), [pTop, pEnd] = held(pathEl, pinP, stickP);
    // いちばん下まで来たら必ず吊り終わる。見える高さが変わって、連絡の上端まで届かないこともあるため
    const cTop = Math.min(contact.offsetTop, root.scrollHeight - vh);
    const rA = wheelA.getBoundingClientRect(), rB = wheelB.getBoundingClientRect(), rP = panel.getBoundingClientRect();
    // 縦長の画面では、文字の下の置き場所へ先に移っておく（読んでいる文字の後ろを横切らない）
    const restAt = tall() ? pEnd + vh * 0.55 : Math.max(pEnd + vh * 0.6, rB.top + y + rB.height / 2 - vh / 2);

    const tSlat = (smoothY - vh * 0.12) / (wTop - vh * 0.12);
    const tWheel = (smoothY - wEnd - vh * 0.04) / (pTop - wEnd - vh * 0.04);
    const tRest = ease((smoothY - pEnd) / (restAt - pEnd));
    const tHang = (smoothY - (cTop - vh * 1.05)) / (vh * 0.95);
    const end = tHang > 0;
    frameTop = (end ? contact : hero).getBoundingClientRect().top;
    hanging = end ? tHang > 0.85 : tSlat < 0.12;
    if (!hanging) { if (hand.grab >= 0) release(); document.body.classList.remove('can-grab'); }

    // 作品の切り替え
    if (smoothY > wTop - vh && smoothY < pTop) show(clamp(Math.floor(((y - wTop) / (wEnd - wTop)) * workEls.length), 0, workEls.length - 1));
    flips.forEach((f) => {
      if (f.turn) { f.wait -= dt; if (f.wait <= 0) { f.a = -Math.PI * f.turn + f.a; f.turn = 0; f.wait = 0; } }
      for (let n = 0; n < 4; n++) { f.v += (-f.a * 52 - f.v * 8.2) * (dt / 4); f.a += f.v * (dt / 4); }
    });

    // 年を転がる車輪。進んだ距離と回った角度が、すべらずに合う
    const n = stepEls.length, goal = clamp(Math.floor(((y - pTop) / (pEnd - pTop)) * n), 0, n - 1);
    for (let i = 0; i < 4; i++) { atV += ((goal - at) * 34 - atV * 11.2) * (dt / 4); at += atV * (dt / 4); }
    if (Math.abs(goal - at) < 0.0004 && Math.abs(atV) < 0.001) { at = goal; atV = 0; }
    // 年の間隔は、いちばん長い年よりも広くとる（となりの年と重ならない）
    const gap = Math.max(W, ...yearInks.map((o) => o.w + 24));
    if (goal !== stepNow) {
      stepNow = goal;
      stepEls.forEach((el, i) => el.classList.toggle('is-now', i === goal));
      yearBtns.forEach((b, i) => (i === goal ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    }
    const rad = (r: DOMRect) => Math.min(r.width, r.height) / 2;
    if (tHang <= 0) { spinV = mix(spinV, (breeze ? 0.12 : 0) + clamp(dy / H, -3, 3) * 1.6, 1 - Math.exp(-dt * 2)); if (tRest > 0) spin += spinV * dt; }
    // 最後の「これから」は、数字をガラス越しに見せる。スマホは車輪が数字の上へ、広い画面は数字が車輪の奥へ来る
    const ahead = clamp(at - nextAt + 1), restX = rA.left + rA.width / 2, future = yearInks[nextAt];
    const meet = future.px + future.w / 2, rollX = tall() ? mix(restX, meet, ahead) : restX, deep = tall() ? 0 : Math.min(restX - meet, W - 8 - future.px - future.w);
    const wheel: Wheel = {
      x: mix(rollX, rB.left + rB.width / 2, tRest), y: mix(rA.top + rA.height / 2, rB.top + rB.height / 2, tRest),
      r: mix(rad(rA), rad(rB), tRest), a: -(at * gap + rollX - restX) / Math.max(rad(rA), 1) - spin,
      on: clamp((tWheel - 0.55) / 0.45) * clamp(1 - tHang * 3), road: clamp((tWheel - 0.8) * 5) * clamp(1 - tRest * 5),
    };
    const settle = Math.round(wheel.a / (Math.PI * 2)) * Math.PI * 2;

    if (!end ? smoothY < wTop : true) swing.step(dt, breeze ? 1 : 0, gust);

    const poses = swing.list.map((_, i) => {
      if (!end) {
        let p = hung(i, frameTop);
        const a = stagger(tSlat, i, slots), b = stagger(tWheel, i, slots);
        if (a > 0) p = blend(p, slat(i, rP), a, i, i % 2 ? 1 : -1);
        if (b > 0) p = blend(p, spokeOf(i, wheel), b, i, i % 2 ? -1 : 1);
        return p;
      }
      const w = spokeOf(i, wheel);
      w.a -= settle;
      return blend(w, hung(i, frameTop), stagger(tHang, i, rev), i, i % 2 ? 1 : -1);
    });

    // 画面に出ている文字だけを渡す
    const inks: Ink[] = [];
    // 位置は毎回 DOM から取る（覚えた位置だと、ページの長さが変わったときに文字が消える）
    const place = (o: Sheet, el: HTMLElement, reveal?: number) => { const q = { ...o, x: o.px, y: el.getBoundingClientRect().top - 24, reveal }; if (q.y < H && q.y + q.h > 0 && q.x < W && q.x + q.w > 0) inks.push(q); };
    if (y < H * 1.2) place(nameInk, nameEl, intro);
    else if (y > pTop - vh && y < pEnd + vh) yearInks.forEach((o, i) => { const q = { ...o, x: o.px + (i - at) * gap + (i === nextAt ? deep : 0), y: yearEls[i].getBoundingClientRect().top - 24, veil: i === nextAt ? 0.72 : 0 }; if (Math.abs(i - at) < 0.999 || (i === nextAt && q.x < W)) inks.push(q); });
    else place(contactInk, contactEl);

    glass.draw(poses, wheel, inks.slice(0, 2), [pics[from], pics[now]], slots);
    // 1枚でも描けてから、文字を canvas に任せる
    if (!root.classList.contains('is-ready')) root.classList.add('is-ready');
  };

  await Promise.race([
    Promise.all([
      document.fonts.load('100 100px "IBM Plex Sans JP"', all('[data-ink]').map((e) => e.textContent).join('')),
      document.fonts.ready,
    ]),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  /** 大きさがまだ無い（裏で読み込まれた、開く途中など）なら、あとで組む。0 のまま計算すると全部が壊れて真っ黒になる */
  let sign = '';
  const measure = () => [W, H, sv, innerWidth, getComputedStyle(nameEl).fontSize, getComputedStyle(contactEl).fontSize, getComputedStyle(yearEls[0]).fontSize, panel.offsetWidth, panel.offsetHeight].join();
  const fit = (force = false) => {
    if (!alive || !innerWidth || !innerHeight || !root.clientWidth) return;
    fixHeight();
    if (!force && sign && measure() === sign && innerHeight <= H) return;
    if (!canvas.clientWidth && !W) return;
    layout();
    sign = measure();
  };
  fit();
  requestAnimationFrame((t) => { last = t; frame(t); });

  imgs.flat().forEach((im) => { im.loading = 'eager'; });
  void Promise.all(imgs.flat().map((im) => im.decode().catch(() => {}))).then(() => { if (alive && W) compose(); });

  let timer = 0;
  const later = () => { clearTimeout(timer); timer = window.setTimeout(() => fit(), 120); };
  addEventListener('resize', later);
  addEventListener('pageshow', later);
  document.addEventListener('visibilitychange', later);
  new ResizeObserver(later).observe(root);

  // 別のアプリから戻ったときなどに、描く権利が取り上げられることがある。いったんふつうの文字に戻し、返ってきたら組み直す
  let giveUp = 0;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    alive = false;
    root.classList.remove('is-ready');
    giveUp = window.setTimeout(() => { if (!alive && !document.hidden) { stopped = true; root.classList.remove('is-live'); } }, 6000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(giveUp);
    const again = createGlass(canvas);
    if (!again || stopped) { stopped = true; root.classList.remove('is-live'); return; }
    glass = again; alive = true;
    nameInk = contactInk = undefined; yearInks = []; pics = [];
    fit(true);
  });
}
