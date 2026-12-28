import type { GuvenlikMetinleri } from "./tr";

export const ja: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "エージェントに閉じているもの",
    aciklama: "最初はすべて閉じています。開いた後も、エージェントは毎回確認します。",
    soru: "エージェントに開きますか？",
    ac: "開く",
    acikDurumu: "エージェントに開放中",
    turler: {
      terminals: {
        ad: "ターミナル",
        acarsa: "エージェントは、あなたのコマンドのルールに止められずにコマンドを実行できます。",
      },
      file_explorer: {
        ad: "エクスプローラー",
        acarsa: "エージェントは、このパソコンのどのファイルも開き、移動し、削除できます。",
      },
      system_settings: {
        ad: "システム設定",
        acarsa:
          "エージェントはWindowsの設定、レジストリ、タスクマネージャーを変更でき、Windowsからの確認も見られます。",
      },
      password_managers: {
        ad: "パスワード管理アプリ",
        acarsa: "エージェントは画面に出ているパスワードを読めます。",
      },
      other_agents: {
        ad: "ほかのAIアプリ",
        acarsa: "エージェントは、そこのエージェントにあなたの代わりに許可を出せます。",
      },
      phoenix: {
        ad: "Phoenix自身",
        acarsa:
          "エージェントは自分の許可カードを承認でき、Phoenixの設定やチャットの記録を壊せます。",
      },
      sign_in_files: {
        ad: "エージェントのログインファイル",
        acarsa: "エージェントはClaude、Codex、Geminiのアカウントのログイン情報を読めます。",
      },
      password_fields: {
        ad: "パスワード欄",
        acarsa:
          "エージェントはほかのプログラムのパスワード欄に入力できます。入力した内容はチャットの記録に残ります。",
      },
      system_keys: {
        ad: "システムのショートカット",
        acarsa:
          "エージェントはAlt+TabやCtrl+Shift+Escで、許可していないプログラムに切り替えられます。",
      },
    },
  },
  yineDeSor: "それでも確認する",
  sirDosyasi: "鍵やパスワードのファイルを読む前",
  sirDosyasiAciklama:
    ".env、.npmrc、*.pem などのファイルです。オフにすると、エージェントが確認なしで読み、その内容がモデルに送られます。",
  sesleZarar: "声で頼んだ削除、支払い、送信の前",
  sesleZararAciklama: "オフにすると、声で頼んだことは元に戻せない操作でも確認なしで実行されます。",
  sesleArama: "音声チャットでのウェブ検索",
  sesleAramaAciklama:
    "Phoenix 自体は確認しません。オフにすると、エージェントのプログラムに追加したフックも確認しなくなります。",
  kayitliIzinler: "保存された許可",
  kapaliGelir: "保存された許可 · 初期設定はオフ",
  kaydetmeyeIzinVer: "許可カードからルールを保存できるようにする",
  kaydetmeyeIzinVerAciklama: "保存されたルールに一致するコマンドは確認なしで実行されます。",
  kayitliIzin: (sayi) => `保存された許可 ${sayi} 件`,
  ornekNotu: "例: スイッチがオンのとき",
  uygulanmiyor: "スイッチがオフのため、現在は適用されません",
  kalip: "パターン",
  arac: "ツール",
  proje: "プロジェクト",
  sure: "残り時間",
  kabuk: "シェル",
  saatKaldi: (saat) => `残り ${saat} 時間`,
  dakikaKaldi: (dakika) => `残り ${dakika} 分`,
  kaldir: "削除",
  izniKaldir: (kalip) => `削除: ${kalip}`,
  kayitNotu:
    "保存された許可は、そのプロジェクト、ツール、入力パターンに限られ、期限で終わります。破壊的なコマンドの確認と禁止ルールは越えられません。",
  kayitlarOkunamadi: "保存された許可を読み込めませんでした",
  izinKaldirilamadi: "許可を削除できませんでした",

  guvenlikDenetimi: "セキュリティチェック",
  henuzDenetlenmedi: "まだチェックしていません",
  sonDenetim: (zaman) => `最終チェック: ${zaman}`,
  simdiDenetle: "今すぐチェック",
  denetlenemedi: "チェックできませんでした",
  madde: (sayi) => `${sayi} 項目`,
  uyari: (sayi) => `警告 ${sayi} 件`,
  ayarGevsetildi: (sayi) => `緩めた設定 ${sayi} 件`,
  yalnizBuBilgisayar: "コアは 127.0.0.1 だけで待ち受けています",
  baskalariErisebilir: "コアは他のコンピューターから届くアドレスで待ち受けています",
  kayitSifreli: "記録は暗号化されています",
  kayitSifresiz: "記録は暗号化されていません",
  kayitBakilamadi: "記録が暗号化されているか確認できませんでした",
  klasorKapali: "ルールと記録のフォルダーはエージェントに閉じられています",
  klasorKapaliAyrinti: "このフォルダーを名指しした呼び出しは拒否されます",
  klasorAcik: "ルールと記録のフォルダーがエージェントに開かれています",
  acik: "オン",
  kapali: "オフ",
  yeniKurulumdaki: "新規インストールと同じ",
  dahaSiki: "新規インストールより厳しい設定",
  gevsetildi: "緩めた設定",
  baziIslemlerSorulmaz: "一部の操作は確認なしで実行されます",
  hicbirIslemSorulmaz: "どの操作も確認されません",
  gecerliIzin: (sayi) => `有効な許可 ${sayi} 件`,
  uygulanmayanIzin: (sayi) => `保存 ${sayi} 件、適用されていません`,
  yedekAnahtari: "バックアップの鍵",
  anahtarAktarilmadi: "書き出していません",
  anahtarAktarildi: (zaman) => `書き出し：${zaman}`,
  ayaraGit: "設定へ移動",
  denetimNotu:
    "チェックは読み取るだけで、結果はこの画面にだけ残ります。新規インストールより確認が少ない設定は、緩めた設定として数えます。",

  tanilamaPaketi: "診断パッケージ",
  tanilamaAciklama:
    "問題を報告するためのファイルを作成します。どこにもアップロードされません。共有する前に内容を確認してください。",
  paketiOlustur: "パッケージを作成",
  sonBirSaat: "直近 1 時間のイベント · 種類、時刻、ツール名、判断、エラーの有無のみ",
  surumVeAyarlar: "バージョンと設定の概要",
  paketteYok: "メッセージ、コマンド、ファイルのパスと内容: 含まれません",
  paketKaydedildi: "パッケージを保存しました。",
  paketKaydedilemedi: "パッケージを保存できませんでした",
};
