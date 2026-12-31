import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { PolitikaMetinleri } from "../politika/metinler/tr";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { disariOkurMu } from "../projesiz/useProjesiz";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { secimModeli } from "../yerel/modeller";
import { useYerelDurumu, YerelPaneli } from "../yerel/YerelSecenekleri";
import { useYonlendirmeMetinleri } from "../yonlendirme/metinler";
import "./ajanSecimi.css";
import { CabaSecimi } from "./CabaSecimi";
import { cabaAdi } from "./cabalar";
import { HazirDegil, kullanilabilirMi } from "./HazirDegil";
import { Modeller, ModelSatirlari, modelleriBol } from "./Modeller";
import { useSecimMetinleri } from "./metinler";
import type { SecimMetinleri } from "./metinler/tr";
import type { ModelListesi } from "./modelListeleri";
import { Acan, Secenek } from "./satirlar";

/** Room for the menu and what opens beside it; with less, that opens in its place. */
const YAN_YANA_EN = 640;
/** The pointer crosses other rows on its way to what is open. */
const DURMA_MS = 140;
/** Smaller than this nobody could read it. */
const EN_KUCUK = 0.72;
/** The whole menu fits into this height. */
const RAHAT_BOY = 440;
/** In this height all its rows are still easy to read, drawn a little smaller. */
const AZ_BOY = 350;
/** Between the menu and the composer, as in the style sheet. */
const ARALIK = 8;
/** The window's title bar, which the menu is not to cover. */
const BASLIK_BOYU = 52;
const SECILI = '.sec-satir[aria-pressed="true"]';

/** What is open beside the menu: the efforts, more models, or another agent. */
type Yanda = "caba" | "daha" | AjanTuru;

interface AjanModelMenusuProps {
  raporlar: readonly AgentReport[];
  secilenAjan: AjanTuru;
  /** `null` leaves the model to the agent. */
  secilenModel: AgentModel | null;
  /** How hard that model is to work; `null` leaves it to the agent. */
  secilenCaba: string | null;
  listeler: ReadonlyMap<AjanTuru, ModelListesi>;
  /** The model, and with it the agent. */
  onModel: (ajan: AjanTuru, model: AgentModel | null) => void;
  onCaba: (caba: string | null) => void;
  /** An agent's list is on the screen. */
  onBak: (ajan: AjanTuru) => void;
  /** Asks the agent's CLI for its models again. */
  onListele: (ajan: AjanTuru) => void;
  onYenidenTara: () => void;
  onHesaplar: () => void;
  /** The models on this computer; without it the menu has no place for them. */
  yerel?: YerelSecimi;
  /** The chat has no project, so what an agent can read outside its folder is said. */
  projesiz?: boolean;
  /** The way back to the routing rules, while they are on. */
  kurallar?: { secili: boolean; onSec: () => void };
}

interface YerelSecimi {
  modeller: LocalModels;
  araniyor: boolean;
  /** Turns the search on. */
  onAra: () => void;
  onTara: () => void;
}

/**
 * The models of the agent that works, and beside them how hard they work and the other agents:
 * a menu of plain rows, as the CLIs list them.
 */
