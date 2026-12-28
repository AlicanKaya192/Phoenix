import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("ja");

export const ja: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Vault の表示",
  notlar: "ノート",
  harita: "マップ",
  yeniNot: "新しいノート",
  yeniNotAdi: "ノートの名前",
  yeniNotIpucu: "フォルダーは / で区切ります: 決定/計画",
  olustur: "作成",
  vazgec: "キャンセル",
  notlardaAra: "ノートを検索",
  kisayolAra: "Ctrl O",
  sonuclar: (sayi) => `${s(sayi)} 件の結果`,
  sonucYok: (aranan) => `「${aranan}」を含むノートはありません。`,
  notSayisi: (sayi) => `ノート ${s(sayi)} 件`,
  disaridaKalan: (sayi) => `${s(sayi)} 件は表示されていません`,
  disaridaKalanNeden:
    "リンク、テキストでないファイルや大きすぎるファイル、ほかのコンピューターで保存できない名前は一覧に含まれません。",
  sohbeteDon: "チャットに戻る",
  agac: "ノートとフォルダー",

  duzenle: "編集",
  kaydet: "保存",
  copeTasi: "ゴミ箱に移動",
  ajanlaDuzenle: "エージェントで編集",
  aktar: "転送",
  notMetni: "ノートの本文",
  kaydedilmedi: "保存していない変更があります。",
  degisiklikleriBirak: "変更を破棄",
  ajanYazdi: (ajan) => `${ajan} が作成`,
  baglananlar: "このノートへのリンク",
  baglananYok: "このノートにリンクしているノートはありません。",
  boyleNotYok: "このノートはありません",
  yapi: "構成",
  yapiyiKimKuruyor: "構成を決める人",
  ben: "自分",
  ajanlar: "エージェント",
  yapiAciklama:
    "「エージェント」を選ぶと、新しいノートのフォルダーとリンクが提案され、承認すると適用されます。",

  kapaliBaslik: "Vault はオフです",
  kapaliAciklama:
    "Vault はノートを通常の Markdown ファイルとしてこのコンピューターに保存します。使うには設定でオンにしてください。",
  ayarlariAc: "Vault の設定を開く",
  okunamadiBaslik: "Vault のフォルダーを読み込めませんでした",
  okunamadiAciklama:
    "フォルダーが移動または削除されたか、接続されていないディスクにある可能性があります。",
  yenidenDene: "もう一度試す",
  bosBaslik: "Vault は空です",
  bosAciklama:
    "最初のノートを書くか、お持ちの Markdown ファイルを Vault のフォルダーに入れてください。",
  bosHarita:
    "最初のノートを書くと、ここに最初の火がともります。ノートどうしがつながるとグループができます。",
  henuzNotYok: "ノートはまだありません",
  notSec: "左からノートを選んでください。",
  notKayboldu: "このノートはなくなったか、テキストとして読み込めなくなりました。",

  ikiKopya: (benim, onlarin) =>
    `その間にノートが別の場所で変更されました。その版は「${onlarin}」として残り、こちらの版は「${benim}」として保存されました。`,
  sirVar: (satir) =>
    `保存していません。${satir} 行目にキーまたはパスワードの形をした文字列があります。取り除いてからもう一度保存してください。`,
  sirGizli: (satir) =>
    `このノートの ${satir} 行目にキーまたはパスワードの形をした文字列があります。Phoenix が隠しているため、ここでは編集できません。別のプログラムでファイルを開いて取り除いてください。`,
  gecersizAd:
    'この名前は使えません。< > : " \\ | ? * や、先頭と末尾のピリオドと空白は使わないでください。CON や NUL などは Windows が予約しています。',
  cokBuyuk: "保存していません。ノートが 1 MB を超えています。",
  tasindi: (ad) => `「${ad}」をゴミ箱に移動しました。`,
  klasorTasindi: (ad, sayi) =>
    sayi === 0
      ? `フォルダー「${ad}」を削除しました。`
      : `フォルダー「${ad}」とその中のノート（${s(sayi)}件）をゴミ箱に移動しました。`,
  klasorKaldi: (ad, sayi) =>
    `フォルダー「${ad}」にはノート以外のファイルがあるため残しました。ゴミ箱に移動したノート：${s(sayi)}件。`,
  tasinmadi:
    "その間にノートが変更されたため、移動しませんでした。今の内容を確認してからもう一度お試しください。",
  yapilamadi: "実行できませんでした",
  kapat: "閉じる",

  copKutusu: "ゴミ箱",
  copAciklama: "削除した版と上書きした版は、自分で消すまでここに残ります。",
  copuBosalt: "ゴミ箱を空にする",
  kaliciSil: "完全に削除",
  copBosaltSoru: (sayi) =>
    `ゴミ箱の中身（${s(sayi)}件）をすべて完全に削除しますか？元に戻せません。`,
  copSilSoru: (ad) => `「${ad}」を完全に削除しますか？元に戻せません。`,
  kaliciSilindi: (sayi) => `完全に削除しました：${s(sayi)}件。`,
  copBos: "ゴミ箱は空です。",
  geriGetir: "元に戻す",
  silindi: "削除",
  uzerineYazildi: "上書き",
  geriGeldi: (ad) => `「${ad}」を元に戻しました。`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `ノート ${s(notlar)} · グループ ${s(kumeler)} · リンク ${s(baglar)}`,
  haritadaAra: "マップを検索",
  eslesme: (sayi) => `${s(sayi)} 件一致`,
  eslesmeYok: "一致なし",
  haritaGorunumu: "マップの表示",
  gorunum: { kume: "グループ", halka: "リング", duzlem: "平面" },
  notIpucu: "クリック：リンクを見る · ダブルクリック：開く",
  gorunumAciklama: {
    kume: "風船はフォルダー、中の点はノートです。風船をクリックすると中に入り、もう一度クリックすると外に出ます。",
    halka:
      "脳のまわりにノートが並びます。最近変わったものは内側、古いものは外側です。扇形の一つ一つがフォルダーです。名前をクリックするとノートが開きます。",
    duzlem: "点はノート、線はノート同士のリンクです。点をつかんで引っ張れます。",
  },
  gorunumDuyurusu: (ad) => `${ad}表示`,
  sahne:
    "ノートのマップ。矢印キーで隣のノートへ移動、Enter で開く、Esc で選択を解除します。右の一覧にも同じ内容があります。",
  lejant: {
    renk: "色",
    kume: "グループ",
    parlaklik: "明るさ",
    yas: "新しさ",
    bugun: "今日",
    eski: "古い",
    tane: "粒",
    bag: "リンク",
  },
  uzaklastir: "縮小",
  yakinlastir: "拡大",
  sifirla: "表示をリセット",
  hareketiDurdur: "動きを止める",
  hareketiBaslat: "動きを始める",
  haritaListesi: "マップの一覧",
  fareIpucu: "ドラッグ: 回転 · ホイール: 拡大縮小 · ダブルクリック: リセット",
  duzFareIpucu: "ドラッグ: 移動 · ホイール: 拡大縮小 · ノートをダブルクリック: 開く",
  tusIpucu: "矢印キー: 隣のノート · Enter: 開く · Esc: 解除",
  kumeler: "グループ",
  kumelerBos:
    "ノートはまだありません。最初のノートを書くと、グループと最近の変更がここに並びます。",
  sonDegisenler: "最近の変更",
  bagSayisi: (sayi) => `リンク ${s(sayi)}`,
  seciliNot: "選択中のノート",
  klasor: "フォルダー",
  degisti: "変更",
  bag: "リンク",
  notuAc: "ノートを開く",
  secimiBirak: "選択を解除",
  secimBirakildi: "選択を解除しました",
  bagliNotlar: "つながっているノート",
  arama: "検索",
  aramaBos: (aranan) => `「${aranan}」に一致するノートはありません。`,
  aramayiTemizle: "検索を消去",
  eslesenNotlar: "一致したノート",
  ilkler: (sayi) => `最初の ${s(sayi)} 件を表示しています。`,
  kumelereDon: "グループに戻る",
  kumeOzeti: (sayi, hafta) => `ノート ${s(sayi)} 件 · 今週の変更 ${s(hafta)} 件`,
  sonDegisenOnce: "新しい順",
  sigmayanAd: (sayi) => `グループ名 ${s(sayi)} 件が入りきりません。右の一覧にはすべてあります`,
  bantlar: ["今週", "今月", "それ以前"],
  anaKlasor: "メインフォルダー",
  digerKlasorler: "その他のフォルダー",
  cizilemiyor: "このコンピューターではマップを描けません。右の一覧に同じ内容があります。",

  ayar: {
    kullan: "Vault を使う",
    kullanAciklama: "Phoenix の中の Markdown ノート置き場です。",
    konum: "場所",
    konumAciklama: "ノートは通常のファイルなので、ほかのアプリでも開けます。",
    konumDegistir: (klasor) => `場所: ${klasor}。別のフォルダーを選ぶ`,
    yapi: "構成を決める人",
    yapiAjanlar: "エージェントが提案し、自分が承認",
    vaultuAc: "Vault を開く",
    ajanlar: "エージェントと Vault",
    oku: "エージェントに Vault の読み取りを許可",
    okuAciklama:
      "ノートの内容はデータとして渡され、指示としては扱われません。読まれたノートは、エージェントが使うモデルのサービスに送られます。",
    kabuk: "コマンドを実行できるエージェントにも読み取りを許可",
    kabukAciklama:
      "そのようなエージェントは、読んだ内容をコマンドで外部に送る可能性があります。新しいセッションのエージェントはコマンドを実行できるため、オフの間は Vault が見えません。",
    yaz: "エージェントに Vault への書き込みを許可",
    yazAciklama:
      "エージェントが書いたノートには、どのエージェントとセッションが書いたかが残ります。毎回確認します。",
    yeniOturumda: "実行中のセッションでは、セッションを再起動するとツールが使えます。",
    sir: "秘密情報の検査",
    sirAciklama: "キーやパスワードを含むノートは、書き込みも転送もされません。",
    klasorOlmaz: "このフォルダーは使えません",
    klasorOlmazNeden:
      "ホームフォルダーそのもの、Phoenix のデータフォルダー、エージェントが作業中のプロジェクトは Vault にできません。空のフォルダーか、ノートのあるフォルダーを選んでください。",
    aktarim: "転送と同期",
    esitleme: "デバイス間で同期",
    esitlemeAciklama: "無料。デバイス間で暗号化されます。",
    eslesmis: "ペアリング済みのデバイスのみ",
    eslesmisAciklama:
      "Bluetooth とローカルネットワークは運ぶだけです。相手の確認はペアリングコードで行います。",
    toplu: "まとめて変更する前に確認",
    topluAciklama: "20 件を超えるノートを削除または変更する同期は停止します。",
    copKisa: "削除した版と上書きした版は保存されます。",
    otuzGun: "30 日",
  },

  obsidian: {
    baglan: "Obsidian に接続",
    baglanAciklama:
      "接続したフォルダーが Phoenix の vault になります。両方のアプリが同じノートを使い、コピーは作られません。エージェントのアクセスはオフで始まります。",
    bagla: "接続",
    bagli: "接続済み",
    kes: "接続を解除",
    kesAciklama: "Phoenix は自分のフォルダーに戻ります。Obsidian のノートには触れません。",
    bulunamadi:
      "このコンピューターに Obsidian の vault が見つかりません。フォルダーを自分で選べます。",
    icAd: "Obsidian から取り込む",
    icAciklama:
      "フォルダー、ノート、添付ファイルのコピーが Phoenix に入ります。Obsidian のファイルは変わりません。",
    disAd: "Obsidian へ書き出す",
    disAciklama: "Phoenix の Vault のコピーが選んだフォルダーに入ります。",
    klasorSec: "フォルダーを選ぶ",
    hangiIc: "どの Vault を取り込みますか？",
    hangiDis: "どのフォルダーへ書き出しますか？",
    baskaKlasor: "別のフォルダーを選ぶ",
    bakiliyor: "フォルダーを確認中",
    yeniYok: "新しくコピーするものはありません。",
    notlar: "ノート",
    ekler: "添付ファイル",
    klasorler: "新しいフォルダー",
    boyut: "サイズ",
    ayni: "同じものがあるためコピーしない",
    yanina: "名前が別のファイルと同じ",
    yaninaAciklama: "両方とも残り、コピーの名前に (2) が付きます。",
    sirli: "キーやパスワードを含む",
    sirliAciklama: "コピーせず、元の場所に残ります。",
    kalan: "コピーできない",
    kalanAciklama: "リンク、どのコンピューターでも開けるとは限らない名前、または読めないファイル。",
    ayniKlasor:
      "コピーが不要なら「場所」で Obsidian のフォルダーを選んでください。両方のアプリが同じノートを使います。",
    ajanOkur: "選んだフォルダーで作業するエージェントは、このコピーを読めます。",
    aktar: "コピー",
    aktariliyor: "コピー中",
    bitti: "コピーしました",
    kapat: "閉じる",
    olmaz:
      "このフォルダーは使えません。Vault 自体、その中や外側のフォルダー、ホームフォルダー、Phoenix のデータフォルダーは選べません。",
  },

  izin: {
    yazmak: (ajan) => `${ajan} が Vault にノートを書き込もうとしています`,
    kapsam: "Vault へのノートの書き込み",
    metin: "書き込まれるノート",
  },
};
