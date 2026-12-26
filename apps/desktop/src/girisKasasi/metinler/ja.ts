import type { KasaMetinleri } from "./tr";

export const ja: KasaMetinleri = {
  baslik: "自動入力の保管庫",
  aciklama:
    "あなたが許可すると、エージェントが自分のブラウザーでログインフォームに入力します。ユーザー名とパスワードはエージェントには見えません。",
  tarayiciKapali: "エージェントのブラウザーがオフです。保管庫はそれがオンのときだけ使えます。",
  kayitlar: "ログイン情報",
  kayitYok: "ログイン情報はまだありません。",
  kapaliyken: "保管庫がオフの間は追加できません。",
  kayitEkle: "ログイン情報を追加",
  ad: "ログイン情報の名前",
  adNotu: "この名前はエージェントに見えます。",
  site: "サイト",
  kullanici: "ユーザー名",
  parola: "パスワード",
  kullaniciAdi: "ユーザー名",
  parolasi: "パスワード",
  kaydet: "保存",
  vazgec: "キャンセル",
  kaldir: "削除",
  yerelNot:
    "このパソコン上のサイトは、エージェント自身が作った可能性があります。ほかで使っているパスワードは使わないでください。",
  sonDoldurmalar: "最近の入力",
  yersiz: "不明なアドレス",
  korumalar: "保護",
  okunamadi: "保管庫を読み込めませんでした",
  degismedi: "保管庫は変わりませんでした",
  kaydiKaldir: (ad: string) => `${ad}：削除`,
  silme: {
    baslik: "ログイン情報を削除",
    metin: (ad: string) =>
      `${ad}のユーザー名とパスワードをこのパソコンから削除します。元に戻せません。`,
  },
  sonuclar: {
    filled: "入力しました（あなたが許可）",
    no_login: "入力していません：このサイトのログイン情報がありません",
    sent_elsewhere: "入力していません：フォームの送信先が別のサイトです",
  },
  koruma: [
    {
      ad: "値はこのパソコンのパスワード保管場所に置かれます",
      aciklama: "Phoenixのファイルやバックアップには書き込まれません。",
    },
    {
      ad: "エージェントには値が見えません",
      aciklama: "ページの文章、チャットの記録、スクリーンショットで隠されます。",
    },
    { ad: "毎回確認します", aciklama: "許可はその1回だけ有効です。" },
    {
      ad: "別のサイトには入力しません",
      aciklama: "ページやフォームの送信先が保存したサイトでなければ入力しません。",
    },
  ],
  uyari: {
    baslik: "自動入力の保管庫をオンにする",
    risk: "エージェントには値が見えませんが、入力したサイトには渡ります。サイト名を間違えると、パスワードがそのサイトに渡ります。",
    ac: "オンにする",
  },
  redler: {
    off: "先に保管庫をオンにしてください。",
    bad_name: "60文字以内の名前を付けてください。",
    same_name: "このサイトには同じ名前のログイン情報があります。",
    bad_place: "サイト名を入力してください（例：example.com、localhost:5173）。",
    no_value: "ユーザー名かパスワードを入力してください。",
    bad_value: "この値は長すぎるか、フォームに入力できない文字を含んでいます。",
    too_many: "保管庫がいっぱいです。先に1つ削除してください。",
    vault_failed: "このパソコンのパスワード保管場所が応答しませんでした。もう一度お試しください。",
  },
  kart: {
    kayit: "ログイン情報",
    sayfa: "ページ",
    gonderim: "送信先",
    alanlar: "入力欄",
    eslesiyor: "一致",
    sayfaninKendisi: "ページ自身が送信します",
    not: "エージェントには値が見えません。フォームは入力するだけで、送信はしません。",
  },
};
