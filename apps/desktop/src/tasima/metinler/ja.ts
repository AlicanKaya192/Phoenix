import { kisaSayi } from "../../ortak/sayi";
import type { TasimaMetinleri } from "./tr";

export const ja: TasimaMetinleri = {
  ayar: "チャットを別のプロバイダーに移す",
  ayarAciklama:
    "オンにすると、Claude のチャットを Codex へ、またはその逆へ移せます。送る文章は毎回先に確認できます。",
  acBasligi: "チャットの移動をオンにする",
  uyari: "選んだチャット履歴は別のプロバイダーのサービスに送信されます。",
  koruma: "保護",
  korumaOnay: "文章を確認して同意するまで何も送信されません",
  korumaSir: "キーやパスワードのような文字列は先に伏せられます",
  korumaIz: "思考の過程とツールの出力は決して送られません",
  ac: "オンにする",
  iptal: "キャンセル",
  kapat: "閉じる",
  baslik: (ad) => `チャットを ${ad} に移す`,
  kapaliGelir: "この機能は設定で最初はオフです",
  hazirlaniyor: "送る文章を準備しています…",
  gidecekler: "送られる内容",
  tamMetin: "送られる文章の全体",
  sen: "あなた",
  mesajDaha: (sayi) => `ほか ${sayi} 件のメッセージ`,
  tamaminiGoster: "すべて表示",
  dahaAz: "表示を減らす",
  toplam: (mesaj, token) => `${mesaj} 件のメッセージ · 約 ${kisaSayi(token)} トークン`,
  sirTaramasi: "秘密情報の検査",
  maskelendi: (satir) => `${satir} 行を伏せました：キーのような文字列`,
  sirYok: "伏せる必要のある行はありません",
  uzunSohbet: "長いチャット",
  disaridaKalan: (sayi) => `古いメッセージ ${sayi} 件は送られません`,
  kisaltilan: (sayi) => `長いメッセージ ${sayi} 件は冒頭だけが送られます`,
  tasinmayanlar:
    "思考の過程とツールの状態は移りません。どのツールが何に使われたかだけが 1 行ずつ書かれます。",
  tasi: "移す",
  tasiniyor: "移しています…",
  degisti:
    "その間にチャットが変わったため、何も送信していません。文章を更新しました。もう一度確認してください。",
  hazirlanamadi: "文章を準備できませんでした。何も送信していません。",
  baslatilamadi: (ad) => `${ad} を開始できませんでした。何も送信していません。`,
  gelen: (ad) => `${ad} から移したチャット`,
  araclar: (ad) => `${ad} · ツール`,
  eskisiDuruyor: "元のチャットはそのまま残っています。これは移したコピーです。",
};
