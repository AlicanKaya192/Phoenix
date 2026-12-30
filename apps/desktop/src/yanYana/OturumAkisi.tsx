import { useEffect } from "react";
import { AlintiAlani, type AlintiIslevleri } from "../alinti/AlintiAlani";
import {
  type AyarTaslagi,
  AyarTaslagiBaglami,
  type TaslakIslevleri,
} from "../ayarTaslagi/taslakDurumu";
import { type BeceriOnerisi, BeceriOnerisiBaglami } from "../beceriOnerisi/oneriDurumu";
import { DevirBaglami, type DevirIslevleri } from "../devir/baglam";
import { CevapEylemleri } from "../devir/CevapEylemleri";
import { sonBitenCevap } from "../durum/devir";
import { sessizCalisma } from "../durum/sessizCalisma";
import {
  type AjanBlogu,
  bitenMetin,
  type GidenDevir,
  type Izin,
  type Sir,
  type SohbetDurumu,
  type Soru,
  sohbetDurumu,
  sonBitenMetin,
} from "../durum/sohbet";
import { devredilensiz } from "../durum/yanSozler";
import { OturumHafizasi } from "../hafiza/HafizaSatiri";
import type { HafizaSor } from "../hafiza/istek";
import { KopmaBaglami } from "../kopma/baglam";
import { KurulumBaglami, type KurulumIslevleri } from "../kurulumOnerisi/kurulumDurumu";
import { type AjanTuru, aracAlirMi } from "../ortak/ajanlar";
import { eskiPlanKimligi, PlanPaneliBaglami } from "../plan/acikPlan";
import type { Plan } from "../plan/planDurumu";
import { DosyaEkleBaglami } from "../projesiz/KlasorDisiKarti";
import type { Decision } from "../protokol/uretilen/Decision";
import type { DraftAnswer } from "../protokol/uretilen/DraftAnswer";
import type { Event } from "../protokol/uretilen/Event";
import type { SkillProblem } from "../protokol/uretilen/SkillProblem";
import { Akis } from "../sohbet/Akis";
import { dosyaYazarMi, KlasorBaglami } from "../sohbet/arac";
import { SessizSatir } from "../sohbet/SessizSatir";
import type { SirDegerleri } from "../sohbet/SirKarti";
import type { SoruYanitlari } from "../sohbet/SoruKarti";
import { type Hatirlat, HatirlatBaglami } from "../tetik/HatirlatDugmesi";

/** A session a pane shows, with what its events add up to. */
export interface AcikOturum {
  kimlik: string;
  baslik: string;
  ajan: AjanTuru;
  olaylar: readonly Event[];
  durum: SohbetDurumu;
  /** Whether it can be written to and answered; the CLI's own sessions are only read. */
  yazilabilir: boolean;
}

/** What a session's flow asks for; each names the session or the request it is about. */
export interface OturumEylemleri {
  /** What decides is absent in a tab of the browser that may not; it is done in the window. */
  izinYanitla?: (izin: Izin, karar: Decision) => Promise<void>;
  sirYanitla?: (sir: Sir, degerler: SirDegerleri) => Promise<void>;
  soruYanitla: (soru: Soru, yanitlar: SoruYanitlari) => Promise<void>;
  planYanitla?: (plan: Plan, onay: boolean) => Promise<void>;
  /** The panel beside the chat: the plan open in it, and the way there; `null` opens the latest. */
  planPaneli: { acik: string | null; ac: (eski: string | null) => void };
  /** One and the same function as long as the core is the same. */
  hafizaSor: HafizaSor;
  /** The look a draft of settings is held against, and what its card can do. */
  ayarTaslagi: Omit<TaslakIslevleri, "yanitla"> & {
    yanitla?: (oturum: string, taslak: AyarTaslagi, yanit: DraftAnswer) => Promise<void>;
  };
  /** Adds a suggested skill or puts it aside; resolves to why it was not added. */
  beceriOnerisi?: (
    oturum: string,
    oneri: BeceriOnerisi,
    ekle: boolean,
  ) => Promise<SkillProblem | null>;
  /** What the cards that set Phoenix up do in a session. */
  kurulum?: (oturum: string) => KurulumIslevleri;
  /** Has the calls made again that were cut off at the event `seq`. */
  yaridaKalaniYinele: (oturum: string, seq: number) => Promise<void>;
  /** Opens the session to write in it. */
  mesajYaz: (oturum: string) => void;
  yeniOturum: () => void;
  durdur: (oturum: string) => void;
  /** Shows what changed in the session's folder. */
  farkiAc: (oturum: string) => void;
  /** Opens the handoff dialog for the session's last reply. */
  devret: (oturum: string) => void;
  yenidenDevret: (oturum: string, devir: GidenDevir, not: string) => void;
  /** Reads the record of a session the shown one handed work to. */
  kaydiniOku: (oturum: string) => void;
  /** Starts a branch after the message with that number in the session's record. */
  catalla: (oturum: string, seq: number) => void;
  /** Keeps words as a standing order of the session's project; absent where that is off. */
  hatirlat: (oturum: string) => Hatirlat | undefined;
  /** Copies files into the session's folder; absent for a session with a project. */
  dosyaEkle: (oturum: string) => (() => void) | undefined;
  /** What can be done with words selected in the session's messages. */
  alinti: (oturum: string) => AlintiIslevleri;
}