export function AjanModelMenusu({
  raporlar,
  secilenAjan,
  secilenModel,
  secilenCaba,
  listeler,
  onModel,
  onCaba,
  onBak,
  onListele,
  onYenidenTara,
  onHesaplar,
  yerel,
  projesiz = false,
  kurallar,
}: AjanModelMenusuProps) {
  const m = useSecimMetinleri();
  const yonlendirme = useYonlendirmeMetinleri();
  const s = useSohbetMetinleri();
  const a = useAyarMetinleri();
  const politika = usePolitikaMetinleri();
  const projesizMetni = useProjesizMetinleri();
  const yerelDurumu = useYerelDurumu(yerel?.modeller ?? null, yerel?.araniyor ?? false);
  // While the rules pick, no agent is the chosen one.
  const elle = !kurallar?.secili;
  const kok = useRef<HTMLDivElement>(null);
  const { yanda, dar, yer, ac, kapat, geriDon, dur, birak } = useYanda(kok);

  const raporu = (ajan: AjanTuru) => raporlar.find((aday) => aday.agent === ajan);
  const hazirMi = (ajan: AjanTuru) => {
    const rapor = raporu(ajan);
    return rapor !== undefined && kullanilabilirMi(rapor.state);
  };
  const liste = listeler.get(secilenAjan);
  const modeller = liste?.durum === "hazir" ? liste.modeller : [];
  const { gorunen, kalan } = modelleriBol(modeller, elle ? secilenModel : null);
  const calisan = secilenModel ?? modeller.find((model) => model.is_default);
  const cabalar = elle && hazirMi(secilenAjan) ? calisan?.efforts : undefined;
  const bakilan = yanda === null || yanda === "caba" || yanda === "daha" ? secilenAjan : yanda;
  const bakilanHazir = hazirMi(bakilan);

  useEffect(() => {
    if (bakilanHazir) {
      onBak(bakilan);
    }
  }, [bakilanHazir, bakilan, onBak]);

  const yaninaAc = (hedef: Yanda) => {
    // Servers come and go outside this window.
    if (hedef === "local" && yanda !== "local" && yerel?.modeller.find) {
      yerel.onTara();
    }
    ac(hedef);
  };
  const acan = (hedef: Yanda) => ({
    yanda: hedef,
    acik: yanda === hedef,
    onAc: () => {
      yaninaAc(hedef);
      odakla(kok.current, ".sec-yan");
    },
    onUzerinde: () => dur(() => yaninaAc(hedef)),
  });
  // What was open has been answered; the choice is seen in the menu itself.
  const secipDon = (sec: () => void) => {
    sec();
    kapat();
  };
  // The button that asked goes away while the answer is on its way; the focus must not go with it.
  const kutudaKal = (yap: () => void) => () => {
    (document.activeElement?.closest(".sec-kutu") as HTMLElement | null)?.focus();
    yap();
  };

  /** One agent: its name, and its models or why there are none. */
  const saglayici = (ajan: AjanTuru, yanMi: boolean) => {
    const rapor = raporu(ajan);
    const listesi = listeler.get(ajan);
    const hazir = hazirMi(ajan);
    const yereldir = yerel !== undefined && ajan === "local";
    const { ad, urun } = AJAN_ADLARI[ajan];
    const sec = (model: AgentModel | null) => secipDon(() => onModel(ajan, model));
    const yenile = kutudaKal(() => onListele(ajan));
    const suruyor = yereldir ? yerel.araniyor : hazir && listeSuruyorMu(listesi);
    const govde = () => {
      if (yereldir) {
        return (
          <YerelPaneli
            yerel={yerel.modeller}
            araniyor={yerel.araniyor}
            secili={elle && secilenAjan === "local" ? (secilenModel?.id ?? null) : null}
            onSec={(model) => sec(secimModeli(model))}
            onAra={kutudaKal(yerel.onAra)}
            onTara={kutudaKal(yerel.onTara)}
            onHesaplar={onHesaplar}
          />
        );
      }
      if (rapor && !kullanilabilirMi(rapor.state)) {
        return <HazirDegil ajan={ajan} durum={rapor.state} onYeniden={onYenidenTara} />;
      }
      return (
        <Modeller
          urun={urun}
          hepsiAyri={ajan === "plugin"}
          liste={listesi}
          gorunen={yanMi ? (listesi?.durum === "hazir" ? listesi.modeller : []) : gorunen}
          secimYok={!elle || yanMi}
          secili={yanMi ? null : secilenModel}
          rakamli={!yanMi}
          onSec={sec}
          onYeniden={yenile}
        />
      );
    };
    return (
      <>
        <div className="sec-bas">
          <AjanLogosu tur={ajan} boyut={14} halka="var(--surface)" />
          <span>{ad}</span>
          <span className="sec-durum" role="status">
            {suruyor && <Halka yuzde={28} boyut={11} kalinlik={2} />}
            {yereldir ? yerel.araniyor && yerelDurumu.bilgi : hazir && listeMetni(listesi, urun, m)}
          </span>
          <span className="sp" />
          {(yereldir ? yerelDurumu.modelVar : listesi?.durum === "hazir") && (
            <SimgeDugmesi
              simge="yenile"
              boyut={13}
              etiket={yereldir ? s.yenidenTara : m.yenile}
              onClick={yereldir ? yerel.onTara : yenile}
            />
          )}
          {!yanMi && (
            <SimgeDugmesi
              simge="key"
              boyut={13}
              etiket={a.sayfalar.hesaplar}
              onClick={onHesaplar}
            />
          )}
        </div>
        {projesiz && yanMi && disariOkurMu(ajan) && (
          <p className="sec-not">{projesizMetni.disariOkur(ad)}</p>
        )}
        {govde()}
      </>
    );
  };

  const otekiler: readonly { ajan: AjanTuru; durum: string; hazir: boolean }[] = [
    ...raporlar
      .filter(({ agent }) => agent !== secilenAjan)
      .map(({ agent, state }) => ({
        ajan: agent,
        durum: durumMetni(state, m, politika),
        hazir: kullanilabilirMi(state),
      })),
    ...(yerel && secilenAjan !== "local"
      ? [{ ajan: "local" as const, durum: yerelDurumu.kisa, hazir: yerelDurumu.modelVar }]
      : []),
  ];

  return (
    <div
      ref={kok}
      className={["sec-menu", dar && "dar", yer?.altta && "altta"].filter(Boolean).join(" ")}
      style={yer?.stil}
      role="dialog"
      aria-label={m.menu}
      onKeyDown={(olay) => tusla(olay, geriDon)}
    >
      <div
        className="sec-kutu sec-ana"
        tabIndex={-1}
        hidden={dar && yanda !== null}
        onPointerOver={(olay) => {
          // Over a row that opens nothing, what is open goes.
          if (!(olay.target as Element).closest(".sec-acan")) {
            dur(kapat);
          }
        }}
      >
        {kurallar && (
          <>
            <Secenek secili={kurallar.secili} onBas={kurallar.onSec}>
              <Simge ad="sliders" boyut={15} />
              <span className="sec-ad">{yonlendirme.kurallarSecsin}</span>
            </Secenek>
            <hr />
          </>
        )}
        {saglayici(secilenAjan, false)}
        {kalan.length > 0 && (
          <Acan {...acan("daha")}>
            <span>{m.dahaFazla}</span>
            <span className="sp" />
          </Acan>
        )}
        {cabalar && (
          <>
            <hr />
            <Acan {...acan("caba")}>
              <span>{m.caba}</span>
              <span className="sp" />
              <span className="sec-deger">
                {secilenCaba === null ? m.cabaVarsayilan : cabaAdi(m, secilenAjan, secilenCaba)}
              </span>
            </Acan>
          </>
        )}
        {otekiler.length > 0 && <hr />}
        {otekiler.map(({ ajan, durum, hazir }) => (
          <Acan key={ajan} etiket={`${AJAN_ADLARI[ajan].urun} · ${durum}`} {...acan(ajan)}>
            <AjanLogosu tur={ajan} boyut={16} halka="var(--surface)" />
            <span className={hazir ? undefined : "sec-soluk"}>{AJAN_ADLARI[ajan].ad}</span>
            <span className="sp" />
            {!hazir && <span className="sec-deger">{durum}</span>}
          </Acan>
        ))}
      </div>
      {yanda !== null && (
        <div className="sec-kutu sec-yan" tabIndex={-1} onPointerEnter={birak}>
          {dar && (
            <button type="button" className="sec-satir sec-geri" onClick={geriDon}>
              <Simge ad="chevr" boyut={15} />
              <span>{m.geri}</span>
            </button>
          )}
          {yanda === "caba" ? (
            cabalar && (
              <CabaSecimi
                ajan={secilenAjan}
                duzeyler={cabalar}
                secili={secilenCaba}
                onSec={(caba) => {
                  onCaba(caba);
                  geriDon();
                }}
              />
            )
          ) : yanda === "daha" ? (
            <fieldset className="sec-liste" aria-label={m.dahaFazla}>
              <ModelSatirlari
                modeller={kalan}
                secimYok={!elle}
                secili={secilenModel}
                onSec={(model) => secipDon(() => onModel(secilenAjan, model))}
              />
            </fieldset>
          ) : (
            saglayici(yanda, true)
          )}
        </div>
      )}
    </div>
  );
}

