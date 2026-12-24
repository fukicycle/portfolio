import type { ImageMetadata } from 'astro';
import tabiateStamps from '../assets/works/tabiate-stamps.jpg';
import tabiateIsland from '../assets/works/tabiate-island.jpg';
import kokusanpoRegions from '../assets/works/kokusanpo-regions.jpg';
import kokusanpoMethod from '../assets/works/kokusanpo-method.jpg';
import kotoriEigo from '../assets/works/kotori-eigo.jpg';
import mojifuru from '../assets/works/mojifuru.jpg';

export type Lang = 'ja' | 'en';
type Text = Record<Lang, string>;

/** 連絡先・外部のページ。押す先が変わったらここだけ直す */
export const links = {
  mail: 'mailto:lego.sato.4135@gmail.com',
  github: 'https://github.com/fukicycle',
  substack: 'https://fukisato.substack.com',
  kotliSharp: 'https://kotli-sharp.jp/',
  design: 'https://github.com/fukicycle/design',
};

export interface Work {
  name: Text;
  lead: Text;
  body: Text;
  screens: { src: ImageMetadata; alt: Text }[];
  url: string;
  linkLabel: Text;
}

/** 載せる作品。掲載には関係者の同意が要る（公式サイト kotli-sharp.jp の決まりと同じ） */
export const works: Work[] = [
  {
    name: { ja: 'たびあて', en: 'Tabiate' },
    lead: { ja: '日本の町を旅して、スタンプ帳に集めていくゲーム。', en: 'A game about travelling Japan, one town stamp at a time.' },
    body: {
      ja: '集めるのは、平成の大合併より前の市町村です。いまの地図から消えた町の名前も、スタンプになって帳面に残ります。開発中で、紹介サイトでは1つの町だけ先に旅ができます。',
      en: 'You collect the towns that existed before Japan’s great municipal mergers, so names that have vanished from today’s maps live on as stamps. It is still in development, and the preview site lets you visit one town.',
    },
    screens: [
      { src: tabiateStamps, alt: { ja: 'たびあてのスタンプ帳。大分県の町の赤いスタンプが並ぶ', en: 'Tabiate stamp book with red stamps for towns in Oita' } },
      { src: tabiateIsland, alt: { ja: 'たびあて島。実績を集めると霞が晴れていく絵地図', en: 'Tabiate Island, an illustrated map that clears as you earn achievements' } },
    ],
    url: 'https://tabiate.kotli-sharp.jp/',
    linkLabel: { ja: '紹介サイトを開く', en: 'Open the preview site' },
  },
  {
    name: { ja: 'こくさんぽ', en: 'Kokusanpo' },
    lead: { ja: '国産のつくり手を、毎週10社ずつ訪ねる読みもの。', en: 'A weekly read that visits ten makers in Japan.' },
    body: {
      ja: '原料、つくる場所、会社の所在地。「国産」の意味を3つに分けて、出典で確かめられたことだけを国産と書きます。分からないことは「不明」と見せます。',
      en: 'Materials, place of manufacture, home of the company: “made in Japan” can mean three things. Each is checked against a source, and anything unconfirmed is shown as unknown.',
    },
    screens: [
      { src: kokusanpoRegions, alt: { ja: 'こくさんぽの「地域から歩く」。日本地図の形に並んだ地方ごとの会社の数', en: 'Kokusanpo regions page, with company counts laid out like a map of Japan' } },
      { src: kokusanpoMethod, alt: { ja: 'こくさんぽの「調べ方」。国産かどうかを確かめる3つの見方', en: 'Kokusanpo page explaining its three checks' } },
    ],
    url: 'https://kokusanpo.kotli-sharp.jp/',
    linkLabel: { ja: 'サイトを開く', en: 'Open the site' },
  },
  {
    name: { ja: 'ことり英語', en: 'Kotli English' },
    lead: { ja: '5回つくり直して、ようやく形になった英単語アプリ。', en: 'A vocabulary app that took five rewrites to get right.' },
    body: {
      ja: '覚えた数と習熟度がひと目で分かります。C#（Blazor WebAssembly）と Firebase で、サーバーを持たない形に行き着きました。',
      en: 'It shows how many words you know, and how well, at a glance. The design finally settled on C# with Blazor WebAssembly and Firebase, with no server to run.',
    },
    screens: [{ src: kotoriEigo, alt: { ja: 'ことり英語のホーム画面。学習済みの単語数と習熟レベル', en: 'Kotli English home screen with word count and mastery levels' } }],
    url: 'https://fukicycle.github.io/kotli-english/',
    linkLabel: { ja: 'アプリを開く', en: 'Open the app' },
  },
  {
    name: { ja: 'もじふる', en: 'Mojifuru' },
    lead: { ja: 'ひらがなが降ってくる、ことばのゲーム。', en: 'A word game where hiragana rain from the sky.' },
    body: {
      ja: '落ちてくる文字をつかまえて、つないで、言葉にします。長い言葉ほど気持ちいい、短い時間の遊びです。',
      en: 'Catch the falling characters and string them into Japanese words before time runs out. Longer words feel better.',
    },
    screens: [{ src: mojifuru, alt: { ja: 'もじふるのゲーム画面。ひらがなの丸い文字が降ってくる', en: 'Mojifuru gameplay with round hiragana tiles falling' } }],
    url: 'https://mojifuru.pages.dev/',
    linkLabel: { ja: 'ゲームを開く', en: 'Open the game' },
  },
];

