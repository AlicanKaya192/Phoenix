import type { EklentiMetinleri } from "./tr";

export const ja: EklentiMetinleri = {
  baslik: "インストール済みのプラグイン",
  ozet: (sayi, acik) => `プラグイン ${sayi} 件 · オン ${acik} 件`,
  denetim: (sayi) => (sayi === 0 ? "オンのプラグインはありません" : `オンのプラグイン: ${sayi}`),
  okunuyor: "プラグインを読み込んでいます…",
  okunamadi: "プラグインを読み込めませんでした。",
  yenidenDene: "再試行",
  olmadi: "Phoenix は実行できませんでした。もう一度お試しください。",
  mcpyeGit: "MCP サーバーとアカウント",
  klasordenKur: "フォルダーからインストール",
  bos: "インストール済みのプラグインはありません",
  bosAciklama:
    "プラグインは、このコンピューターのフォルダーからインストールする小さなプログラムです。作業が終わったときに何かをしたり、エージェントにツールを渡したりします。",
  not: "プラグインは別のプログラムで、コードは Phoenix の中では動きません。エージェントがそのツールを呼び出すと、いつもどおり確認されます。",
  kaynak:
    "プラグインはこのコンピューターのフォルダーからのみインストールされます。Phoenix はダウンロードしません。最初はオフです。",
  dosya: "定義ファイル",
  ad: "名前",
  surum: "バージョン",
  yayimci: "作者",
  dosyaSayisi: "ファイル",
  dinler: "リスナー",
  arac: "ツール",
  yazan: (kim) => `作者: ${kim}`,
  secenekler: (ad) => `${ad}: オプション`,
  izinleriDegistir: "許可を変更",
  degerleriGir: "値を入力",
  kaldir: "削除",
  ajan: {
    ad: "プラグインのエージェント",
    urun: "プラグインのエージェント",
    baslik: "エージェント",
    sormayabilir: "確認なしで動く場合あり",
    aciklama:
      "持ち込まれるエージェントは他者のプログラムです。確認なしでファイルを変更したりコマンドを実行したりできます。Phoenix はエージェントが尋ねたことだけを確認し、行ったことをチャットに表示します。",
    kapali:
      "このチャットのエージェントを持ち込んだプラグインがオフか、削除されています。オンにするとチャットを続けられます。",
  },
  istekler: "求めていること",
  istek: {
    olay: (olaylar) => `通知を受ける: ${olaylar}`,
    okur: "チャットの内容を読む",
    yazar: "チャットにメッセージを書く",
    arac: "エージェントにツールを渡す",
    ajan: "独自のエージェントを持ち込む",
    site: (site) => `インターネット: ${site}`,
    deger: (ad) => `値: ${ad}`,
  },
  olaylar: {
    session_started: "チャット開始",
    turn_started: "エージェントが作業開始",
    waiting_for_you: "あなたの返答待ち",
    turn_finished: "作業完了",
    turn_failed: "作業中断",
    session_ended: "チャット終了",
  },
  izinYok: "許可していません",
  zorlanamaz: "強制できません",
  zorlanamazAciklama:
    "「強制できません」と書かれた行は、プラグイン自身の申告にすぎません。プログラムがインターネットのどこに接続するかを Phoenix は制御できません。",
  durum: {
    off: "オフ",
    ready: "オン",
    running: "動作中",
    ended: "終了",
    not_started: "起動せず",
    wrote_too_often: "停止",
    changed: "ファイル変更",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null
        ? "プログラムが自分で終了しました。"
        : `プログラムが自分で終了しました（コード ${kod}）。`,
    not_started:
      "プログラムを起動できませんでした。必要なプログラムがこのコンピューターに入っていない可能性があります。",
    wrote_too_often: "1 時間に 60 件を超えるメッセージを書いたため停止されました。",
    changed: (dosya) =>
      `ファイル「${dosya}」がインストール後に変更されています。信頼できる場合は、フォルダーから入れ直してください。`,
  },
  yenidenBaslat: "再起動",
  kur: {
    baslik: "フォルダーからプラグインをインストール",
    klasor: "フォルダー",
    sec: "フォルダーを選択",
    baska: "別のフォルダー",
    okunuyor: "フォルダーを読み込んでいます…",
    yerine: (eski) => `バージョン ${eski} と置き換わります。許可はもう一度確認されます。`,
    kapaliGelir: "最初はオフです。オンにするときに、できることを選びます。",
    kur: "インストール",
  },
  ac: {
    baslik: (ad) => `${ad} をオンにする`,
    risk: "このプログラムはあなたの権限でこのコンピューター上で動きます。ファイルを読んだり、インターネットに接続したりできます。作者を信頼できない場合はオンにしないでください。",
    izinler: "できること",
    okur: "チャットの内容を読む",
    okurAciklama: "すべてのチャットのあなたのメッセージとエージェントの返答が見えます。",
    yazar: "チャットにメッセージを書く",
    yazarAciklama:
      "書いたメッセージはエージェントを動かし、先頭にプラグイン名が付きます。エージェントはあなたの許可設定で動きます。",
    ac: "オンにする",
    kaydet: "保存",
  },
  deger: {
    baslik: (ad) => `${ad}: 値`,
    aciklama: "システムのキーチェーンに保存され、このプラグインにだけ渡されます。",
    kayitli: "保存済み",
    yok: "未入力",
    kaydet: "保存",
  },
  kaldirma: {
    baslik: (ad) => `${ad} を削除しますか?`,
    ne: "Phoenix 内のコピー、許可、保存した値が削除されます。インストール元のフォルダーには触れません。",
    kaldir: "削除",
  },
  ret: {
    unknown: "このプラグインはもう一覧にありません。",
    folder_unreadable: "フォルダーを読み込めませんでした。",
    no_plugin_file:
      "このフォルダーに phoenix-eklenti.json がありません。Phoenix のプラグインではありません。",
    made_for_newer: "このプラグインはより新しい Phoenix 向けに書かれています。",
    id_invalid:
      "プラグインの ID が適切ではありません。英字、数字、-、_ が使え、「phoenix」で始めることはできません。",
    name_taken: "同じ名前の MCP サーバーがあります。先にそちらの名前を変えてください。",
    asks_nothing: "このプラグインは何もしません。リスナーもツールもエージェントもありません。",
    too_large: "フォルダーが大きすぎます。インストールできるのは 500 MB、20,000 ファイルまでです。",
    secret_in_text:
      "定義ファイルにパスワードまたはキーがそのまま書かれています。作者は「secrets」の一覧に移す必要があります。",
    not_what_was_seen: "確認した後にフォルダーが変更されました。もう一度確認してください。",
    vault_failed: "システムのキーチェーンが値を受け付けませんでした。",
    copy_failed: "ファイルをコピーできませんでした。ディスクの空きを確認してください。",
  },
  retAyrinti: {
    file_not_understood: (neden) => `定義ファイルを理解できませんでした: ${neden}`,
    command_invalid: (komut) => `実行するプログラムが見つかりません: ${komut}`,
    value_name_invalid: (ad) => `値が適切ではありません: ${ad}`,
    link_inside: (dosya) =>
      `フォルダー内に別の場所へのリンクがあります: ${dosya}。このようなフォルダーはインストールされません。`,
    changed: (dosya) =>
      `ファイル「${dosya}」がインストール後に変更されています。フォルダーから入れ直してください。`,
    value_missing: (ad) => `先に ${ad} の値を入力してください。`,
  },
};
