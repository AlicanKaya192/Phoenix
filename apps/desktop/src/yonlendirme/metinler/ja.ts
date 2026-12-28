import type { YonlendirmeMetinleri } from "./tr";

export const ja: YonlendirmeMetinleri = {
  eklerle: "単語の変化形も見つける",
  eklerleAciklama:
    "「test」のルールが「tests」や「testing」にも一致します。Phoenix のすべての言語で働きます。オフにすると、その単語だけが対象です。",
  baslik: "ルールによるモデル選択",
  anahtar: "タスクの大きさでモデルを選ぶ",
  uyari:
    "オンにすると、各タスクはあなたのルールが選んだモデルに送られます。タスクとコードが別のプロバイダーに送られることがあります。",
  acBasligi: "ルールにモデルを選ばせますか？",
  acNotu: "自分でモデルを選んだチャットにはルールは適用されません。",
  ac: "オンにする",

  kurallar: "ルール · 上から順に、最初に一致したものが選ぶ",
  ornek: "例：スイッチがオンのとき",
  sira: "順番",
  kosul: "条件",
  kademeVeModel: "ランクとモデル",
  kademeler: { light: "軽い", medium: "普通", heavy: "重い" },
  bos: "ルールはまだありません。ルールがなければ、新しいチャットは下のモデルで始まります。",
  hicbiri: "どれも一致しないとき",
  hicbiriAciklama: "新しいチャットはこれで始まり、開いているチャットのモデルは変わりません。",
  varsayilaniDuzenle: "一致しないときの行を編集",
  secenekler: (kural) => `${kural}：オプション`,
  duzenle: "編集",
  yukari: "上へ移動",
  asagi: "下へ移動",
  kendiSecer: (ajan) => `${ajan} · モデルは自動で選択`,
  tasindi: (kural, sira) => `${kural}：${sira} 番目になりました`,

  isTarifi: "タスクの説明",
  isTarifiOrnegi: "タスクを書いてください。何も始まらず、どのルールが選ぶかだけが表示されます。",
  planAcikmis: "先に計画が必要な場合として試す",
  secenKural: "選んだルール：",
  eslesenYok: "一致するルールなし：",
  sorulur: "先に確認します",

  yukseltme: "ランクを上げる",
  sor: "より高価なモデルに移る前に確認する",
  sorAciklama: "ルールがより高価なランクを選ぶと、タスクは止まり、あなたに確認します。",

  ozet: {
    biri: (kelimeler) => `次のどれかを含む：${kelimeler}`,
    hepsi: (kelimeler) => `次のすべてを含む：${kelimeler}`,
    uzunluk: {
      enAz: (n) => `メッセージが ${n} 文字以上`,
      enCok: (n) => `メッセージが ${n} 文字以下`,
      arasi: (a, b) => `メッセージが ${a}～${b} 文字`,
    },
    dosya: {
      enAz: (n) => `ファイルが ${n} 個以上`,
      enCok: (n) => `ファイルが ${n} 個以下`,
      arasi: (a, b) => `ファイルが ${a}～${b} 個`,
    },
    plan: "先に計画が必要",
  },

  form: {
    yeni: "ルールを追加",
    duzenle: "ルールを編集",
    varsayilan: "どれも一致しないとき",
    ad: "条件",
    adYardimi: "自分の言葉で書いてください。一致するかどうかは下の項目で決まります。",
    biri: "次の単語のどれかを含む",
    hepsi: "次の単語をすべて含む",
    kelimeYardimi: "カンマで区切ります。単語全体を探し、大文字と小文字は区別しません。",
    uzunluk: "メッセージの長さ（文字）",
    dosya: "追加または言及したファイル",
    enAz: "最小",
    enCok: "最大",
    plan: "先に計画が必要",
    kademe: "ランク",
    kademeYardimi: "費用の順番はあなたが決めます。Phoenix は価格を知りません。",
    ajan: "エージェント",
    model: "モデル",
    modelYukleniyor: "モデル一覧を取得しています",
    modelAlinamadi: "モデル一覧を取得できませんでした",
    listedeYok: "一覧にありません",
    kaydet: "保存",
    eksik: {
      ad: "条件に名前を付けてください。",
      kosul: "条件を一つ以上入力してください。",
      sira: "最小は最大より大きくできません。",
      model: "モデルを選んでください。",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `ポリシーファイルが許可していません：${ajan}`,
    agent_not_ready: (ajan) => `接続されていません：${ajan}`,
    model_gone: (model) => `このモデルはもう一覧にありません：${model}`,
    local_model_off: (model) => `このローカルモデルはオンになっていません：${model}`,
    needs_project: (ajan) => `プロジェクトなしでは動きません：${ajan}`,
  },

  kart: {
    baslik: "より高価なモデルに移りますか？",
    kural: (no, ad) => `ルール ${no} · ${ad}`,
    kademe: (once, sonra) => `あなたの順番で ${once} → ${sonra}`,
    kademesiz: (sonra) => `あなたの順番で ${sonra}`,
    evet: (model) => `はい、このタスクは ${model} に移る`,
    hayir: (model) => `いいえ、${model} で続ける`,
    hayirYeni: (model) => `いいえ、${model} で始める`,
    not: "メッセージはまだ送られていません。あなたが承認しない限りモデルは変わりません。",
    durdu: "メッセージは送られていません",
    durduNotu:
      "ルールは飛ばされず、別のモデルも試されていません。ルールかエージェントを直して、もう一度送ってください。",
    kurallariAc: "ルールを開く",
  },

  secti: {
    picked: (no) => `ルール ${no} が選択`,
    approved: (no) => `ルール ${no} · 承認済み`,
    declined: (no) => `ルール ${no} · 拒否済み`,
    other_agent: (no) => `ルール ${no} · 別のエージェントが必要、変更なし`,
    varsayilan: "一致するルールなし",
  },
  kuralNo: (no) => `ルール ${no}`,

  kurallarSecsin: "ルールに選ばせる",
  cip: "モデルはルールが選択",
};
