import type { SeslenmeMetinleri } from "./tr";

export const ja: SeslenmeMetinleri = {
  kime: "呼びかける相手",
  onaGider: "最後の回答と書いた内容が渡されます",
  onunlaBaslar: "このエージェントで始まります",
  hazirDegil: (ad: string) => `${ad}は今使えません。設定 › アカウントとモデルで接続できます。`,
  turSuruyor: "別のエージェントを呼ぶには、このターンが終わるまでお待ちください。",
  eklerGitmez:
    "画像とファイルは別のエージェントには渡されません。外してからもう一度送信してください。",
};
