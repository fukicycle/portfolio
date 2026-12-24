# 佐藤 風輝（Fuki Sato）ポートフォリオ

https://fuki-sato.kotli-sharp.jp/

風に揺れて、光に輝くガラスのサイト。Astro の静的サイトで、質感とアイコンは [fukicycle/design](https://github.com/fukicycle/design) を使っています。

```bash
npm install
npm run dev
npm run build
```

- 文言・作品・歩み・連絡先は `src/data/content.ts`（日本語と英語をここで一緒に直す）
- デザインの考え方は `DESIGN.md`
- 公開は `v2.0.0` のようなタグを打ったとき。main へのマージは CI だけ（`package.json` の版もタグに合わせる）

## アドレス

- 置き場所は GitHub Pages のまま、独自ドメイン `fuki-sato.kotli-sharp.jp` を設定している（リポジトリの Settings → Pages）
- 以前の `https://fukicycle.github.io/portfolio/` からの転送は、この設定が行う。**独自ドメインの設定とこのリポジトリを消すと転送も止まる**ので、消さない
