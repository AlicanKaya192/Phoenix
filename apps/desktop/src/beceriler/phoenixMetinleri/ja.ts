import type { PhoenixBeceriMetinleri } from "./tr";

export const ja: PhoenixBeceriMetinleri = {
  baslik: "Phoenix のスキル",
  anlatim:
    "Claude、Codex、Gemini はまずここを見て、なければ自分のプログラムのスキルを使います。追加したスキルは次のチャットから有効になります。",
  bos: "スキルはまだ追加されていません。",
  duzenle: "編集",
  kaldir: "外す",
  kaldirildi: "外しました。ファイルはここに残っています:",
  yeni: "新しいスキル",
  githubAra: "GitHub で検索",
  hazirlar: "用意されたスキル",
  hazirAnlatim:
    "Phoenix に付属し、最初はオフです。追加するとオンになります。Blender、Unity、Unreal のスキルは、そのプログラムがこのコンピューターにあれば自動でオンになります。削除したものはオフのままです。",
  ekle: "追加",
  eklendi: "追加済み",
  ad: "名前",
  adIpucu: "example-skill",
  neZaman: "いつ使うか",
  neZamanIpucu: "エージェントはこの文でスキルを選びます",
  metin: "何をするか",
  metinIpucu: "手順を書いてください",
  kaydet: "保存",
  vazgec: "キャンセル",
  aramaKutusu: "GitHub でスキルを検索",
  aramaIpucu: "例: changelog",
  ara: "検索",
  araniyor: "GitHub を検索しています…",
  aramaNotu: "入力した言葉は GitHub に送られます。ほかの情報は送られません。",
  baskasininMetni:
    "ほかの人が書いたもので、誰も確認していません。エージェントは追加したスキルの文章に従うので、先に読んでください。",
  bulunamadi: "一致するスキルはありません。",
  lisansYok: "ライセンスの記載なし",
  metniGor: "文章を見る",
  metniGizle: "文章を隠す",
  indirVeEkle: "ダウンロードして追加",
  sayfasi: "GitHub のページを開く",
  gizliMetin:
    "見えない文字が含まれています。エージェントは読みますが、あなたには見えません。それでも追加できます。",
  yalnizProgram: "このスキルを使うのは、それを読み込むプログラムだけです。",
  phoenixeEkle: "Phoenix に追加",
  degismedi: "スキルを追加できませんでした",
  kaldirilamadi: "スキルを外せませんでした",
  aranamadi: "検索できませんでした",
  dosya: (n) => `${n.toLocaleString("ja")} ファイル`,
  program: (n) =>
    `プログラムファイルが ${n.toLocaleString("ja")} 個あります。Phoenix は実行しません。エージェントが実行するときは権限の設定に従います。`,
  yildiz: (n) => `スター ${n.toLocaleString("ja")}`,
  sorun: {
    bad_name: "名前に使えるのは英小文字、数字、ハイフンだけです。",
    empty: "いつ使うかと何をするかを書いてください。",
    taken: "同じ名前のスキルがすでに Phoenix にあります。",
    gone: "もうそこにありません。もう一度試してください。",
    too_large: "大きすぎます。200 ファイル、5 MB までです。",
    link: "別の場所へのリンクか、受け付けられないファイル名が含まれています。",
    hidden_text: "見えない文字が含まれています。エージェントは読みますが、あなたには見えません。",
    unreachable:
      "一部のファイルをダウンロードできませんでした。接続を確認してもう一度試してください。",
    unwritable: "ディスクに書き込めませんでした。",
  },
  aramaSorunu: {
    no_words: "検索する言葉を入力してください。",
    no_answer: "GitHub から応答がありません。接続を確認してもう一度試してください。",
    too_many: "GitHub の検索回数には 1 分ごとの上限があります。1 分後にもう一度試してください。",
  },
  hazir: {
    "clean-code": {
      ad: "きれいなコード",
      anlatim: "コードを書くときの名前、小さな部品、触らない場所",
    },
    "tests-first": { ad: "まずテスト", anlatim: "機能や修正の前に、失敗するテストを書かせます" },
    "find-the-cause": { ad: "原因を見つける", anlatim: "何かを変える前に、根本の原因を探させます" },
    "review-a-change": {
      ad: "変更をレビュー",
      anlatim: "変更を何度かに分けて、根拠とともに確認させます",
    },
    "plan-first": {
      ad: "まず計画",
      anlatim: "大きな作業の前に、確認できる手順の短い計画を書かせます",
    },
    "release-notes": { ad: "リリースノート", anlatim: "変更を利用者の目線で書かせます" },
    blender: { ad: "Blender", anlatim: "Blender でモデル、シーン、レンダリングを作らせます" },
    unity: {
      ad: "Unity",
      anlatim: "Unity プロジェクトでスクリプト、シーン、テスト、ビルドを作らせます",
    },
    unreal: {
      ad: "Unreal Engine",
      anlatim: "Unreal Engine プロジェクトでレベル、オブジェクト、C++ を作らせます",
    },
  },
};