/** Whether the session can have branches; a local model and a plugin's agent know of none. */
export function catallanabilirMi({
  yazilabilir,
  ajan,
}: Pick<AcikOturum, "yazilabilir" | "ajan">): boolean {
  return yazilabilir && aracAlirMi(ajan);
}

const durumlar = new WeakMap<readonly Event[], { ajan: AjanTuru; durum: SohbetDurumu }>();

/** `sohbetDurumu`, once per set of events: every key typed draws all the panes again. */
export function oturumDurumu(olaylar: readonly Event[], ajan: AjanTuru): SohbetDurumu {
  const bilinen = durumlar.get(olaylar);
  if (bilinen?.ajan === ajan) {
    return bilinen.durum;
  }
  const butunu = sohbetDurumu(olaylar, ajan);
  const durum = { ...butunu, ogeler: devredilensiz(butunu.ogeler) };
  durumlar.set(olaylar, { ajan, durum });
  return durum;
}

/** The reply that can be handed over; a running turn has no finished work yet. */
export function devredilecekCevap({ yazilabilir, durum, olaylar }: AcikOturum): string | null {
  return devredilebilirMi({ yazilabilir, durum }) ? sonBitenCevap(olaylar) : null;
}

export function devredilebilirMi({
  yazilabilir,
  durum,
}: Pick<AcikOturum, "yazilabilir" | "durum">): boolean {
  return yazilabilir && !durum.turSuruyor;
}

/** Where the session's agent said it works. */
function calismaKlasoru(olaylar: readonly Event[]): string | null {
  const baslangic = olaylar.find((olay) => olay.type === "session_started");
  return baslangic?.type === "session_started" ? baslangic.cwd : null;
}

function dosyaDegistirdiMi(olaylar: readonly Event[]): boolean {
  return olaylar.some((olay) => olay.type === "tool_started" && dosyaYazarMi(olay.tool));
}

interface OturumAkisiProps {
  oturum: AcikOturum;
  eylemler: OturumEylemleri;
  devirler: Omit<DevirIslevleri, "onYenidenDevret">;
}