export const otherWorks: { name: Text; note: Text; url: string }[] = [
  { name: { ja: 'fukicycle design', en: 'fukicycle design' }, note: { ja: 'このサイトのガラスとアイコンの元になっている、自作のデザインシステム', en: 'My design system, the source of the glass and icons on this site' }, url: links.design },
  { name: { ja: 'my-wheel', en: 'my-wheel' }, note: { ja: '手組みホイールのスポーク長とテンションを計算する道具', en: 'Spoke length and tension calculator for hand-built wheels' }, url: 'https://github.com/fukicycle/my-wheel' },
  { name: { ja: 'Vegelog', en: 'Vegelog' }, note: { ja: '登録なしで家族と分け合う、植物の成長記録', en: 'A plant diary to share with family, no sign-up needed' }, url: 'https://github.com/fukicycle/Vegelog' },
  { name: { ja: 'すっきり君', en: 'Sukkiri-kun' }, note: { ja: 'デスクトップのショートカットを片づける Windows の道具', en: 'A Windows tool that tidies desktop shortcuts' }, url: 'https://github.com/fukicycle/SukkiriKun' },
];

/** 歩み。実際の順番なので年で並べる */
export const steps: { year: Text; title: Text; body: Text; top?: boolean; next?: boolean }[] = [
  { year: { ja: '2017', en: '2017' }, title: { ja: '未経験で入社', en: 'Starting from zero' }, body: { ja: '大分工業高校を卒業し、トヨタ自動車へ。Linux、Windows Server、Cisco を一から学ぶ。', en: 'Joined Toyota Motor from Oita Technical High School. Learned Linux, Windows Server and Cisco from scratch.' } },
  { year: { ja: '2018–19', en: '2018–19' }, title: { ja: 'ネットワークで日本一', en: 'National champion in networks' }, body: { ja: '技能五輪全国大会 ITネットワークシステム管理。第56回で銅、第57回で金。', en: 'National Skills Competition, IT Network Systems Administration. Bronze at the 56th, gold at the 57th.' } },
  { year: { ja: '2020–22', en: '2020–22' }, title: { ja: 'プログラミングで世界一', en: 'World champion in software' }, body: { ja: '技能五輪国際大会（WorldSkills 2022）IT Software Solutions for Business 職種で優勝。はじめてのプログラミングから3年、1日およそ10時間の訓練。', en: 'Gold in IT Software Solutions for Business at WorldSkills 2022. Three years after first learning to code, at about ten hours a day.' }, top: true },
  { year: { ja: '2023–24', en: '2023–24' }, title: { ja: '教える側へ', en: 'Coaching the next team' }, body: { ja: '技能五輪の専任指導者として、日本代表と全国大会の選手を育てる。', en: 'Full-time WorldSkills trainer for national and international competitors.' } },
  { year: { ja: '2025', en: '2025' }, title: { ja: '工場を見守る仕組み', en: 'Watching over factories' }, body: { ja: '工場の原動力を監視する SCADA システムを開発。', en: 'Built SCADA systems that monitor factory utilities.' } },
  { year: { ja: '2026', en: '2026' }, title: { ja: '現場のAIの土台', en: 'Foundations for shop-floor AI' }, body: { ja: '製造現場のAIプラットフォームで、インフラの設計と開発を担当。', en: 'Designing and building the infrastructure of an AI platform for manufacturing.' } },
  // まだ見えない先の年。数字はうすく、ガラスを通したところだけはっきり見える
  { year: { ja: '2027〜', en: '2027–' }, title: { ja: '次、何つくる？', en: 'What shall we make next?' }, body: { ja: 'まだ決まっていません。つくりたいものがある方、一緒に考えませんか。', en: 'Nothing is decided yet. If there is something you want to exist, let’s think about it together.' }, next: true },
];

