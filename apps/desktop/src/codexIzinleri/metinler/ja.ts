import type { CodexIzinMetinleri } from "./tr";

export const ja: CodexIzinMetinleri = {
  grupNotu: "Codex が確認しない操作は Phoenix も点検できません",
  neZamanSorsun: "Codex が確認するタイミング",
  nereyeYazabilsin: "Codex が書き込める場所",
  onay: {
    every_action: {
      ad: "操作のたびに確認",
      aciklama: "コマンドの実行やファイルの変更の前に確認します。",
    },
    when_needed: {
      ad: "必要と判断したら確認",
      aciklama: "いつ確認するかは Codex が決めます。確認されない操作もあります。",
    },
    never: { ad: "確認しない", aciklama: "どの操作も確認されず、Phoenix も点検できません。" },
  },
  yazma: {
    read_only: { ad: "読み取りのみ", aciklama: "ファイルを読むだけで、変更はできません。" },
    project_folder: {
      ad: "プロジェクトのフォルダーに書き込む",
      aciklama: "選択中のプロジェクトのフォルダーだけを変更します。",
    },
    everywhere: {
      ad: "どこにでも書き込む",
      aciklama: "このコンピューターであなたがアクセスできるすべてのフォルダーを変更できます。",
    },
  },
  varsayilan: "既定",
  varsayilanaDon: "既定に戻す",
  kabukNotu: (secenek) => `Codex は例外です。下で「${secenek}」が選ばれています。`,
  uyariSatiri: "緩和の警告",
  uyariSatiriAciklama: (secenek) =>
    `「${secenek}」ではオフです。オンにすると、この選択肢に切り替えるときに再び表示されます。`,
  uyariyiAc: "警告を再びオンにする",
  gevsetme: {
    when_needed: {
      baslik: "Codex の確認を減らしますか？",
      ne: "この設定では、どの操作を確認するかを Codex 自身が決めます。",
      risk: "Phoenix の検証では、この設定のとき一部のコマンドとファイル変更が承認カードを通らずに実行されました。確認されない操作は Phoenix も点検できず、禁止ルールも破壊的なコマンドの警告も働きません。",
    },
    never: {
      baslik: "Codex の確認をなくしますか？",
      ne: "Codex はコマンドの実行とファイルの変更を確認なしで行います。",
      risk: "どの操作も承認カードに出ず、Phoenix は何も点検できません。禁止ルールも破壊的なコマンドの警告も働きません。誤ったコマンドに気づけるのは実行された後です。",
    },
    everywhere: {
      baslik: "Codex にどこへでも書き込ませますか？",
      ne: "Codex はプロジェクトのフォルダーの外にあるファイルも変更できるようになります。",
      risk: "書類、設定ファイル、ほかのプロジェクトも含まれます。プロジェクトの外の変更は、プロジェクトの Git 履歴からは元に戻せません。",
    },
  },
  degismeyenler: "変わらないこと",
  sorulanOnaydanGecer: "Codex が確認する操作には引き続きあなたの承認が必要です",
  yazmaYeriDegismez: "Codex が書き込める場所は変わりません",
  komutlarGorunur: "実行されたコマンドは引き続きチャットに表示されます",
  sormaZamaniDegismez: "Codex が確認するタイミングは変わりません",
  geriDonebilirsin: (secenek) => `いつでも既定に戻せます：「${secenek}」`,
  birDahaGosterme: "この警告を今後表示しない",
  birDahaGostermeAciklama:
    "この選択肢だけに適用されます。セキュリティのページから再びオンにできます。",
  iptal: "キャンセル",
  yineDeDegistir: "それでも変更する",
  kapat: "閉じる",
};