/** What is open beside the menu, and the pointer that rests on a row or leaves it. */
function useYanda(kok: React.RefObject<HTMLDivElement | null>) {
  const [yanda, setYanda] = useState<Yanda | null>(null);
  const [dar, setDar] = useState(false);
  const [yer, setYer] = useState<MenuYeri | null>(null);
  const zaman = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Where the focus goes once it is closed. */
  const donus = useRef<string | null>(null);
  const birak = () => clearTimeout(zaman.current);

  useLayoutEffect(() => {
    const en = kok.current?.parentElement?.clientWidth ?? 0;
    setDar(en > 0 && en < YAN_YANA_EN);
    setYer(menuYeri(kok.current));
    odakla(kok.current, ".sec-ana");
    return () => clearTimeout(zaman.current);
  }, [kok]);
  // Every time it is drawn: a list may have come, or another part been opened.
  useLayoutEffect(() => sigdir(kok.current));
  // Only once it is drawn again can the menu's own row have the focus.
  useLayoutEffect(() => {
    if (yanda === null && donus.current) {
      odakla(kok.current, ".sec-ana", donus.current);
      donus.current = null;
    }
  }, [kok, yanda]);

  const kapatip = (odak: string) => {
    birak();
    donus.current = document.activeElement?.closest(".sec-yan") ? odak : null;
    setYanda(null);
  };
  return {
    yanda,
    dar,
    yer,
    ac: (hedef: Yanda) => {
      birak();
      setYanda(hedef);
    },
    /** What was chosen is seen in the menu itself. */
    kapat: () => kapatip(SECILI),
    /** Back to the row that opened it. */
    geriDon: () => kapatip(`[data-yanda="${yanda}"]`),
    /** Does it once the pointer has rested; where one covers the other, only a press opens. */
    dur: (yap: () => void) => {
      birak();
      if (!dar) {
        zaman.current = setTimeout(yap, DURMA_MS);
      }
    },
    birak,
  };
}