export const tools: { label: Text; items: string }[] = [
  { label: { ja: '書く', en: 'Languages' }, items: 'C#, Kotlin, Java, TypeScript, JavaScript' },
  { label: { ja: '組む', en: 'Frameworks' }, items: 'Blazor, React, .NET WPF, ASP.NET Core, Android' },
  { label: { ja: '貯める', en: 'Data and cloud' }, items: 'Firebase, SQL Server, Cloudflare, AWS' },
  { label: { ja: '支える', en: 'Infrastructure' }, items: 'Linux (Debian), Windows Server, Cisco' },
];

export const ui = {
  ja: {
    title: '佐藤 風輝（Fuki Sato）| ポートフォリオ',
    description: '佐藤風輝（Fuki Sato）のポートフォリオサイト。技能五輪国際大会の業務向けソフトウェア開発職種で優勝したソフトウェアエンジニアの、自作アプリと歩みを紹介しています。',
    skip: '本文へ移動',
    nav: { works: '作品', path: '歩み', likes: '好き', contact: '連絡' },
    navLabel: 'メニュー',
    otherLang: 'English',
    heroLead: '風に揺れて、光に輝く。そんなものを、コードでつくっています。',
    heroHint: 'ガラスは、押したり、つまんだりできます。',
    seeWorks: '作品を見る',
    windStop: '風を止める', windStart: '風を吹かせる', soundOn: 'ガラスの音を出す', soundOff: 'ガラスの音を止める',
    works: 'つくったもの', worksNav: '作品を選ぶ', yearsNav: '年を選ぶ', nextLink: 'つくりたいものを話す', others: 'ほかにも、いろいろ',
    path: '歩み', pathLead: 'プログラミング未経験から、3年で世界一へ。',
    pathOfficial: '技能五輪国際大会（WorldSkills 2022）IT Software Solutions for Business 職種 優勝',
    likes: '好きなもの',
    likeItems: [
      { h: '自転車', p: '競技を始めて10年ほど。ホイールは自分の手で組みます。この車輪のスポークは、愛用と同じ28本。ページを動かすと、風を受けて回ります。' },
      { h: '大分', p: 'ふるさとです。離れて暮らすいまも、大好きな場所です。' },
      { h: '書くこと', p: '「速さと品質は、反対の言葉ではない」。技能五輪で学んだことを、英語の連載 The Craft of Code に書いています。', link: { href: links.substack, label: '連載を読む' } },
    ],
    tools: '使う道具',
    contact: ['風のたよりを、', 'どうぞ。'],
    contactLead: '作品の感想、技能五輪のこと、一緒につくりたいもの。どれも歓迎です。',
    mail: 'メールを書く', business: 'ホームページやアプリ制作のご依頼は、屋号「ことり#」で承っています。', businessLink: 'ことり#のサイトを開く',
    notFound: 'このページは、風に飛ばされたようです。', back: 'トップへ戻る',
  },
  en: {
    title: 'Fuki Sato（佐藤 風輝）| Portfolio',
    description: 'Portfolio of Fuki Sato (佐藤風輝), a software engineer from Japan and WorldSkills 2022 gold medalist in IT Software Solutions for Business. Apps, story and contact.',
    skip: 'Skip to content',
    nav: { works: 'Works', path: 'Path', likes: 'Likes', contact: 'Contact' },
    navLabel: 'Menu',
    otherLang: '日本語',
    heroLead: 'My name is written with the characters for wind and shine. I write code that tries to do both.',
    heroHint: 'Push the glass, or grab it and let go.',
    seeWorks: 'See the works',
    windStop: 'Stop the wind', windStart: 'Let the wind blow', soundOn: 'Turn on the glass chimes', soundOff: 'Turn off the glass chimes',
    works: 'Things I made', worksNav: 'Choose a work', yearsNav: 'Choose a year', nextLink: 'Tell me your idea', others: 'And a few more',
    path: 'The path so far', pathLead: 'From never having coded to world champion in three years.',
    pathOfficial: 'Gold medal, IT Software Solutions for Business, WorldSkills Competition 2022',
    likes: 'Things I like',
    likeItems: [
      { h: 'Bicycles', p: 'I have raced for about ten years, and I build my own wheels by hand. The wheel here has 28 spokes, like mine. Scroll and the wind will turn it.' },
      { h: 'Oita', p: 'My hometown, in Kyushu. I live elsewhere now and still love it.' },
      { h: 'Writing', p: 'Speed and quality are not opposites. I write about what WorldSkills taught me in The Craft of Code.', link: { href: links.substack, label: 'Read the newsletter' } },
    ],
    tools: 'Tools I use',
    contact: ['Send word', 'on the wind.'],
    contactLead: 'Thoughts on the works, questions about WorldSkills, something to build together: all welcome.',
    mail: 'Write an email', business: 'For website and app commissions in Japan, I work as Kotli# (ことり#).', businessLink: 'Open the Kotli# site',
    notFound: 'The wind seems to have carried this page away.', back: 'Back to the top',
  },
} as const;
