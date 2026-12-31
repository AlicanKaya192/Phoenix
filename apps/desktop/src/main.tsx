import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { version } from "../package.json";
import "./tema/temel.css";
import { AdaSaglayici } from "./ada/AdaSaglayici";
import { AdaUygulama } from "./ada/AdaUygulama";
import { adayiKaydet, kayitliAda } from "./ada/adaAyari";
import { CamSaglayici } from "./cam/CamSaglayici";
import { camAyariniKaydet, kayitliCamAyari } from "./cam/camAyari";
import { CevapUygulama } from "./cevap/CevapUygulama";
import { baslangicDili, DilSaglayici } from "./dil/DilSaglayici";
import { DilBaglami } from "./dil/dil";
import { GorunumSaglayici } from "./gorunum/GorunumSaglayici";
import { gorunumuKaydet, kayitliGorunum } from "./gorunum/gorunumAyari";
import { GuncellemeSaglayici } from "./guncelleme/GuncellemeSaglayici";
import type { GuncellemeKabugu } from "./guncelleme/kabuk";
import { HataSiniri } from "./hata/HataSiniri";
import { IsaretUygulama } from "./isaret/IsaretUygulama";
import { KayitSaglayici } from "./kayit/KayitSaglayici";
import { kayitliTercih, tercihiKaydet } from "./kayit/kayitTercihi";
import { KlasorGuveni } from "./klasorGuveni/KlasorGuveni";
import { escPencereye } from "./ortak/pencereOdagi";
import { tarayiciMenusunuKapat } from "./ortak/sagTik";
import { Istemci } from "./protokol/istemci";
import { rehberGoruldu } from "./rehber/goruldu";
import { SesSaglayici } from "./sesler/SesSaglayici";
import { kayitliSesler, sesleriKaydet } from "./sesler/sesAyari";
import { webSesCalar } from "./sesler/sesCalar";
import type { SesliKabuk } from "./sesli/kabuk";
import { SesliSaglayici } from "./sesli/SesliSaglayici";
import { kayitliSesli, sesliyiKaydet } from "./sesli/sesliAyari";
import { applyTheme, resolveTheme, savedThemeChoice } from "./tema/tema";
import { TepsiAdlari, type TepsiAdlariMetni } from "./tepsi/TepsiAdlari";
import { adaSayfasiMi, cevapSayfasiMi, isaretSayfasiMi, tasarimKipi } from "./uygulama/adres";
import { CanliUygulama } from "./uygulama/CanliUygulama";
import type {
  AdaKabugu,
  CamKabugu,
  GorunumKabugu,
  IsaretKabugu,
  Kabuk,
  SesKabugu,
} from "./uygulama/kabuk";
import { TasarimKipi } from "./uygulama/TasarimKipi";
import { SekmeKoku, SekmeUygulama } from "./webSayfasi/SekmeUygulama";
import { davetiAl, webSor } from "./webSayfasi/sekmeAcilisi";

type TumKabuk = Kabuk &
  CamKabugu &
  GorunumKabugu &
  AdaKabugu &
  SesKabugu & {
    isaret: IsaretKabugu;
    sesli: SesliKabuk;
    guncelleme: GuncellemeKabugu;
    tepsiyiAdlandir(adlar: TepsiAdlariMetni): Promise<void>;
    kabukVar(): boolean;
  };

// The shell module is written separately; matching it by pattern lets this
// build run before it exists.
const kabukModulleri = import.meta.glob<TumKabuk>("./kabuk/kabuk.ts");

const root = document.getElementById("kok");
if (!root) {
  throw new Error("the page has no root element");
}
const kok = createRoot(root);
document.addEventListener("contextmenu", tarayiciMenusunuKapat);
document.addEventListener("keydown", escPencereye, true);

async function kabuguYukle(): Promise<TumKabuk> {
  const yukle = kabukModulleri["./kabuk/kabuk.ts"];
  if (!yukle) {
    throw new Error("src/kabuk/kabuk.ts is missing; without it only ?tasarim=<screen> works");
  }
  return yukle();
}

/** The island's own small window; it looks the same in every theme. */
async function adayiAc(): Promise<void> {
  document.documentElement.dataset.ada = "";
  applyTheme("phoenix");
  const kabuk = await kabuguYukle();
  const cekirdek = new Istemci(() => kabuk.cekirdekBaglantisi());
  kok.render(
    <StrictMode>
      <HataSiniri sessiz>
        <AdaUygulama cekirdek={cekirdek} kabuk={kabuk} />
      </HataSiniri>
    </StrictMode>,
  );
}

/** The window over the screen that shows where an agent points; it needs no core. */
async function isaretleriAc(): Promise<void> {
  document.documentElement.dataset.isaret = "";
  applyTheme("phoenix");
  const { isaret } = await kabuguYukle();
  kok.render(
    <HataSiniri sessiz>
      <IsaretUygulama kabuk={isaret} />
    </HataSiniri>,
  );
}

