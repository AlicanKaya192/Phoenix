import type { Ekip, EkipEylemleri } from "./ekip";
import { BUTUN_YETKILER } from "./yetkiler";

const ETKISIZ = () => {};

export const ETKISIZ_EYLEMLER: EkipEylemleri = {
  tanimEkle: ETKISIZ,
  tanimDegistir: ETKISIZ,
  tanimSil: ETKISIZ,
  rolEkle: ETKISIZ,
  rolDegistir: ETKISIZ,
  rolSil: ETKISIZ,
  kuralKaydet: ETKISIZ,
  kuralSil: ETKISIZ,
};

const PROGRAMLAR = ["claude", "gemini", "local"] as const;

const ajanKurali = (id: string, ajan: string, text: string, label: string) => ({
  id,
  text,
  label,
  scope: { kind: "agent" as const, definition_id: ajan },
  on: true,
});

/** The design's agents, roles and rules (v3.py, v5e.py), with the four permissions Phoenix enforces. */
export const ORNEK_EKIP: Ekip = {
  tanimlar: [
    {
      id: "planlayici",
      name: "Planlayıcı",
      role: "İşi anlar, parçalara böler, uygun ajana devreder ve sonucu kullanıcıya özetler.",
      permissions: { ...BUTUN_YETKILER, write_files: false, run_commands: false },
      role_id: null,
      character: "mantar",
    },
    {
      id: "uygulayici",
      name: "Uygulayıcı",
      role: "Verilen adımı uygular.",
      permissions: BUTUN_YETKILER,
      role_id: null,
      character: "kup",
      runs_on: { agent: "claude", model: "sonnet-5.6" },
      effort: "high",
    },
    {
      id: "claude-opus",
      name: "Gözden geçiren",
      role: "Farkı okur.",
      permissions: { ...BUTUN_YETKILER, run_commands: false, use_web: false },
      role_id: "inceleyici",
    },
  ],
  roller: [
    {
      id: "inceleyici",
      name: "İnceleyici",
      instruction: "Farkı oku, sorunu satırıyla yaz; kodu kendin değiştirme.",
      limit: { read_files: true, write_files: false, run_commands: true, use_web: false },
      asks: null,
    },
    {
      id: "belgeci",
      name: "Belgeci",
      instruction: "Yapılanı belgelere ve sürüm notuna işle; kod yazma.",
      limit: { read_files: true, write_files: true, run_commands: false, use_web: false },
      asks: null,
    },
  ],
  durumlar: [
    {
      definition_id: "planlayici",
      permissions: { ...BUTUN_YETKILER, write_files: false, run_commands: false },
      agents: [...PROGRAMLAR],
    },
    {
      definition_id: "uygulayici",
      permissions: BUTUN_YETKILER,
      agents: ["claude", "codex", "gemini", "local"],
    },
    {
      definition_id: "claude-opus",
      permissions: { read_files: true, write_files: false, run_commands: false, use_web: false },
      agents: [...PROGRAMLAR],
    },
  ],
  kurallar: [
    {
      id: "g1",
      text: "Cevaplar Türkçe; İngilizce terimin yanına Türkçesini yaz.",
      label: "dil",
      scope: { kind: "general", definition_ids: [] },
      on: true,
    },
    {
      id: "g2",
      text: "İzinsiz dosya silme yok; silmeden önce yolu ve nedeni yaz.",
      label: "güvenlik",
      scope: { kind: "general", definition_ids: [] },
      on: true,
    },
    {
      id: "g3",
      text: "Sır, anahtar ve token hiçbir dosyaya ve mesaja yazılmaz.",
      label: "güvenlik",
      scope: { kind: "general", definition_ids: [] },
      on: true,
    },
    {
      id: "g4",
      text: "Testleri çalıştırmadan bitti deme.",
      label: "doğruluk",
      scope: { kind: "general", definition_ids: ["uygulayici"] },
      on: false,
    },
    ajanKurali(
      "p1",
      "planlayici",
      "Değişiklik yapmadan önce planı üç maddeyle yaz ve onay iste.",
      "her zaman",
    ),
    ajanKurali("p2", "planlayici", "İşi en fazla 3 parçaya böl.", "devirde"),
    {
      id: "o1",
      text: "Testler pytest -q ile çalıştırılır.",
      label: "test",
      scope: { kind: "project", folder: "C:/kod/odyssey" },
      on: true,
    },
  ],
};
