import type { AktarmaMetinleri } from "./tr";

export const ja: AktarmaMetinleri = {
  baslik: "ほかのアプリからチャットを取り込む",
  nereden: "取り込み元",
  dosyadan: "ChatGPT と claude.ai",
  ara: "タイトルやプロジェクトで検索",
  sohbet: (n) => `${n} 件のチャット`,
  mesaj: (n) => `${n} 件のメッセージ`,
  adsiz: "無題のチャット",
  projesiz: "プロジェクトなし",
  projeninHepsi: (ad) => `${ad}：すべてのチャット`,
  hepsi: "すべて",
  burada: "Phoenix にあり",
  okunuyor: "チャットを読み込み中…",
  yok: (ad) => `このコンピューターに取り込める ${ad} のチャットはありません。`,
  dosyaAnlat:
    "これらのチャットはコンピューターではなくアカウントにあります。データをエクスポートし（ChatGPT：設定の「データ コントロール」、claude.ai：設定の「プライバシー」）、メールで届く ZIP ファイルを展開して、そのフォルダーを選んでください。",
  klasorSec: "フォルダーを選ぶ",
  baskaKlasor: "別のフォルダーを選ぶ",
  dosyaSorunu: {
    no_chats:
      "このフォルダーにチャットは見つかりませんでした。conversations.json というファイルが必要です。",
    too_large: "ファイルが大きすぎて読み込めません。",
    unreadable: "フォルダーを読み込めませんでした。",
  },
  nasilSurer: {
    claude:
      "チャットはコピーされ、元のチャットはそのまま残ります。書き込むと、Claude が続きから再開します。",
    codex:
      "チャットはコピーされ、元のチャットはそのまま残ります。書き込むと、Codex が続きから再開します。",
    gemini:
      "チャットはコピーされ、元のチャットはそのまま残ります。書き込むと、会話の文章が Gemini に渡され、そこから続きます。",
    dosya:
      "ChatGPT のチャットは Codex で、claude.ai のチャットは Claude で続きます。書き込むと、会話の文章がエージェントに渡されます。",
  },
  secili: (n) => `${n} 件選択`,
  vazgec: "キャンセル",
  aktar: "取り込む",
  aktariliyor: "取り込み中…",
  eksik: (n) => `${n} 件のチャットは読み込めませんでした。ほかは取り込みました。`,
  olmadi: "取り込めませんでした。もう一度お試しください。",
  aktarildi: (ad) => `このチャットは ${ad} から取り込まれました`,
  asliDuruyor: "元のチャットはそのまま残っています。",
  kapat: "閉じる",
};