interface MenuYeri {
  altta: boolean;
  stil: CSSProperties;
}

/**
 * Over the composer, or under it where that is in the middle of the page and there is more room.
 * With too little on both sides it lies over a part of the composer: every row is to be seen.
 */
function menuYeri(kok: HTMLElement | null): MenuYeri | null {
  const kutu = kok?.closest(".compwrap")?.querySelector(".comp")?.getBoundingClientRect();
  const cizgi = kok?.parentElement?.getBoundingClientRect().top;
  if (!kutu || cizgi === undefined) {
    return null;
  }
  const ustunde = cizgi - ARALIK - BASLIK_BOYU;
  const altinda = window.innerHeight - kutu.bottom - 2 * ARALIK;
  const altta = ustunde < RAHAT_BOY && altinda > ustunde;
  const yer = altta ? altinda : ustunde;
  const boy = Math.max(yer, Math.min(AZ_BOY, window.innerHeight - BASLIK_BOYU - ARALIK));
  const tasan = boy - yer;
  const yeri: CSSProperties = altta
    ? { top: kutu.bottom - cizgi + ARALIK - tasan }
    : tasan > 0
      ? { bottom: ARALIK - tasan }
      : {};
  return { altta, stil: { "--sec-boy": `${boy}px`, ...yeri } as CSSProperties };
}

