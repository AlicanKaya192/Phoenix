import type { BitisMetinleri } from "./tr";

export const ja: BitisMetinleri = {
  baslik: "完了通知",
  ayar: "実行が終わったらアドレスに知らせる",
  aciklama:
    "実行が終わるたびに、指定したアドレスへ小さなメッセージを送ります。スマートフォン通知やホームオートメーションなど、自分のサービス向けです。",
  adresYok: "先にアドレスを保存してください。",
  adres: "アドレス",
  adresAciklama: "メッセージの送信先。https のみ。",
  yer: "https://example.com/phoenix",
  kaydet: "保存",
  degistir: "変更",
  vazgec: "キャンセル",
  kaldir: "削除",
  gonderilen: "送信内容",
  not: "書かれた内容は送信されません。リダイレクトはたどらず、内部ネットワークのアドレスは拒否します。アドレスは OS のキーチェーンに保存され、再表示されません。",
  dene: "テストを送信",
  degismedi: "完了通知は変更されませんでした",
  okunamadi: "完了通知を読み取れませんでした",
  politika: "ポリシーにより完了通知はオフです。",
  sonuclar: {
    delivered: "届きました",
    redirected: "サーバーが別のアドレスへ転送しましたが、たどりませんでした",
    not_found: "アドレスが見つかりません",
    inner_network: "アドレスが内部ネットワークを指しているため送信しませんでした",
    unreachable: "応答がありません",
    address_lost: "キーチェーンからアドレスを読み取れません。もう一度保存してください",
  },
  kabulEdilmedi: (kod) => `サーバーが受け付けませんでした（HTTP ${kod}）`,
  son: (sonuc, zaman) => `前回のメッセージ：${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "このコンピューターのポリシーファイルが許可していません。",
    vault_failed: "OS のキーチェーンが応答しませんでした。",
    no_address: "先にアドレスを保存してください。",
    not_https: "アドレスは https:// で始まる必要があります。",
    not_understood: "ウェブアドレスではないか、使用できない文字が含まれています。",
    inner_network:
      "このアドレスは内部ネットワークまたはこのコンピューターのものです。インターネット上のアドレスのみ使えます。",
  },
};
