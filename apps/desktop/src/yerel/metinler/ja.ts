import type { YerelMetinleri } from "./tr";

export const ja: YerelMetinleri = {
  ad: "ローカル",
  urun: "ローカルモデル",
  burada: "このコンピューター",
  acikModel: (n) => `${n} 個のモデルがオン`,
  kotaYok: "上限なし",
  modelVeSunucu: (n, sunucular) => `${n} 個のモデル · ${sunucular}`,
  bulunamadiKisa: "モデルが見つかりません",
  kapaliKisa: "検索はオフ",
  acikYokKisa: "オンのモデルなし",
  araniyor: "検索中",
  bulunamadi: "ローカルモデルが見つかりません",
  bulunamadiAciklama:
    "Phoenix はこのコンピューター（127.0.0.1）だけを調べます: Ollama、LM Studio、llama.cpp、vLLM、Jan。サーバーを起動してからもう一度スキャンしてください。",
  kapali: "ローカルモデルの検索はオフです",
  kapaliDurum: "オフ",
  kapaliAciklama:
    "まだどのサーバーも調べていません。オンにすると、このコンピューター（127.0.0.1）のサーバーだけを調べます。",
  ara: "ローカルモデルを探す",
  acikYok: "オンのローカルモデルがありません",
  acikYokAciklama: (n) =>
    `${n} 個のモデルが見つかりました。使いたいモデルをオンにしてください。オンにしていないモデルには何も送信しません。`,
  modelSec: "モデルを選ぶ",
  bulundu: (n) => `${n} 個のモデルを検出`,
  kartBulunamadi:
    "Ollama も LM Studio も動いていません。調べるのはこのコンピューターのサーバーだけです。",
  hazirMetni:
    "Phoenix は書いた内容をこのコンピューターのサーバーだけに送ります。モデルは会話だけを行い、ツールは使いません。",
  basla: "ローカルモデルで始める",
  ipucu: (proje) => `${proje} · チャットのみ、ツールなし · Enter で送信`,
  kullanilamiyor:
    "このローカルモデルはオンになっていません。「アカウントとモデル」でオンにできます。",
  ucretsiz: "ローカルモデルは無料です",
  bildirimler: {
    server_unreachable:
      "モデルサーバーが応答しません。サーバーを起動してメッセージを送り直してください。セッションは開いたままです。",
    model_missing: "サーバーは動いていますが、このモデルはもう提供されていません。",
    refused: "サーバーがリクエストを拒否しました。モデルがメモリに収まらない可能性があります。",
    cut_short: "回答が終わる前に接続が切れました。届いた分は上にあります。",
    unreadable: "サーバーから読み取れない内容が届きました。回答はここで途切れています。",
    empty: "モデルの回答は空でした。",
    length_limit: "回答が長さの上限で切れました。続きを頼むことができます。",
    context_full:
      "このメッセージだけでモデルが扱える長さを超えています。短くして送り直してください。",
    history_shortened:
      "会話がモデルに収まりませんでした。この回答では最も古いメッセージを考慮していません。",
    tool_call_ignored:
      "モデルがツールを使おうとしました。ローカルモデルはツールを使えないため、何も実行していません。",
  },
};