/** One session's flow and everything that can be done in it; it knows no other session. */
export function OturumAkisi({ oturum, eylemler, devirler }: OturumAkisiProps) {
  const { kimlik, durum, yazilabilir } = oturum;
  const { kaydiniOku, ayarTaslagi, beceriOnerisi } = eylemler;
  const taslagiYanitla = ayarTaslagi.yanitla;
  const klasor = calismaKlasoru(oturum.olaylar);

  // How a handoff went is in the receiver's record.
  const alicilar = durum.ogeler
    .flatMap((oge) => (oge.tur === "gidenDevir" ? [oge.alici] : []))
    .join(" ");
  useEffect(() => {
    for (const alici of new Set(alicilar.split(" ").filter(Boolean))) {
      kaydiniOku(alici);
    }
  }, [kaydiniOku, alicilar]);

  const oneriler = durum.ogeler.flatMap((oge) =>
    oge.tur === "ajan"
      ? oge.parcalar.flatMap((parca) => (parca.tur === "hafiza" ? [parca.kimlik] : []))
      : [],
  );

  const sessiz = yazilabilir && durum.turSuruyor ? sessizCalisma(oturum.olaylar) : null;
  const sonCevap = devredilecekCevap(oturum);
  const kopyala = (metin: string) => void navigator.clipboard.writeText(metin);
  const catallama = (yer: { seq: number } | null) =>
    yer && catallanabilirMi(oturum) ? () => eylemler.catalla(kimlik, yer.seq) : undefined;
  const eskiCevapEylemleri = (blok: AjanBlogu) => {
    const cevap = yazilabilir ? bitenMetin(blok, durum.bitenSeq) : null;
    return (
      cevap && (
        <CevapEylemleri eski onKopyala={() => kopyala(cevap.metin)} onCatalla={catallama(cevap)} />
      )
    );
  };
  return (
    <DevirBaglami
      // Events are numbered alike in every session: without this a card would keep
      // what was typed or pressed in it when another session's card takes its place.
      key={kimlik}
      value={{
        ...devirler,
        onYenidenDevret: (devir, not) => eylemler.yenidenDevret(kimlik, devir, not),
      }}
    >
      <KlasorBaglami value={klasor}>
        <HatirlatBaglami value={(yazilabilir && eylemler.hatirlat(kimlik)) || null}>
          <DosyaEkleBaglami value={eylemler.dosyaEkle(kimlik)}>
            <OturumHafizasi oturum={kimlik} oneriler={oneriler} sor={eylemler.hafizaSor}>
              <AyarTaslagiBaglami
                value={{
                  simdi: ayarTaslagi.simdi,
                  sayfaAc: ayarTaslagi.sayfaAc,
                  yanitla:
                    yazilabilir && taslagiYanitla
                      ? (taslak, yanit) => taslagiYanitla(kimlik, taslak, yanit)
                      : undefined,
                }}
              >
                <BeceriOnerisiBaglami
                  value={
                    yazilabilir && beceriOnerisi
                      ? (oneri, ekle) => beceriOnerisi(kimlik, oneri, ekle)
                      : null
                  }
                >
                  <KurulumBaglami value={(yazilabilir && eylemler.kurulum?.(kimlik)) || null}>
                    <KopmaBaglami
                      value={
                        yazilabilir
                          ? {
                              yinele: (seq) => eylemler.yaridaKalaniYinele(kimlik, seq),
                              mesajYaz: () => eylemler.mesajYaz(kimlik),
                              yeniOturum: eylemler.yeniOturum,
                            }
                          : null
                      }
                    >
                      <AlintiAlani {...eylemler.alinti(kimlik)}>
                        <PlanPaneliBaglami
                          value={{
                            acik: eylemler.planPaneli.acik,
                            ac: (plan) =>
                              eylemler.planPaneli.ac(eskiPlanKimligi(durum.ogeler, plan)),
                          }}
                        >
                          <Akis
                            ogeler={durum.ogeler}
                            izinYanitla={yazilabilir ? eylemler.izinYanitla : undefined}
                            sirYanitla={yazilabilir ? eylemler.sirYanitla : undefined}
                            soruYanitla={yazilabilir ? eylemler.soruYanitla : undefined}
                            planYanitla={yazilabilir ? eylemler.planYanitla : undefined}
                            oturumuDurdur={yazilabilir ? () => eylemler.durdur(kimlik) : undefined}
                            cevapEylemleri={
                              sonCevap !== null && (
                                <CevapEylemleri
                                  onKopyala={() => kopyala(sonCevap)}
                                  onCatalla={catallama(sonBitenMetin(durum))}
                                  onDevret={() => eylemler.devret(kimlik)}
                                  onFark={
                                    dosyaDegistirdiMi(oturum.olaylar)
                                      ? () => eylemler.farkiAc(kimlik)
                                      : undefined
                                  }
                                />
                              )
                            }
                            blokEylemleri={eskiCevapEylemleri}
                          />
                          {sessiz && (
                            <SessizSatir
                              ajan={durum.ajan}
                              model={durum.model}
                              ne={sessiz}
                              ilk={durum.ogeler.at(-1)?.tur !== "ajan"}
                            />
                          )}
                        </PlanPaneliBaglami>
                      </AlintiAlani>
                    </KopmaBaglami>
                  </KurulumBaglami>
                </BeceriOnerisiBaglami>
              </AyarTaslagiBaglami>
            </OturumHafizasi>
          </DosyaEkleBaglami>
        </HatirlatBaglami>
      </KlasorBaglami>
    </DevirBaglami>
  );
}
