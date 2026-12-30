import type { YedekMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("ja");

export const ja: YedekMetinleri = {
  goruntuler: "スナップショット",
  sonYedek: (zaman) => `最後のバックアップ：${zaman}`,
  yedekYok: "バックアップはまだありません",
  toplam: (sayi, boyut) => `バックアップ ${s(sayi)} 件、${boyut}`,
  oturum: (sayi) => `セッション ${s(sayi)} 件`,
  simdiYedekle: "今すぐバックアップ",
  yedekleniyor: "バックアップ中…",
  bakiliyor: "バックアップを確認しています…",
  yenidenDene: "再試行",
  bos: "フォルダーを選んで「今すぐバックアップ」を押すと、ここに表示されます。",
  temiz: "問題なし",
  taramaTemiz: "秘密情報は見つかりませんでした",
  taranmadi: "未検査",
  taramaKapaliydi: "秘密情報の検査をオフにして作成",
  sifresiz: "暗号化なし",
  yazilmadi: "未作成",
  yazilmadiNeden: (yer) => `作成しませんでした · 秘密情報が ${s(yer)} か所にあります`,
  acilmiyor: "開けません",
  oncekiDurum: "復元前の状態",
  bulguyuGor: "場所を見る",
  geriYukle: "復元",

  hedefGrubu: "バックアップ先",
  klasor: "フォルダー",
  klasorAciklama:
    "バックアップはここにだけ書き込みます。古いものを Phoenix が消すことはありません。",
  klasorYok: "未選択です。フォルダーを選ぶまで何も書き込みません。",
  klasorSec: "フォルダーを選ぶ",
  klasoruDegistir: (yol) => `フォルダーを変更：${yol}`,
  uzakGonder: "リモートリポジトリにも送る",
  uzakAciklama:
    "新しく作った暗号化バックアップを、選んだ Git リポジトリにも送ります。上書きは一切しません。",
  uzakUyari: "オンにすると、暗号化したバックアップが毎回このパソコンの外に出ます。",
  depoAdresi: "リポジトリのアドレス",
  depoAciklama:
    "https:// または SSH のアドレス。サインインはこのパソコンの git が行います。パスワードは書かないでください。",
  adresiKaydet: "アドレスを保存",
  sonGonderim: (zaman: string) => `最後の送信: ${zaman}。`,
  adresSorunu: {
    not_an_address:
      "リポジトリのアドレスではありません。https://… または git@…:… の形で書いてください。",
    holds_sign_in:
      "アドレスにユーザー名かパスワードが含まれています。取り除いてください。サインインは git が行います。",
  },
  gonderimSorunu: {
    off: "送信がオフか、リポジトリのアドレスがありません。",
    gone: "バックアップはもうありません。",
    unencrypted:
      "暗号化していないバックアップは外に送りません。暗号化をオンにして、もう一度バックアップしてください。",
    no_git: "このパソコンに git が見つかりません。",
    not_taken:
      "リポジトリが応答しないか、バックアップを受け取りませんでした。アドレス、git のサインイン、リポジトリのファイルサイズ上限を確認してください。",
  },
  gonderiliyor: "リポジトリに送信中…",
  gonderildi: (dal: string) => `バックアップを書き込み、リポジトリに送りました: ${dal}`,
  gonderilemedi: "バックアップは書き込みましたが、送信できませんでした",
  adresKaydedilemedi: "リポジトリのアドレスを保存できませんでした",

  koruma: "保護",
  sirTaramasi: "秘密情報の検査",
  sirAciklama:
    "秘密情報が見つかったバックアップは書き込みません。場所は表示しますが、内容は表示しません。",
  sifreleme: "暗号化",
  sifrelemeAciklama:
    "バックアップを開けるのはこのパソコンの鍵だけです。オフにすると、ファイルを持つ人は誰でも読めます。",
  baskaBilgisayar: "別のパソコンでの復元",
  baskaAciklama:
    "鍵を書き出して、バックアップとは別に保管してください。復元にはバックアップのフォルダーとこの鍵が必要です。",
  anahtarAktar: "鍵を書き出す",
  aktarildi: (zaman) => `最後の書き出し：${zaman}。`,

  icerik: "バックアップの中身",
  girenler: "含まれるもの",
  girenListesi: [
    "すべてのセッションの記録",
    "設定と許可のルール",
    "エージェントと自分で書いたルール",
  ],
  girmeyenler: "含まれないもの",
  girmeyenListesi: [
    "鍵の保管場所にある値と CLI のログインファイル",
    "プロジェクトのファイルとチェックポイント",
    "Vault のノート：専用のフォルダーにあるので別にバックアップしてください",
    "言語、外観、ショートカットの選択、背景画像、着信音",
  ],

  yer: {
    missing:
      "フォルダーが見つかりません。USB メモリーにある場合は差し込むか、別のフォルダーを選んでください。",
    phoenix_data:
      "Phoenix 自身のフォルダーです。記録が壊れるとバックアップも失われます。別の場所を選んでください。",
    git_folder:
      "プロジェクトの .git フォルダーの中には書き込みません。別のフォルダーを選んでください。",
    vault: "Vault の中です。ここにはノートだけを置きます。別のフォルダーを選んでください。",
    holds_key:
      "このフォルダーには書き出した鍵があります。バックアップと鍵を同じ場所に置かないでください。",
    holds_backups: "このフォルダーにはバックアップがあります。鍵を同じ場所には書き込みません。",
    project:
      "このプロジェクトではエージェントが作業していて、鍵を読める可能性があります。別のフォルダーを選んでください。",
    unwritable: "フォルダーに書き込めませんでした。空きがないか、書き込み禁止の可能性があります。",
  },
  sorun: {
    gone: "バックアップまたはそのフォルダーがなくなっています。",
    other_key: "この鍵ではバックアップを開けません。別の鍵で作られたか、ファイルが変わっています。",
    not_a_key_file: "選んだファイルは Phoenix の鍵ではありません。",
    newer: "新しい Phoenix で作られています。先に Phoenix を更新してください。",
    damaged: "ファイルが壊れているか、後から変更されています。復元しません。",
  },
  parca: {
    permissions: "許可の設定",
    kept_answers: "保存された許可",
    agent_limits: "同時に動くエージェント",
    agents: "エージェント",
    guidelines: "ルール",
    workspace: "セッションの設定",
    local_models: "ローカルモデル",
    model_routing: "モデル選択のルール",
    mcp_servers: "MCP サーバー",
    routines: "予約タスク",
    vault: "Vault の設定",
    memory: "メモリー",
    session_list: "セッションの一覧",
    task_boards: "タスクボードのカード",
    rooms: "ルームのメッセージとメモ",
    other: "その他の設定",
  },
  kapanan: {
    shell_commands: () => "確認なしでのシェルコマンドの実行",
    file_changes: () => "確認なしでのファイルの変更",
    codex: () => "ゆるめた Codex の許可",
    allow_rules: (sayi) => `許可するコマンドルール ${s(sayi)} 件`,
    keeping_answers: () => "許可カードからのルールの保存",
    computer: () => "エージェントによるコンピューターの使用",
    secret_files: () => "鍵やパスワードのファイルを確認なしで読むこと",
    kept_closed: (sayi) => `エージェントに開いた禁止事項${s(sayi)}件`,
    spoken_harm: () => "声で頼まれた元に戻せない操作を確認なしで行うこと",
    spoken_search: () => "音声チャットのウェブ検索で自分のフックを飛ばすこと",
    kept_answers: (sayi) => `保存された許可 ${s(sayi)} 件`,
    agent_permissions: (sayi) => `今より広いエージェントの許可 ${s(sayi)} 件`,
    role_limits: (sayi) => `今より広いロールの上限 ${s(sayi)} 件`,
    vault_for_agents: () => "エージェントへの Vault の公開",
    memory_for_agents: () => "エージェントへのメモリーの公開",
    memories: (sayi) => `未承認のメモリー ${s(sayi)} 件`,
    rooms: (sayi) => `開いているルーム ${s(sayi)} 件`,
    moving_chats: () => "別の提供元へのチャットの移動",
    skill_suggestions: () => "エージェントによるスキルの提案",
    local_models: () => "ローカルモデルの検索と利用",
    model_routing: () => "ルールによるモデルの選択",
    mcp_servers: (sayi) => `オンだった MCP サーバー ${s(sayi)} 件`,
    routines: (sayi) => `オンだった予約タスク ${s(sayi)} 件`,
    unknown: (sayi) => `このバージョンが知らない設定 ${s(sayi)} 件`,
  },

  geriYukleBaslik: (zaman) => `復元 · ${zaman}`,
  once: "はじめに",
  yedekAlinir: "今の状態をバックアップします",
  silinmez: "ファイルは削除しません",
  degisecekler: "変わるもの",
  eklenir: (sayi) => `${s(sayi)} 件のセッションが加わります`,
  cikar: (sayi) =>
    `${s(sayi)} 件のセッションが一覧から外れます（はじめに作るバックアップに残ります）`,
  oturumlar: "セッション",
  degisir: "変わります",
  degismez: "セッションと設定は変わりません。",
  kapaliGelecekler: "オフで戻るもの · もう一度オンにするまで働きません",
  kapali: "オフ",
  yedekBilgisi: (surum, oturumlar) => `Phoenix ${surum} で作成、${oturumlar}`,
  yedegeBakiliyor: "バックアップ全体を検査しています…",
  yenidenBaslar: "Phoenix が再起動し、バックアップの状態で開きます。",
  geriYukleniyor: "準備中…",
  anahtarGerek:
    "このバックアップは別の鍵で作られています。そのパソコンで書き出した鍵のファイルを選んでください。",
  anahtarSec: "鍵のファイルを選ぶ",
  mesgul: "エージェントが作業中です。終わるか停止してから、もう一度お試しください。",
  degisti:
    "その間にバックアップか設定が変わりました。今の変更内容を見て、もう一度確認してください。",
  saklanamadi: "今の状態をバックアップできなかったため、何も復元していません。",
  iptal: "キャンセル",
  kapat: "閉じる",

  hazir: "復元の準備ができました",
  hazirAciklama:
    "Phoenix を再起動すると反映されます。それまでに書かれたものは復元後の記録に入りません。",
  yenidenBaslat: "再起動",
  baslatilamadi:
    "Phoenix を再起動できませんでした。トレイのアイコンから終了して、もう一度開いてください。",

  bulguBaslik: "バックアップを作成しませんでした",
  bulguAciklama:
    "記録に鍵やパスワードのような文字列があります。場所は下に示しますが、内容は表示しません。",
  bulgular: "見つかった場所",
  olay: (sira) => `${s(sira)} 番目のイベント`,
  adsiz: "無題のセッション",
  ayar: "設定",
  bulguDaha: (sayi) => `ほか ${s(sayi)} か所`,
  neYapmali: "できること",
  gercekse: "本物の鍵なら、発行元で新しいものに替えてください。",
  gizleAciklama:
    "隠してバックアップすると、その部分はバックアップの中で点になります。Phoenix の記録は変わりません。",
  gizleyerek: "隠してバックアップ",
  gizleyerekGeri: "隠してバックアップし、復元",

  anahtarUyari:
    "このファイルはバックアップの鍵です。これとバックアップを手に入れた人は、すべてのセッションを読めます。",
  anahtarNerede: "別の USB メモリーなど、バックアップとは別の場所に保管してください。",
  anahtarBesideDegil: "バックアップのあるフォルダーには書き込みません",
  anahtarGosterilmez: "鍵の値はどの画面にも表示しません",
  anahtarYaz: "フォルダーを選んで書き込む",
  anahtarYazildi: (dosya) => `鍵を書き込みました：${dosya}`,

  okunamadi: "バックアップを読み込めませんでした",
  yedeklenemedi: "バックアップできませんでした",
  ozenDegismedi: "この設定は変更されませんでした",
  klasorOlmaz: "このフォルダーは使えません",
  geriYuklenemedi: "復元できませんでした",
  anahtarYazilamadi: "鍵を書き込みませんでした",
  yazildi: (dosya) => `バックアップを作成しました：${dosya}`,
};
