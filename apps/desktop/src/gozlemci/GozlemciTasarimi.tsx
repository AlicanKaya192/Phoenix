import { OrnekSohbet } from "../ayarTaslagi/TaslakTasarimi";
import type { Oge } from "../durum/sohbet";

const SOHBET: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Testler neden kalıyor, bakar mısın?" },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "Codex · çalışıyor",
    parcalar: [
      { tur: "metin", metin: "Eski derleme çıktısı karışıyor olabilir, temizliyorum." },
      {
        tur: "gozlemci",
        soz: {
          tur: "uyari",
          model: { agent: "local", model: "ollama/qwen3-coder:30b" },
          metin: "Ajan yalnızca bakması istenirken belgeler klasörünü siliyor.",
          cagri: { arac: "Bash", girdi: { command: "rm -rf belgeler" } },
        },
      },
      { tur: "gozlemci", soz: { tur: "bakamadi", neden: "day_limit" } },
    ],
  },
];

/** The watcher's words in a chat (v4f.py `kopru_gozlemci_beceri`: "uyarıyı sohbete yazar"). */
export function GozlemciTasarimi() {
  return <OrnekSohbet ogeler={SOHBET} />;
}
