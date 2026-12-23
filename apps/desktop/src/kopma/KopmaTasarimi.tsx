import { DevirBaglami } from "../devir/baglam";
import type { Arac, Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { KopmaBaglami } from "./baglam";

// v5d.py `reconnect`.

const hicbirSey = () => {};
const hicbirSeyYapma = async () => {};
const KOPMA_ANI = new Date(2026, 11, 17, 14, 55, 12).getTime();
const BAGLANTI_ANI = new Date(2026, 11, 17, 14, 55, 15).getTime();

const ISLEVLER = {
  sonuc: () => null,
  baslik: () => null,
  onAc: hicbirSey,
  onYenidenDevret: hicbirSey,
  simdi: new Date(2026, 11, 17, 15, 4),
};

const KOMUT: Arac = {
  kimlik: "komut",
  ad: "Bash",
  girdi: { command: "pytest tests/test_geri_tusu.py -q" },
  bitti: false,
  hatali: false,
  ozet: null,
  yarida: true,
};

const KOPANA_KADAR: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Testleri çalıştır, geçerse farkı Claude'a gönder." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "gpt-5-codex · test çalıştırıyordu",
    parcalar: [{ tur: "araclar", araclar: [KOMUT], sureMs: null }],
  },
  { tur: "kopma", kimlik: 3, ajan: "codex", anMs: KOPMA_ANI },
];

const YENIDEN_BAGLANDI: Oge[] = [
  ...KOPANA_KADAR,
  { tur: "yenidenBaglandi", kimlik: 4, kayit: 148, anMs: BAGLANTI_ANI },
  {
    tur: "ajan",
    kimlik: 5,
    ajan: "codex",
    alt: "gpt-5-codex · senin kararını bekliyor",
    parcalar: [{ tur: "yaridaKalan", seq: 3, araclar: [KOMUT], yeniden: null }],
  },
];

const SURDURULEMEDI: Oge[] = [
  ...KOPANA_KADAR,
  {
    tur: "ajan",
    kimlik: 5,
    ajan: "codex",
    alt: "gpt-5-codex · durdu",
    parcalar: [{ tur: "surdurulemedi" }],
  },
];

/** An agent whose process ended: started again, or not. */
export function KopmaTasarimi({ surdurulemedi = false }: { surdurulemedi?: boolean }) {
  return (
    <DevirBaglami value={ISLEVLER}>
      <KopmaBaglami value={{ yinele: hicbirSeyYapma, mesajYaz: hicbirSey, yeniOturum: hicbirSey }}>
        <Cerceve
          kenar={
            <KenarCubugu
              proje={veri.PROJE}
              gruplar={veri.OTURUM_GRUPLARI}
              seciliKimlik={veri.SECILI_OTURUM}
              ajanOzeti={veri.AJAN_OZETI}
              telefonBagli
            />
          }
        >
          <SohbetEkrani
            ust={<UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude", "codex"]} />}
            yazmaKutusu={
              <YazmaKutusu
                metin=""
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={veri.PROJE.ad}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={null}
              />
            }
          >
            <Akis ogeler={surdurulemedi ? SURDURULEMEDI : YENIDEN_BAGLANDI} />
          </SohbetEkrani>
        </Cerceve>
      </KopmaBaglami>
    </DevirBaglami>
  );
}
