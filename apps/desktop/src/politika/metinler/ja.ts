import type { PolitikaMetinleri } from "./tr";

export const ja: PolitikaMetinleri = {
  etkin: "ポリシーファイルが有効です",
  etkinAciklama:
    "ロックされた設定は、画面からもエージェントからもスマートフォンからも緩められません。",
  okunamadi: "ポリシーファイルを読めませんでした",
  okunamadiAciklama:
    "Phoenix は最も厳しい初期値で開きました。ファイルが直るまで、これらの設定はロックされます。",
  yenidenOku: "もう一度読む",
  satir: (sayi) => `${sayi} 行目`,
  sorunlar: {
    place_unknown: "ファイルの場所をシステムから取得できません",
    not_a_file: "ファイルではなく、フォルダーかリンクがあります",
    too_large: "ファイルが大きすぎます",
    unreadable: "システムがファイルの読み取りを許可しませんでした",
    not_text: "ファイルが UTF-8 のテキストではありません",
    syntax: "JSON の書き方に誤りがあります",
    version_unknown: "バージョン番号がないか、不明です",
    key_unknown: "不明なキーがあります",
    key_repeated: "同じキーが二度書かれています",
    value_unknown: "不明な値があります",
  },

  enSiki: "最も厳しい初期値です。",
  enYuksekMod: (ad) => `ポリシーにより、モードは「${ad}」までです。`,
  enCok: (ad) => `ポリシーで選べるのは「${ad}」までです。`,
  izinVermez: (ad) => `ポリシーは「${ad}」を許可していません。`,
  yalnizBunlar: "ポリシーが許可するのはこれらの提供元だけです。",
  hicbiri: "ポリシーはどの提供元も許可していません。",
  kapatir: {
    mcp: "ポリシーにより MCP サーバーはオフです。",
    tasima: "ポリシーにより、別のエージェントがチャットを引き継ぐことはできません。",
    vault: "ポリシーにより vault はエージェントに閉じられています。",
    kayit: "ポリシーにより許可の保存はオフです。",
    yerel: "ポリシーはローカルモデルを許可していません。",
    uzak: "ポリシーによりリモートアクセスはオフです。",
    tetikleyici: "ポリシーによりトリガーはオフです。",
    rutin: "ポリシーによりルーチンはオフです。",
    eklenti: "ポリシーによりプラグインはオフです。",
    bilgisayar: "ポリシーによりコンピューターの使用はオフです。",
  },
  izinVerir: "ポリシーで許可されています。",
  izinVerirMcp: "ポリシーで許可されています。動くのは承認済みのサーバーだけです。",

  izinliSaglayicilar: "許可された提供元",
  yuzeyler: "ポリシーの対象",
  uzakErisim: "リモートアクセス",
  rutinler: "ルーチン",
  sohbetTasima: "別のエージェントで続ける",
  vaultAjanlara: "エージェントへの vault の公開",
  not: "ポリシーを変えられるのはファイルを編集する人だけです。Phoenix はこのファイルに書き込まず、これを指定したエージェントの呼び出しを拒否します。",

  ajanDurumu: "ポリシーで許可されていません",
  ajanBaslik: (urun) => `${urun} は使えません`,
  ajanAciklama: "このコンピューターのポリシーファイルは、この提供元を許可していません。",
  reddedildi: "このコンピューターのポリシーファイルで許可されていません。",

  denetim: {
    yok: "ポリシーファイルはありません",
    yokAyrinti: "設定を決めるのはあなただけです",
    etkinAyrinti: "設定の上限を決めています",
    bozukAyrinti: "最も厳しい初期値が適用されています",
    korunuyor: "このアカウントではポリシーファイルを変更できません",
    korunmuyor: "このアカウントでポリシーファイルを変更できます",
    korunmuyorAyrinti:
      "エージェントも同じアカウントで動きます。Phoenix は隠されたパスを見抜けないため、ファイルを本当に守るのは OS のアクセス権です",
    bakilamadi: "ポリシーファイルのアクセス権を確認できませんでした",
  },
};
