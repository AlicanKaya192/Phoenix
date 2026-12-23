import type { BirlestirmeMetinleri } from "./tr";

export const ja: BirlestirmeMetinleri = {
  bolum: "ファイルタブの表示",
  degisiklikler: "変更",
  baslik: "マージキュー",
  alt: "ブランチをまとめて試します",

  hazirDal: (n) => `マージできるブランチ ${n} 件`,
  kuyruktaDal: (n) => `キューのブランチ ${n} 件`,
  kuyrukKapali: "キューはオフ",
  test: "テスト:",
  bulunanaKadar: (hedef) => `問題のブランチが見つかるまで ${hedef} は変わりません`,
  onayindaDegisir: (hedef) => `${hedef} はあなたが承認したときだけ変わります`,
  onayBekliyor: (hedef) => `${hedef} はあなたの承認を待っています`,

  acik: "オン",
  kapali: "オフ",
  politika: "ポリシーによりマージキューはオフです。",
  seninKomutun: "あなたが書いたコマンド",
  enCok: (dakika) => `最長 ${dakika} 分`,
  degistir: "変更",
  dene: "試す",
  durdur: "停止",
  durduruluyor: "停止しています…",

  dal: "ブランチ",
  ajan: "エージェント",
  deneme: "試行",
  durum: "状態",
  durumlar: {
    ready: "準備完了",
    waiting: "待機中",
    trying: "試行中",
    passed: "成功",
    culprit: "失敗の原因",
    conflicted: "競合",
    not_together: "一緒だと失敗",
    nothing: "新しい内容なし",
    missing: "ブランチがありません",
  },
  kuyrugaKoy: "キューに追加",
  kuyrugaKoyDal: (dal) => `キューに追加: ${dal}`,
  cikar: "外す",
  cikarDal: (dal) => `キューから外す: ${dal}`,
  hedefleCakisan: (hedef) => `${hedef} と競合するファイル:`,
  oncekilerleCakisan: "キュー内の前のブランチと競合するファイル:",
  ortakGecmisYok: (hedef) => `このブランチは ${hedef} と共通の履歴がないため、マージできません。`,
  cakismaNotu: "競合が自動で解決されることはありません。",
  dalYok: "メインブランチにないコミットを持つブランチはほかにありません。",
  dahaVar: (n) => `ほか ${n} 件`,
  kapaliNotu: "キューがオフの間は、ブランチを手作業でマージします。",
  bosNotu: "キューは空です。試したいブランチを追加してください。",

  agac: (no) => `試行 ${no} · 失敗したまとまりは半分に分けます`,
  dalSayisi: (n) => `ブランチ ${n} 件`,
  tekBasina: (hedef) => `${hedef} のみ`,
  sonDeneme: "最後の試行",
  sonuclar: {
    running: "実行中",
    passed: "成功",
    failed: "失敗",
    timed_out: "時間切れ",
    stopped: "停止",
    interrupted: "中断",
    not_started: "実行できません",
  },
  bulgular: {
    split: "半分に分割",
    culprit: "問題のブランチ",
    not_together: "一緒だと失敗",
  },
  sure: (saniye) => `${saniye} 秒`,

  cikti: (ad) => `テスト出力 · ${ad}`,
  ciktiYok: "コマンドは何も出力しませんでした。",
  ciktiKesik: "出力の末尾だけを表示しています。",
  bolundu: (ad) => `どのブランチが原因かはまだ不明です。${ad} を半分に分けました。`,
  suclu: (dal) => `${dal} は単独でも失敗するため、キューから外しました。`,
  birlikte:
    "ブランチは 1 つずつなら成功しますが、一緒だと失敗します。特定のブランチのせいにはしていません。1 つ外してもう一度試してください。",

  anaDal: "メインブランチ",
  degismedi: "変更なし",
  araniyor: "変更なし · 問題のブランチを探しています",
  onayBekleniyor: "承認待ち",
  birlesti: "マージ済み",
  sonBirlestirme: (an) => `最後のマージ：${an}`,
  oncekiCommit: (commit) => `その前のコミット: ${commit}`,
  anaDalNotu:
    "メインブランチに書き込むマージには毎回あなたの承認が必要です。テストコマンドはあなたが指定します。",
  incele: "確認してマージ",
  bitisler: {
    nothing_left: "マージできるブランチは残っていません。",
    target_fails:
      "ブランチがなくてもコマンドが失敗するため、どのブランチも原因とはしていません。先にコマンドかメインブランチを直してください。",
    stopped: "試行を停止しました。",
    interrupted:
      "Phoenix が閉じられたため、試行が中断しました。自動では再開しません。もう一度試してください。",
    broken: "試行できませんでした。git またはコマンドを起動できません。",
  },
  eskidi:
    "メインブランチかブランチのどれかが進んだため、この試行はもう承認できません。もう一度試してください。",
  kalanKlasorler: "削除していない試行フォルダー。ほかに保存されていないものが入っています:",

  okunuyor: "キューを読み込んでいます…",
  okunamadi: "キューを読み込めませんでした。数秒後にもう一度試します。",
  projeYok: "マージキューを使うには、先にプロジェクトのフォルダーを選んでください。",
  depoDegil:
    "このフォルダーはコミットのある git リポジトリではありません。ここではマージキューを使えません。",

  kur: {
    ac: "マージキューをオンにする",
    ayarla: "マージキューの設定",
    aciklama:
      "キューは、待機中のブランチを Phoenix の別フォルダーでマージし、そこでテストコマンドを実行します。メインブランチに書き込む前に、もう一度承認を求めます。",
    uyari:
      "このコマンドは、エージェントが書いたコードをこのコンピューターであなたの権限で実行します。",
    komut: "テストコマンド",
    komutNotu:
      "コマンドはあなたが書きます。キューが変更したり推測したりすることはありません。毎回きれいなフォルダーから始まるので、インストールが必要ならコマンドに含めてください。",
    sure: "最長の実行時間（分）",
    anaDal: "メインブランチ",
    bunuKullan: (dal) => `代わりに使う: ${dal}`,
    dalsiz:
      "プロジェクトのフォルダーでブランチが開かれていません。先にメインブランチを開いてください。",
    onay: "オンにする",
    kaydet: "保存",
  },
  onay: {
    baslik: "メインブランチにマージしますか?",
    ozet: (hedef, n) => `${hedef} ← ブランチ ${n} 件`,
    gecti: (komut) => `${komut} 成功`,
    simdiki: (hedef, commit) => `${hedef} は現在コミット ${commit} です。`,
    cikarildi: (dal) => `${dal} は含まれません。`,
    onaylamazsan: (hedef) => `承認しなければ ${hedef} は変わりません。ブランチは削除されません。`,
    birlestir: "マージ",
    birlestiriliyor: "マージしています…",
  },
  iptal: "キャンセル",
  kapat: "閉じる",

  redler: {
    locked_by_policy: "このコンピューターのポリシーファイルはマージキューを許可していません。",
    not_a_repository: "このフォルダーは git リポジトリではありません。",
    off: "マージキューはオフです。",
    invalid_command:
      "コマンドは空でない 1 行で、1000 文字以内、見えない文字を含まないようにしてください。",
    invalid_limit: "時間は 1 分から 240 分の間で指定してください。",
    unknown_branch: "このブランチはもうないか、キューに追加できません。",
    empty: "キューは空です。",
    full: "キューがいっぱいです。入るブランチは 20 件までです。",
    running: "試行中はできません。先に停止してください。",
    not_what_was_seen:
      "表示された内容が変わったため、何も実行していません。もう一度確認してください。",
    moved: "メインブランチかブランチのどれかが進んだため、承認は無効です。もう一度試してください。",
    unfinished:
      "プロジェクトのフォルダーに、終わっていないマージか rebase があります。先に完了するか取り消してください。",
    agent_working:
      "プロジェクトのフォルダーでエージェントが作業中です。ターンが終わってからもう一度試してください。",
  },
  kaydedilmemis: (n) =>
    `マージしていません。プロジェクトのフォルダーに未保存のファイルが ${n} 件あります。先にコミットするか移動してください:`,
  baskaYerde: (yol) => `マージしていません。メインブランチが別のフォルダーで開かれています: ${yol}`,
  yapilamadi: (neden) => `実行できませんでした: ${neden}`,

  denetim: (n) => (n === 0 ? "マージキューはオフ" : `マージキューは ${n} 件のプロジェクトでオン`),
};
