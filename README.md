# 佐藤 風輝（Fuki Sato）ポートフォリオ

https://fukicycle.github.io/portfolio/

風に揺れて、光に輝く色ガラスのサイト。Astro の静的サイトで、質感とアイコンは [fukicycle/design](https://github.com/fukicycle/design) を使っています。

```bash
npm install
npm run dev
npm run build
```

- 文言・作品・歩み・連絡先は `src/data/content.ts`（日本語と英語をここで一緒に直す）
- デザインの考え方は `DESIGN.md`
- 公開は `v2.0.0` のようなタグを打ったとき。main へのマージは CI だけ（`package.json` の版もタグに合わせる）
