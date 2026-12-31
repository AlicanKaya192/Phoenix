import type { SesliMetinleri } from "./tr";

export const ja: SesliMetinleri = {
  dinliyor: "聞いています",
  duydu: "聞こえました",
  gitmedi: "質問できませんでした",
  konusuyor: "回答を話しています",
  sustur: "話すのを止める",
  kapat: "閉じる",
  tasi: "ドラッグして移動",
  yaziyor: "書いています",
  secenekler: "選択肢：",
  sormaz: {
    baslik: "このチャットでは確認せずに進めます",
    alt: "音声で「すべて許可」と言いました。元に戻せない操作は引き続き確認します。",
    geri: "また確認する",
  },
  mikrofon: {
    kapat: "マイクをオフにする",
    ac: "マイクをオンにする",
    kapandi: "マイクはオフです",
    acildi: "マイクはオンです",
  },
  anlik: {
    ses: (yuzde) => `音量 ${yuzde}%`,
    sessiz: "ミュート中",
    play: "音楽を再生中",
    pause: "音楽を停止しました",
    next: "次の曲",
    previous: "前の曲",
    calanYok: "再生中のものはありません",
    parlaklik: (yuzde) => `明るさ ${yuzde}%`,
    pil: (yuzde, sarjda) => `バッテリー ${yuzde}%${sarjda ? "（電源接続中）" : ""}`,
    goruntu: "スクリーンショットを「ピクチャ」に保存しました",
    tamam: "完了",
    aciliyor: (ad) => `${ad} を開いています`,
  },
  ayar: {
    grup: "音声で話す",
    dinle: "「Phoenix」と呼ばれたら聞く",
    dinleAciklama:
      "マイクはオンのままで、「Phoenix」という言葉だけを待ちます。話した内容はこのコンピューターで文字になり、保存されません。許可は声でも出せます。データを消す操作だけは手で確認します。天気を尋ねると、都市名と日付だけが open-meteo.com に送られます。",
    adaKapali: "アイランドがオフのときは動きません。",
    dinliyor: "聞いています。「Phoenix, what time is it?」のように話してください。",
    hazirlaniyor: "準備中…",
    dinlemeDosyasi: (boyut: string) =>
      `先に聞き取りモデルのダウンロードが必要です：${boyut}、一度だけ、huggingface.co から。`,
    kart: "グラフィックカードで聞き取る",
    kartDosyasi: (boyut: string) =>
      `グラフィックカードを使うと、聞き取りが速くなり、間違いも減ります。モデルは ${boyut}、huggingface.co から一度だけダウンロードします。`,
    sesDosyasi: (boyut: string) =>
      `先に音声モデルのダウンロードが必要です：${boyut}、一度だけ、huggingface.co から。それまで回答は画面に表示されます。`,
    indir: "ダウンロード",
    durdur: "停止",
    iniyor: (yuzde: number) => `ダウンロード中：${yuzde}%`,
    indirilemedi: {
      unreachable:
        "ダウンロードできませんでした。インターネット接続を確認してください。続きから再開します。",
      wrong: "届いたファイルが想定と違ったため削除しました。もう一度お試しください。",
      not_kept: "ファイルを保存できませんでした。ディスクの空きを確認してください。",
    },
    sagir: {
      no_microphone: "マイクが見つかりません。接続すると自動で聞き始めます。",
      not_allowed:
        "Windows がマイクを許可していません：設定の「プライバシーとセキュリティ」、「マイク」でオンにしてください。",
      no_model: "聞き取りモデルを読み込めませんでした。",
      unsupported: "このコンピューターではまだ動きません。",
      gone: "聞き取りが止まりました。オフにしてからもう一度オンにしてください。",
    },
    dil: "話す言語",
    dilAciklama:
      "言語のファイルは共通なので、追加のダウンロードは不要です。トルコ語と英語以外では、リマインダーや天気などを Phoenix ではなくエージェントが行うため、少し時間がかかります。",
    cinceSes: "中国語の声",
    cinceDosyasi: (boyut: string) =>
      `中国語の回答を声で聞くには、専用の音声ファイルのダウンロードが必要です：${boyut}、一度だけ、huggingface.co から。それまで回答は画面に表示されます。この言語は女性の声だけです。`,
    cevap: "回答",
    cevapAciklama:
      "声で尋ねたときの回答の届き方です。声で始めたチャットは確認なしでvault に保存されます。「保存しない」を選んでいる場合は保存されません。",
    sormadan: "話したことを確認なしで行う",
    sormadanAciklama:
      "プログラムを開く、描く、ファイルを書く、ウェブで検索するなどは許可を待ちません。削除、送信、ダウンロード、インストールは今までどおり確認します。",
    mikrofon: "マイク",
    mikrofonAciklama:
      "オフの間、Phoenix には何も聞こえません。ほかの機能はそのまま動きます。アイランドのマイクボタンでも切り替えられます。",
    mikrofonSimdiKapali: "マイクはオフです。Phoenix には聞こえていません。",
    mikrofonTusu: "マイクのショートカット",
    mikrofonTusuAciklama: "どのプログラムを使っていても、マイクのオンとオフを切り替えます。",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Shift + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "音声", yazi: "画面の文字" },
    ses: "Phoenix の声",
    sesAciklama: "声はこのコンピューターで AI が作ります。",
    sesler: { F1: "女性", M4: "男性" },
    dene: "試聴",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "文字の位置",
    yerAciklama: "画面の中央から始まります。好きな場所へドラッグすると、そこに残ります。",
    ortala: "中央に移動",
  },
};