/** The window of Phoenix's answer to what was said; it needs no core. */
async function cevabiAc(): Promise<void> {
  document.documentElement.dataset.cevap = "";
  applyTheme("phoenix");
  const { sesli } = await kabuguYukle();
  kok.render(
    <HataSiniri sessiz>
      <CevapUygulama kabuk={sesli} />
    </HataSiniri>,
  );
}

/** Scales a page where no shell does; 1 is the design's size. */
async function sayfayiYakinlastir(oran: number): Promise<void> {
  document.documentElement.style.zoom = String(oran);
}

/** Phoenix in a tab of the user's browser. Sounds, voice and the island stay with the window. */
async function sekmeyiAc(): Promise<void> {
  const davet = davetiAl(window.location, window.history);
  const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(resolveTheme(savedThemeChoice(), systemPrefersDark));
  const sekme = new SekmeKoku(Number(window.location.port), sessionStorage, webSor);
  await sekme.giris.gir(davet).catch((hata: unknown) => {
    console.error("phoenix: the tab could not be let in", hata);
  });
  kok.render(
    <StrictMode>
      <HataSiniri>
        <DilSaglayici ilkDil={baslangicDili(navigator.languages)}>
          <GorunumSaglayici
            ilkAyar={kayitliGorunum()}
            kaydet={gorunumuKaydet}
            yakinlastir={sayfayiYakinlastir}
          >
            <KayitSaglayici ilkTercih={kayitliTercih()} kaydet={tercihiKaydet}>
              <SekmeUygulama kok={sekme}>
                <CanliUygulama cekirdek={sekme.cekirdek} kabuk={sekme.kabuk} />
                <KlasorGuveni cekirdek={sekme.cekirdek} />
              </SekmeUygulama>
            </KayitSaglayici>
          </GorunumSaglayici>
        </DilSaglayici>
      </HataSiniri>
    </StrictMode>,
  );
}

async function canliUygulamayiAc(): Promise<void> {
  const kabuk = await kabuguYukle();
  if (!kabuk.kabukVar()) {
    return sekmeyiAc();
  }
  const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(resolveTheme(savedThemeChoice(), systemPrefersDark));
  const cekirdek = new Istemci(() => kabuk.cekirdekBaglantisi());
  // Only this window makes sounds; the island hears of the same events.
  const calar = webSesCalar();
  kok.render(
    <StrictMode>
      <HataSiniri>
        <DilSaglayici ilkDil={baslangicDili(navigator.languages)}>
          <TepsiAdlari adlandir={kabuk.tepsiyiAdlandir} />
          <GorunumSaglayici
            ilkAyar={kayitliGorunum()}
            kaydet={gorunumuKaydet}
            yakinlastir={kabuk.yakinlastir}
          >
            <CamSaglayici kabuk={kabuk} ilkAyar={kayitliCamAyari()} kaydet={camAyariniKaydet}>
              <AdaSaglayici kabuk={kabuk} ilkAyar={kayitliAda()} kaydet={adayiKaydet}>
                <SesliSaglayici
                  kabuk={kabuk.sesli}
                  ilkAyar={kayitliSesli(baslangicDili(navigator.languages))}
                  kaydet={sesliyiKaydet}
                >
                  <SesSaglayici
                    cekirdek={cekirdek}
                    kabuk={kabuk}
                    calar={calar}
                    ilkAyar={kayitliSesler()}
                    kaydet={sesleriKaydet}
                  >
                    <KayitSaglayici ilkTercih={kayitliTercih()} kaydet={tercihiKaydet}>
                      <GuncellemeSaglayici kabuk={kabuk.guncelleme} surum={version}>
                        <CanliUygulama
                          cekirdek={cekirdek}
                          kabuk={kabuk}
                          rehberleAcilir={!rehberGoruldu()}
                        />
                        <KlasorGuveni cekirdek={cekirdek} />
                      </GuncellemeSaglayici>
                    </KayitSaglayici>
                  </SesSaglayici>
                </SesliSaglayici>
              </AdaSaglayici>
            </CamSaglayici>
          </GorunumSaglayici>
        </DilSaglayici>
      </HataSiniri>
    </StrictMode>,
  );
}

const kip = tasarimKipi(window.location.search);
if (kip) {
  applyTheme(kip.tema);
  kok.render(
    <StrictMode>
      <DilBaglami value={kip.dil}>
        <TasarimKipi ekran={kip.ekran} />
      </DilBaglami>
    </StrictMode>,
  );
} else if (adaSayfasiMi(window.location.search)) {
  void adayiAc();
} else if (isaretSayfasiMi(window.location.search)) {
  void isaretleriAc();
} else if (cevapSayfasiMi(window.location.search)) {
  void cevabiAc();
} else {
  void canliUygulamayiAc();
}