/** Draws the menu smaller where it has less room than it needs, so that all its rows are seen. */
function sigdir(kok: HTMLElement | null): void {
  for (const kutu of kok?.querySelectorAll<HTMLElement>(".sec-kutu") ?? []) {
    kutu.style.zoom = "";
    kutu.style.maxHeight = "";
    const yer = Number.parseFloat(getComputedStyle(kutu).maxHeight);
    const boy = kutu.scrollHeight + kutu.offsetHeight - kutu.clientHeight;
    if (boy > yer) {
      const olcek = Math.max(EN_KUCUK, Math.floor((yer / boy) * 1000) / 1000);
      kutu.style.zoom = `${olcek}`;
      // The room is measured in the menu's own, smaller, pixels.
      kutu.style.maxHeight = `${yer / olcek}px`;
    }
  }
}

/** Moves the focus into a part of the menu once it is drawn, to what is chosen there. */
function odakla(kok: HTMLElement | null, kutu: string, once = SECILI): void {
  queueMicrotask(() => {
    const yer = kok?.querySelector<HTMLElement>(kutu);
    (
      yer?.querySelector<HTMLElement>(once) ??
      yer?.querySelector<HTMLElement>(".sec-satir, .btn") ??
      yer
    )?.focus();
  });
}

/** Up and down along the rows, right into what a row opens and left out of it; digits pick. */
function tusla(olay: KeyboardEvent, geriDon: () => void): void {
  const odak = document.activeElement as HTMLElement;
  const kutu = odak.closest<HTMLElement>(".sec-kutu");
  if (!kutu || olay.ctrlKey || olay.altKey || olay.metaKey) {
    return;
  }
  const adim = { ArrowUp: -1, ArrowDown: 1 }[olay.key];
  if (adim) {
    olay.preventDefault();
    const satirlar = [...kutu.querySelectorAll<HTMLElement>("button:enabled")];
    satirlar[satirlar.indexOf(odak) + adim]?.focus();
  } else if (olay.key === "ArrowRight" && odak.matches(".sec-acan")) {
    olay.preventDefault();
    odak.click();
  } else if (olay.key === "ArrowLeft" && kutu.matches(".sec-yan")) {
    olay.preventDefault();
    geriDon();
  } else if (/^[1-9]$/.test(olay.key)) {
    const satir = kutu.querySelector<HTMLElement>(`[aria-keyshortcuts="${olay.key}"]`);
    if (satir) {
      olay.preventDefault();
      satir.click();
    }
  }
}

function durumMetni(durum: AgentState, m: SecimMetinleri, politika: PolitikaMetinleri): string {
  return {
    not_allowed: politika.ajanDurumu,
    ready: m.hazir,
    // Only the start of a session says so; the account itself is there.
    container_not_ready: m.hazir,
    version_untested: m.denenmemis,
    login_required: m.giris,
    cli_missing: m.kuruluDegil,
    version_unsupported: m.surumEski,
  }[durum.status];
}

const listeSuruyorMu = (liste: ModelListesi | undefined): boolean =>
  liste === undefined ||
  liste.durum === "yukleniyor" ||
  (liste.durum === "hazir" && liste.yenileme === "suruyor");

/** What is worth saying of the list; one that is there says it by itself. */
function listeMetni(
  liste: ModelListesi | undefined,
  urun: string,
  m: SecimMetinleri,
): string | null {
  switch (liste?.durum) {
    case "hazir":
      return { suruyor: m.yenileniyor, olmadi: m.yenilenemedi, yok: null }[liste.yenileme ?? "yok"];
    case "alinamadi":
      return m.listeYok;
    default:
      return m.yukleniyor(urun);
  }
}
