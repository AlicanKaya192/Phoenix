import type { KapsayiciMetinleri } from "./tr";

export const ja: KapsayiciMetinleri = {
  baslik: "コンテナで実行",
  ayar: "エージェントをコンテナで実行する",
  aciklama:
    "新しいチャットのエージェントは専用のDockerコンテナで開き、プロジェクトフォルダーの外のファイルは見えません。以前のチャットは始めた場所で続きます。",
  motor: {
    missing: "このコンピューターにDockerが見つかりません。インストールすると選べます。",
    not_running:
      "Dockerはインストール済みですが、動いていません。Dockerを開いてから、もう一度確認してください。",
    windows_containers:
      "DockerがWindowsコンテナに設定されています。DockerのメニューでLinuxコンテナに切り替えてください。",
  },
  yenidenDenetle: "もう一度確認",
  uyari:
    "コンテナは完全な隔離ではありません。カーネルをほかのコンテナと共有します。エージェントはプロジェクトフォルダーに書き込め、許可したアドレスに接続できます。",
  imaj: {
    missing: "コンテナの準備ができていません。Dockerが約1 GBをダウンロードします。",
    building: "準備中です。数分かかることがあります。",
    failed: "準備できませんでした。",
    ready: "コンテナの準備ができています。",
  },
  hazirla: "準備する",
  yenidenDene: "もう一度試す",
  hazirlaniyor: "準備中…",
  giris: (ajan: string) => `${ajan}がモデルに接続する方法`,
  girisYollari: { key: "APIキー", own: "自分のログイン" },
  girisAciklama: {
    key: "キーはコンテナに入りません。Phoenixが外側で各リクエストに付けます。料金は使った分だけかかります。",
    own: "コンテナの中で一度、自分のサブスクリプションでログインします。ログイン情報はコンテナに残り、中のエージェントが読める可能性があります。",
  },
  anahtar: "APIキー",
  anahtarVar: "キーは保存済みです。OSの資格情報ストアにあります。",
  anahtarYok: "キーがありません。キーがないとエージェントは始まりません。",
  kaydet: "保存",
  kaldir: "削除",
  girisYap: "ターミナルでログイン",
  girisDurumu: {
    var: "コンテナでログイン済みです。",
    yok: "コンテナでログインしていません。",
    bilinmiyor: "ログインの状態は、コンテナの準備ができると表示されます。",
  },
  cikis: "コンテナから接続できるアドレス",
  cikisBos:
    "リストは空です。エージェントはモデルにだけ接続します。ウェブ検索、ページの読み取り、パッケージのダウンロードはオフです。",
  cikisDolu:
    "エージェントはモデルのほかに、これらのアドレスにだけ接続します。モデル自身のウェブ検索はこのリストでは制限されません。",
  adres: "アドレス",
  adresIpucu: "例: pypi.org",
  ekle: "追加",
  adresiKaldir: (adres: string) => `削除: ${adres}`,
  neler:
    "Gitのフックと設定、.claude・.codex・.geminiフォルダーは、コンテナでは読み取り専用です。コンテナの中のエージェントは、コンピューター、ブラウザー、MCPサーバーを使えません。Geminiとプラグインのエージェントはコンテナで動きません。",
  temizle: "コンテナのファイルを削除",
  temizleAciklama:
    "準備したコンテナ、その中のログイン、そこで始めたチャットのエージェント側の履歴を削除します。",
  sil: "削除",
  temizlensinMi: "コンテナのファイルを削除しますか？",
  temizleNe:
    "そこで始めたチャットはPhoenixで読めますが、エージェントは続きから再開できません。この操作は元に戻せません。",
  vazgec: "キャンセル",
  okunamadi: "コンテナの設定を読み込めませんでした",
  degismedi: "コンテナの設定は変わりませんでした",
  sorun: {
    bad_host:
      "ドメイン名ではありません。pypi.orgのように名前だけを入力してください。IPアドレスは使えません。",
    too_many_hosts: "リストがいっぱいです。先に使わないアドレスを削除してください。",
    bad_key: "APIキーではないようです。",
    vault_failed: "OSの資格情報ストアが応答しませんでした。",
    not_this_agent: "このエージェントはコンテナで動きません。",
    no_engine: "Dockerが動いていません。",
    image_missing: "先にコンテナを準備してください。",
    engine_failed:
      "Dockerで実行できませんでした。コンテナを使っているチャットが開いていれば、先に閉じてください。",
  },
  isaret: "コンテナ",
  isaretNotu: "このチャットのエージェントはDockerコンテナで動いています。",
  baslamadi: "エージェントをコンテナで開始できませんでした",
  engel: {
    not_this_agent:
      "このエージェントはコンテナで動きません。ClaudeかCodexを選ぶか、設定 → セキュリティと権限でコンテナをオフにしてください。",
    no_engine:
      "Dockerが動いていません。Dockerを開くか、設定 → セキュリティと権限でコンテナをオフにしてください。",
    image_missing: "コンテナの準備ができていません。設定 → セキュリティと権限で準備してください。",
    sign_in_missing:
      "コンテナのログインがありません。設定 → セキュリティと権限でキーを追加するか、ログインしてください。",
    not_started:
      "Dockerがコンテナを開けませんでした。Dockerが動いていることを確認して、もう一度試してください。",
  },
};
