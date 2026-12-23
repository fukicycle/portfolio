/**
 * このサイトに吹く風。1本のループで、ヒーローのガラス（WebGL）・吊るした札・車輪をまとめて動かす。
 * 風のもとは3つ：そよ風（止めるボタンあり）、ポインターの動き、スクロール。
 * prefers-reduced-motion では何も動かさず、ガラスは止まった1枚を描く。
 */
import { createGlass, type Pane } from './glass';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function startWind() {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.getElementById('hero')!;
  const canvas = document.getElementById('glass') as HTMLCanvasElement;
  const name = document.getElementById('name')!;
  const ctl = document.querySelector<HTMLElement>('.hero-ctl')!;
  const windBtn = document.getElementById('wind') as HTMLButtonElement;
  const soundBtn = document.getElementById('sound') as HTMLButtonElement;
  const wheel = document.getElementById('wheel')!;

  const glass = createGlass(canvas, name);
  let breeze = true;
  let scrollWind = 0;
  let lastScroll = scrollY;
  let wheelAngle = 0;
  let wheelSpeed = 0;

  // ---- 吊るした札（DOM） ----
  const sways = [...document.querySelectorAll<HTMLElement>('[data-sway]')].map((el, i) => ({ el, a: 0, v: 0, on: false, seed: i * 1.7 }));
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const s = sways.find((x) => x.el === e.target);
    if (s) s.on = e.isIntersecting;
  }), { rootMargin: '80px' });
  sways.forEach((s) => {
    seen.observe(s.el);
    s.el.addEventListener('pointerenter', (e) => { s.v += clamp(e.movementX || 6, -14, 14) * 0.05; });
  });

  let heroOn = true;
  let wheelOn = false;
  new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; }).observe(hero);
  new IntersectionObserver(([e]) => { wheelOn = e.isIntersecting; }).observe(wheel);

  // ---- 音：最初は止めてある。押した人だけに鳴らす ----
  let audio: AudioContext | undefined;
  let soundOn = false;
  const scale = [1318.5, 1480, 1760, 1975.5, 2217.5, 2637, 2960];
  const chime = (i: number, power: number) => {
    if (!soundOn || !audio) return;
    const now = audio.currentTime;
    [[1, 1, 2.4], [2.76, 0.35, 1.1], [5.4, 0.12, 0.5]].forEach(([ratio, gain, len]) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.frequency.value = scale[i % scale.length] * ratio;
      g.gain.setValueAtTime(clamp(power, 0.2, 1) * gain * 0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + len);
      o.connect(g).connect(audio!.destination);
      o.start(now);
      o.stop(now + len);
    });
  };

  const setButton = (b: HTMLButtonElement, on: boolean) => {
    b.classList.toggle('is-on', on);
    const label = (on ? b.dataset.on : b.dataset.off)!;
    b.setAttribute('aria-label', label);
    b.title = label;
  };
  setButton(windBtn, true);
  windBtn.addEventListener('click', () => { breeze = !breeze; setButton(windBtn, breeze); });
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    if (soundOn) { audio ??= new AudioContext(); void audio.resume(); }
    setButton(soundBtn, soundOn);
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    chime(3, 1);
  });

  // ---- ポインターが起こす風。近くのガラスほど強く受ける ----
  const push = (p: Pane, power: number) => { p.v += power; p.tv += power * 1.6 + (Math.random() - 0.5) * Math.abs(power); };
  hero.addEventListener('pointermove', (e) => {
    if (!glass || still.matches) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    for (const p of glass.panes) {
      const c = glass.center(p);
      const near = Math.exp(-((x - c.x) ** 2) / (2 * (p.w * 1.1) ** 2)) * (y < c.y + p.h * 0.7 ? 1 : 0.3);
      push(p, clamp(e.movementX, -40, 40) * 0.0016 * near);
    }
  });
  hero.addEventListener('pointerdown', (e) => {
    if (!glass || (e.target as Element).closest('a, button')) return;
    const r = canvas.getBoundingClientRect();
    const i = glass.hit(e.clientX - r.left, e.clientY - r.top);
    if (i < 0) return;
    if (!still.matches) push(glass.panes[i], glass.center(glass.panes[i]).x > e.clientX - r.left ? 0.05 : -0.05);
    chime(i, 0.9);
  });

  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 16.67, 0.2, 3);
    last = now;
    const time = now / 1000;
    const dy = scrollY - lastScroll;
    lastScroll = scrollY;
    scrollWind += (clamp(dy, -80, 80) / 80 - scrollWind) * 0.12 * dt;

    if (glass && heroOn && !document.hidden) {
      glass.panes.forEach((p, i) => {
        // そよ風は、左から右へ波のように渡っていく
        const phase = time * 0.7 - (p.x / innerWidth) * 2.4;
        const base = breeze ? (Math.sin(phase) * 0.6 + Math.sin(phase * 2.3 + i) * 0.4) * 0.00075 : 0;
        p.v += (base + scrollWind * 0.003 * (i % 2 ? 1 : -1) - p.a * 0.0022 * (420 / p.reach) - p.v * 0.016) * dt;
        const before = p.a;
        p.a = clamp(p.a + p.v * dt, -0.5, 0.5);
        p.tv += (base * 5 * Math.cos(i * 2.1) - p.t * 0.003 - p.tv * 0.02) * dt;
        p.t = clamp(p.t + p.tv * dt, -0.95, 0.95);
        if (Math.sign(before) !== Math.sign(p.a) && Math.abs(p.v) > 0.0075) chime(i, Math.abs(p.v) * 40);
      });
      glass.draw();
    }

    for (const s of sways) {
      if (!s.on) continue;
      const base = breeze ? Math.sin(time * 0.9 + s.seed) * 0.0022 : 0;
      s.v += (base + scrollWind * 0.035 - s.a * 0.006 - s.v * 0.035) * dt;
      s.a = clamp(s.a + s.v * dt, -7, 7);
      s.el.style.rotate = `${s.a.toFixed(3)}deg`;
    }

    if (wheelOn) {
      wheelSpeed += (scrollWind * 9 + (breeze ? 0.1 : 0) - wheelSpeed) * 0.03 * dt;
      wheelAngle += wheelSpeed * dt;
      wheel.style.rotate = `${wheelAngle.toFixed(2)}deg`;
    }
  };

  const boot = async () => {
    if (glass) {
      await Promise.race([document.fonts.load('800 100px "Shippori Mincho"', name.textContent ?? ''), new Promise((r) => setTimeout(r, 4000))]);
      glass.layout();
      glass.draw();
      hero.classList.add('is-glass');
      new ResizeObserver(() => { glass.layout(); glass.draw(); }).observe(hero);
    }
    if (still.matches) return;
    if (glass) ctl.hidden = false;
    requestAnimationFrame(frame);
  };
  void boot();
}
