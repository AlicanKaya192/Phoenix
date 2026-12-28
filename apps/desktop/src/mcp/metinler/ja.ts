import type { McpMetinleri } from "./tr";

export const ja: McpMetinleri = {
  sunucular: "サーバー",
  ozet: (n, acik) => `${n} 個のサーバー · ${acik} 個がオン`,
  iceAktar: "インポート",
  sunucuEkle: "サーバーを追加",
  sutunSunucu: "サーバー",
  sutunDurum: "状態",
  sutunDeneme: "最後の試行",
  sutunEylem: "試す、オンまたはオフにする",
  onayli: "承認済み",
  onaysiz: "未承認",
  denenmedi: "未試行",
  denenemez: "試せません",
  cevapYok: (zaman) => `応答なし · ${zaman}`,
  aracSayisi: (n, zaman) => `${n} 個のツール · ${zaman}`,
  dene: "試す",
  deneAdi: (ad) => `${ad}: 試す`,
  duzenleAdi: (ad) => `${ad}: 編集`,
  degisti: "コマンドが変わりました。もう一度承認するまで実行されません。",
  inceleVeOnayla: "確認して承認",
  degerYok: (adlar) => `値が未入力です: ${adlar}。入力するまでオンになりません。`,
  degeriGir: "値を入力",
  bos: "サーバーはまだありません",
  bosAciklama: "追加またはインポートするまで、何も実行されず、設定ファイルも読み込まれません。",

  hesapBagla: "アカウントを接続",
  hesapBasligi: (ad) => `${ad} のアカウント`,
  baglaAdi: (ad) => `${ad} のアカウントを接続`,
  bagla: "接続",
  hesapAciklama:
    "サービス自身のログインページがブラウザで開きます。Phoenix がパスワードを見ることはありません。受け取ったキーはこのコンピューターのキーチェーンに保存され、エージェントには伝えられません。",
  hesapRiski:
    "エージェントがツールに渡した内容はそのサービスに送られ、アカウントでできることをエージェントが求める場合があります。すべてのツール呼び出しは許可ルールを通ります。",
  baskaHizmet: "ほかのサービスの MCP アドレス",
  girisBekleniyor: (ad) =>
    `ブラウザで開いた ${ad} のページでログインして許可してください。終わるとこのウィンドウは自動で閉じます。`,
  sayfayiAc: "ページをもう一度開く",
  sayfadaDonus: "Phoenix に戻って、このタブを閉じてかまいません。",
  hesapBagli: "アカウント接続済み",
  baglantiyiKes: "接続を解除",
  baglantiyiKesAdi: (ad) => `${ad}: アカウントの接続を解除`,
  hesapBitti: "アカウントのログインが切れました。もう一度接続するまでエージェントは使えません。",
  yenidenBagla: "もう一度接続",

  neredeDurur: "書き込み先",
  tanimlar: "サーバーの一覧",
  tanimlarAciklama:
    "Phoenix の暗号化された記録に保存します。CLI 自身の設定ファイルには触れません。",
  sirlar: "環境変数の秘密情報",
  sirlarAciklama: "システムのキーチェーンに保存。画面では伏せ、記録には残しません。",
  herZamanAcik: "常にオン",
  not: "サーバーのツール呼び出しはすべて許可ルールを通ります。エージェントはこの一覧を変更できません。コマンド、引数、変数名が変わると、サーバーには改めて承認が必要です。",
  sonrakiOturum: "一覧の変更は新しいセッションから有効です。実行中のセッションには影響しません。",
  kimlereVerilir:
    "オンのサーバーは Claude、Codex、Gemini のセッションで使えます。ヘッダーの値が必要なアドレスは Claude だけに渡します。ほかのエージェントには値そのものを伝える必要があるためです。",

  duzenleBaslik: (ad) => `${ad} を編集`,
  ad: "名前",
  ajan: "エージェント",
  yalnizcaClaude: "Claude のみ",
  komutYaDaAdres: "コマンドまたはアドレス",
  komutYardimi:
    "コマンドはシェルを通りません。~、$、| はそのまま渡されます。空白を含む引数は引用符で囲んでください。",
  degiskenler: "環境変数",
  basliklar: "ヘッダー",
  degiskenAdi: (sira) => `変数 ${sira} の名前`,
  degiskenDegeri: (sira) => `変数 ${sira} の値`,
  kayitliDeger: "保存済み。入力すると置き換え",
  degiskenEkle: "変数を追加",
  baslikEkle: "ヘッダーを追加",
  degiskeniCikar: (sira) => `変数 ${sira} を外す`,
  degerYardimi: "値はシステムのキーチェーンに書き込まれます。保存後はここにも表示されません。",
  tirnakAcik: "引用符が閉じられていません。",
  onayDusecek:
    "保存すると承認が取り消され、サーバーはオフになります。オンにするときに改めて確認します。",
  ekle: "追加",
  kaydet: "保存",
  kaldir: "削除",
  kaldirOnay: "値ごと削除",
  kaldirAdi: (ad) => `削除: ${ad}`,
  kaldirBasligi: (ad) => `${ad} を削除しますか？`,
  kaldirAciklama:
    "つないだアカウントと Phoenix が保存している値も削除されます。エージェントは使えなくなりますが、もう一度追加できます。",
  iptal: "キャンセル",
  kapat: "閉じる",

  onayBasligi: (ad) => `${ad} をオンにしますか？`,
  onayKomut:
    "オンの間、新しいセッションは、このコンピューターであなたのアカウントとしてこのコマンドを実行します:",
  onayAdres: "オンの間、新しいセッションはこのアドレスに接続します:",
  onayRiskKomut:
    "プログラムはあなたのファイルやネットワークにアクセスできます。Phoenix はツール呼び出しを確認しますが、プログラム自体は監視できません。",
  onayRiskAdres: "エージェントがツールに渡した内容は、このアドレスに送られます。",
  ortam: "変数",
  gonderilenBasliklar: "ヘッダー",
  anahtarliktan: "値はキーチェーンから",
  onaylaVeAc: "承認してオンにする",

  deneBasligi: (ad) => `${ad} を試す`,
  deneMetni: "このコマンドを今、このコンピューターであなたのアカウントとして実行します:",
  deneRiski:
    "実行中、サーバーはあなたのファイルやネットワークにアクセスできます。ツールの一覧を受け取ったら終了させます。",
  calistir: "実行",
  calisiyor: "実行中…",
  araclar: (n) => `${n} 個のツール`,
  dahasiVar: "一覧には続きがあります。最初の部分だけを表示しています。",
  aracYok: "サーバーは応答しましたが、ツールがありません。",
  aracNotu: "名前と説明はサーバーが書いたものです。",

  iceAktarBasligi: "サーバーをインポート",
  okunuyor: "ファイルを読み込んでいます…",
  dosyaYok: "ファイルがありません。",
  dosyaOkunamadi: "ファイルを読み込めませんでした。",
  dosyadaSunucuYok: "ファイルにサーバーがありません。",
  zatenEkli: "追加済み",
  okunamayanTanim: "Phoenix が対応していない設定を使っています（$NAME、sse、サインインなど）。",
  aktarinca: "インポートすると",
  aktarmaKurallari: [
    "サーバーはオフ、未承認の状態で追加されます",
    "実行前にコマンド全体を表示します",
    "変数の値はキーチェーンにコピーされます",
    "元のファイルは変わりません",
  ],
  aktar: (n) => `インポート (${n})`,

  acilamadi: (adlar) =>
    `開けなかった MCP サーバー: ${adlar}。セッションはそのツールなしで続きます。`,
  denetim: (n) => (n === 0 ? "オンの MCP サーバーはありません" : `オンの MCP サーバー: ${n}`),
  ret: {
    unknown: "このサーバーはもう一覧にありません。",
    name_invalid:
      "名前は 32 文字までです。使えるのは英字、数字、ハイフン、連続しないアンダースコアです。",
    name_reserved: "この名前は予約されています。「phoenix」で始まらない名前にしてください。",
    name_taken: "同じ名前のサーバーがすでにあります。",
    command_missing: "コマンドまたはアドレスを入力してください。",
    command_not_absolute:
      "プログラムは名前だけ（npx など）か、完全なパスで指定してください。フォルダーからの相対パスでは、プロジェクト内の別のプログラムが動くおそれがあります。",
    text_invalid: "コマンドが長すぎるか、改行または見えない文字が含まれています。",
    secret_in_text:
      "コマンドまたはアドレスにパスワードやキーが含まれているようです。そこでは誰でも見られます。変数として入力してください。",
    address_not_allowed:
      "追加できるのは https:// または http://127.0.0.1 で始まるアドレスだけです。ユーザー名とパスワードは含められません。",
    not_what_was_seen:
      "見ている間にサーバーが変わりました。もう一度確認してからやり直してください。",
    vault_failed: "システムのキーチェーンが値を受け付けないか、返しませんでした。",
    sign_in_not_offered: "このアドレスはアカウントでのログインに対応していません。",
    sign_in_needs_registration:
      "このサービスは事前に登録されたアプリだけを受け付けるため、ここからは接続できません。",
    sign_in_unreachable: "サービスにつながりませんでした。接続を確認してもう一度お試しください。",
    sign_in_not_safe:
      "このアドレスのログイン情報に食い違いがあります。安全でないため接続しませんでした。",
    sign_in_refused: "ログインが許可されませんでした。",
    sign_in_timed_out: "10 分以内にログインが終わりませんでした。もう一度お試しください。",
    sign_in_given_up: "ログインを取りやめました。",
  },
  retAdli: {
    variable_invalid: (ad) => `「${ad}」は変数やヘッダーの名前に使えません。`,
    variable_repeated: (ad) => `「${ad}」が二つあります。`,
    value_invalid: (ad) => `「${ad}」の値が長すぎるか、使えない文字が含まれています。`,
    value_missing: (ad) => `「${ad}」の値がありません。値がないとサーバーは開きません。`,
  },
  deneme: {
    program_not_found:
      "プログラムが見つかりません。インストールされているか、名前が正しいか確認してください。",
    argument_not_safe: (parametre) =>
      `このプログラムは Windows のスクリプト（.cmd または .bat）で、引数「${parametre}」を安全に渡せません。実行しませんでした。`,
    not_started: "サーバーを起動できませんでした。",
    ended: (kod) =>
      kod === null
        ? "サーバーは応答せずに終了しました。"
        : `サーバーは応答せずに終了しました（終了コード ${kod}）。`,
    timed_out: "サーバーが 1 分以内に応答しなかったため、終了させました。",
    too_much_output: "サーバーの出力が多すぎたため、終了させました。",
    not_understood: "MCP サーバーの応答ではありません。",
    address_not_tried: "アドレスのサーバーはここでは試せません。",
  },
};
