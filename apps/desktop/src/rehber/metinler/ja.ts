import type { RehberMetinleri } from "./tr";

export const ja: RehberMetinleri = {
  baslik: "Phoenix を知る",
  bolumler: "項目",
  kapat: "紹介を閉じる",
  geri: "戻る",
  ileri: "次へ",
  basla: "はじめる",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "エージェント",
    baslik: "自分のアカウントで動きます",
    metin:
      "Phoenix は、このコンピューターの Claude、Codex、Gemini を一つのウィンドウにまとめます。自分のサブスクリプションでログインし、パスワードが Phoenix に見えることはありません。どれか一つをつなげば始められます。",
    dugme: "アカウントを開く",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet}と${kod}`,
    baslik: (sohbet, kod) => `質問は${sohbet}、プロジェクトは${kod}`,
    metin: (sohbet, kod) =>
      `左上の二つのアイコンで切り替えます。${sohbet}では質問をしたり、文章やファイルを作らせたりします。${kod}ではフォルダーを選び、エージェントがその中のファイルで作業します。`,
    sohbetOrnekleri: ["この文章を簡単にして", "毎月の予算表を作って"],
    kodOrnekleri: ["テストが失敗する原因を見つけて直して", "ログインページを作り直して"],
  },
  izin: {
    ad: "許可",
    baslik: "大事な操作の前に確認します",
    metin:
      "エージェントがコマンドを実行しようとすると、このようなカードが出ます。一度だけ許可する、同じことはもう聞かないようにする、断る、のどれかを選べます。データを消すコマンドは毎回確認します。",
    dugme: "確認する内容を選ぶ",
  },
  ada: {
    ad: "アイランド",
    baslik: "Phoenix が後ろにあっても様子が見えます",
    metin:
      "アイランドは画面の上端にある小さなウィンドウです。エージェントの作業中は、今の手順が表示されます。ポインターを重ねると手順の一覧が見え、許可が必要なときはその場で答えられます。",
    dugme: "アイランドを設定",
    is: "宿題を用意する",
    adimlar: ["宿題を読む", "資料を集める", "答えを書く", "ファイルを保存する"],
  },
  sesli: {
    ad: "音声",
    baslik: "まず「Phoenix」、それから頼みごとを",
    metin:
      "マイクは名前だけを待っているので、頼むときは毎回「Phoenix」から始めてください。アイランドが開いたら聞こえています。作業中も同じように割り込めます。トルコ語と英語がわかります。声はこのコンピューターで文字になり、保存されません。",
    dugme: "音声をオンにする",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "プログラムを開いて使います" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "短く答えます" },
      { soz: "Phoenix, step back", ne: "画面から下がります" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "メモとチャットを自分のフォルダーに",
    metin:
      "Vault はコンピューターのふつうのフォルダーで、中のメモは Obsidian でも開けます。新しいチャットを始めると、そこに保存するかどうかを聞かれます。マップではメモどうしのつながりが見えます。",
    dugme: "Vault を設定",
    klasorler: ["チャット", "決めたこと", "アイデア"],
    not: "週末の予定",
    satirlar: ["土曜の朝に出発。", "ホテルの候補は二つ："],
    bag: "ホテルの比較",
  },
  telefon: {
    ad: "スマートフォン",
    baslik: "席を離れたらスマートフォンで続ける",
    metin:
      "Android スマートフォンに Phoenix アプリを入れて、このコンピューターとペアリングします。チャットを読み、エージェントに書き、許可の求めに答えられます。コンピューターの電源が入っていて、同じネットワークにある必要があります。",
    dugme: "スマートフォンを追加",
    sohbetler: ["毎月の予算表", "ログインページ", "週末の予定"],
  },
  kisayollar: {
    ad: "ショートカット",
    baslik: "いちばん役に立つキー",
    metin: "どれも設定で変えられます。この紹介は左上のメニューにあり、いつでも開き直せます。",
    dugme: "すべてのショートカット",
    yeni: "新しいチャット",
    ara: "チャットを検索",
    palet: "コマンドを名前で探す",
    ayarlar: "設定",
  },
};
