import { useCallback, useEffect, useState } from "react";
import { AjanModelMenusu, type ModelListesi } from "../ajanSecimi/AjanModelMenusu";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { Ayarlar, type CanliSayfa } from "../ayarlar/Ayarlar";
import { BaglantiKartlari } from "../baglanti/BaglantiKartlari";
import { useBaglantiMetinleri } from "../baglanti/metinler";
import { DevirBaglami, type DevirIslevleri } from "../devir/baglam";
import { CanliDevir } from "../devir/CanliDevir";
import { CevapEylemleri } from "../devir/CevapEylemleri";
import { BekleyenDevirler } from "../devir/DevirSatirlari";
import { DISCORD_KIMLIGI, useDiscordDurumu } from "../discord/useDiscordDurumu";
import { devirSonucu, sonBitenCevap } from "../durum/devir";
import { oturumGruplari } from "../durum/oturumlar";
import { type Izin, type Sir, sohbetDurumu } from "../durum/sohbet";
import { Kullanim } from "../kullanim/Kullanim";
import { enYeniKotalar } from "../kullanim/kota";
import { CanliOda } from "../oda/CanliOda";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { PencereBaglami, usePencere } from "../pencere/usePencere";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { Decision } from "../protokol/uretilen/Decision";
import type { Delivery } from "../protokol/uretilen/Delivery";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { AjanDurumuKarti, hazirDegilMi } from "../sohbet/AjanDurumuKarti";
import { BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { Akis } from "../sohbet/Akis";
import { GonderimSecici } from "../sohbet/GonderimSecici";
import { ajanSatiri, IlkAcilis } from "../sohbet/IlkAcilis";
import { Kim } from "../sohbet/Kim";
import { Kuyruk } from "../sohbet/Kuyruk";
import { useSohbetMetinleri } from "../sohbet/metinler";
import type { SirDegerleri } from "../sohbet/SirKarti";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import {
  applyTheme,
  resolveTheme,
  savedThemeChoice,
  saveThemeChoice,
  type ThemeChoice,
} from "../tema/tema";
import { Cerceve } from "./Cerceve";
import { IceAktarma } from "./IceAktarma";
import { KenarCubugu, type SatirGrubu } from "./KenarCubugu";
import type { Kabuk } from "./kabuk";

/** The part of the client the window uses; tests pass a fake core. */
export type Cekirdek = Pick<Istemci, "baslat" | "istek" | "olaylariDinle" | "olaylariTamamla">;

/** Started when the user picks no other agent. */
const VARSAYILAN_AJAN: AjanTuru = "claude";

/** Only Claude's own earlier sessions can be listed and read. */
const GECMIS_AJANI: AjanTuru = "claude";

/** Sidebar ids of the CLI's own sessions, kept apart from Phoenix's session ids. */
const CLI_ONEKI = "cli:";

function cliOturumuMu(kimlik: string | null): kimlik is string {
  return kimlik?.startsWith(CLI_ONEKI) ?? false;
}

/** A CLI session as the sidebar lists Phoenix's own: by title, folder and last activity. */
function ozet(girdi: AgentHistoryEntry): SessionSummary {
  return {
    session_id: CLI_ONEKI + girdi.agent_session_id,
    title: girdi.title,
    cwd: girdi.cwd,
    agent: girdi.agent,
    started_at_ms: girdi.last_active_ms,
    last_event_at_ms: girdi.last_active_ms,
    running: false,
  };
}

/** A transcript read from the CLI, numbered the way the chat view reads events. */
function dokumOlaylari(kimlik: string, dokum: readonly EventKind[]): Event[] {
  return dokum.map((tur, sira) => ({ seq: sira + 1, session_id: kimlik, at_ms: 0, ...tur }));
}

interface CanliUygulamaProps {
  cekirdek: Cekirdek;
  kabuk: Kabuk;
  /** The application the Discord profile shows; `null` when there is none. */
  discordKimligi?: string | null;
  simdi?: () => Date;
}

/** The last part of a folder path, as the sidebar names a project. */
function klasorAdi(yol: string): string {
  return yol.split(/[\\/]/).filter(Boolean).at(-1) ?? yol;
}

/** Whether the system prefers dark colours; a page without the media query counts as dark. */
function sistemKoyuMu(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
}

/** Whether the core would start the agent; an untested newer version runs with a warning. */
function kullanilabilir({ state }: AgentReport): boolean {
  return state.status === "ready" || state.status === "version_untested";
}

function olayEkle(onceki: Map<string, Event[]>, olay: Event): Map<string, Event[]> {
  const sonraki = new Map(onceki);
  sonraki.set(olay.session_id, [...(onceki.get(olay.session_id) ?? []), olay]);
  return sonraki;
}

/** The interface connected to the core, in the desktop window. */
export function CanliUygulama(ozellikler: CanliUygulamaProps) {
  return (
    <PencereBaglami value={usePencere(ozellikler.kabuk)}>
      <CanliEkranlar {...ozellikler} />
    </PencereBaglami>
  );
}

function CanliEkranlar({
  cekirdek,
  kabuk,
  discordKimligi = DISCORD_KIMLIGI,
  simdi = () => new Date(),
}: CanliUygulamaProps) {
  const m = useSohbetMetinleri();
  const secimMetni = useSecimMetinleri();
  const baglantiMetni = useBaglantiMetinleri();
  const [proje, setProje] = useState<string | null>(null);
  const [oturumlar, setOturumlar] = useState<SessionSummary[]>([]);
  const [canliOlaylar, setCanliOlaylar] = useState(new Map<string, Event[]>());
  const [secili, setSecili] = useState<string | null>(null);
  const [baslatmaHatasi, setBaslatmaHatasi] = useState<IstekHatasi | null>(null);
  const [metin, setMetin] = useState("");
  const [ajanRaporlari, setAjanRaporlari] = useState<AgentReport[] | null>(null);
  // Agents newer than any tested one, which the user chose to use anyway.
  const [kabulEdilenler, setKabulEdilenler] = useState<ReadonlySet<AjanTuru>>(new Set());
  const [kartlarAcik, setKartlarAcik] = useState(false);
  const [kayitliKotalar, setKayitliKotalar] = useState<AgentQuota[]>([]);
  const [secilenAjan, setSecilenAjan] = useState<AjanTuru>(VARSAYILAN_AJAN);
  // An agent without an entry picks its own model.
  const [secilenModeller, setSecilenModeller] = useState(new Map<AjanTuru, AgentModel>());
  const [modelListeleri, setModelListeleri] = useState(new Map<AjanTuru, ModelListesi>());
  // The agent of each session this window started, until the core lists it.
  const [baslatilanlar, setBaslatilanlar] = useState(new Map<string, AjanTuru>());
  const [baslatilamayan, setBaslatilamayan] = useState<AjanTuru>(VARSAYILAN_AJAN);
  const [gecmis, setGecmis] = useState<AgentHistoryEntry[]>([]);
  const [dokumler, setDokumler] = useState(new Map<string, EventKind[]>());
  const [iceAktarmaAcik, setIceAktarmaAcik] = useState(false);
  const [gonderim, setGonderim] = useState<Delivery>("queue");
  const [acikAyar, setAcikAyar] = useState<CanliSayfa | null>(null);
  const [odaAcik, setOdaAcik] = useState(false);
  const [devirAcik, setDevirAcik] = useState(false);
  // The choice lasts while the window is open; nothing stores it yet.
  const [tema, setTema] = useState<ThemeChoice>(savedThemeChoice);
  const discord = useDiscordDurumu(kabuk, discordKimligi, canliOlaylar);

  const listeyiYenile = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_sessions" });
    if (cevap.type === "sessions") {
      setOturumlar(cevap.sessions);
    }
  }, [cekirdek]);

  const ajanlariTara = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "agent_status" });
    if (cevap.type === "agent_status") {
      setAjanRaporlari(cevap.agents);
    }
  }, [cekirdek]);

  const kotalariYenile = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "agent_quota" });
    if (cevap.type === "agent_quota") {
      setKayitliKotalar(cevap.quotas);
    }
  }, [cekirdek]);

  const modelleriListele = useCallback(
    async (ajan: AjanTuru) => {
      const yaz = (liste: ModelListesi) =>
        setModelListeleri((onceki) => new Map(onceki).set(ajan, liste));
      yaz({ durum: "yukleniyor" });
      try {
        const cevap = await cekirdek.istek({ method: "list_models", params: { agent: ajan } });
        if (cevap.type === "models") {
          yaz({ durum: "hazir", modeller: cevap.models });
        }
      } catch (hata) {
        yaz({ durum: "alinamadi" });
        if (!(hata instanceof IstekHatasi)) {
          throw hata;
        }
      }
    },
    [cekirdek],
  );

  const gecmisiYenile = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_agent_history" });
    if (cevap.type === "agent_history") {
      setGecmis(cevap.entries);
    }
  }, [cekirdek]);

  useEffect(() => {
    const birak = cekirdek.olaylariDinle((olay) =>
      setCanliOlaylar((onceki) => olayEkle(onceki, olay)),
    );
    const hazirla = () =>
      Promise.all([listeyiYenile(), ajanlariTara(), gecmisiYenile(), kotalariYenile()]);
    cekirdek.baslat().then(hazirla, (hata: unknown) => {
      console.error("phoenix: could not connect to the core", hata);
    });
    return birak;
  }, [cekirdek, listeyiYenile, ajanlariTara, gecmisiYenile, kotalariYenile]);

  const ajanYok =
    ajanRaporlari !== null &&
    !ajanRaporlari.some(
      (rapor) =>
        rapor.state.status === "ready" ||
        (kullanilabilir(rapor) && kabulEdilenler.has(rapor.agent)),
    );
  // They stay when an agent gets connected, so its card is seen to light up.
  useEffect(() => {
    if (ajanYok) {
      setKartlarAcik(true);
    }
  }, [ajanYok]);

  const kartlarGorunur =
    ajanRaporlari !== null && secili === null && !baslatmaHatasi && (ajanYok || kartlarAcik);
  // The user installs, updates and signs in elsewhere and then comes back here.
  useEffect(() => {
    if (!kartlarGorunur) {
      return;
    }
    const tara = () => void ajanlariTara();
    window.addEventListener("focus", tara);
    return () => window.removeEventListener("focus", tara);
  }, [kartlarGorunur, ajanlariTara]);

  // The CLI's own sessions are shown where the CLI keeps them, and only read.
  const yazilabilir = !cliOturumuMu(secili);
  const listedekiler = gecmis.filter((girdi) => girdi.in_list).map(ozet);
  const tumOturumlar = [...oturumlar, ...listedekiler];
  const seciliOlaylar = cliOturumuMu(secili)
    ? dokumOlaylari(secili, dokumler.get(secili) ?? [])
    : (canliOlaylar.get(secili ?? "") ?? []);
  const oturum = tumOturumlar.find((aday) => aday.session_id === secili);
  const oturumAjani = (aday: SessionSummary): AjanTuru =>
    aday.agent ?? baslatilanlar.get(aday.session_id) ?? VARSAYILAN_AJAN;
  // Unknown for a moment after a session starts elsewhere; its usage waits until it is listed.
  const bilinenAjan = (kimlik: string): AjanTuru | null =>
    oturumlar.find((aday) => aday.session_id === kimlik)?.agent ??
    baslatilanlar.get(kimlik) ??
    null;
  const seciliAjan = oturum
    ? oturumAjani(oturum)
    : (baslatilanlar.get(secili ?? "") ?? VARSAYILAN_AJAN);
  const durum = secili ? sohbetDurumu(seciliOlaylar, seciliAjan) : null;
  const oturumBasligi = (aday: SessionSummary): string => aday.title || m.yeniOturum;

  // How a handoff went is in the receiver's record.
  const devirAlicilari = (durum?.ogeler ?? [])
    .flatMap((oge) => (oge.tur === "gidenDevir" ? [oge.alici] : []))
    .join(" ");
  useEffect(() => {
    for (const kimlik of new Set(devirAlicilari.split(" ").filter(Boolean))) {
      void cekirdek.olaylariTamamla(kimlik);
    }
  }, [cekirdek, devirAlicilari]);

  const oturumBaslat = async (istem: string) => {
    if (!proje) {
      return;
    }
    const ajan = secilenAjan;
    try {
      const cevap = await cekirdek.istek({
        method: "start_session",
        // The agent page is not built yet: only the permission settings hold the agent back.
        params: {
          cwd: proje,
          prompt: istem,
          agent: ajan,
          model: secilenModeller.get(ajan)?.id ?? null,
          definition_id: null,
        },
      });
      if (cevap.type === "session_started") {
        setBaslatilanlar((onceki) => new Map(onceki).set(cevap.session_id, ajan));
        setSecili(cevap.session_id);
        setBaslatmaHatasi(null);
        setMetin("");
        void listeyiYenile();
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      setBaslatilamayan(ajan);
      setBaslatmaHatasi(hata);
    }
  };

  const gonder = async () => {
    if (secili === null) {
      await oturumBaslat(metin);
      return;
    }
    // A message written while a turn runs is delivered as the user picked; an idle
    // session takes it at once, and a session that has ended is continued by the core
    // where its agent left off.
    await cekirdek.istek({
      method: "send_message",
      params: { session_id: secili, text: metin, delivery: gonderim },
    });
    setMetin("");
    // Interrupting is a strong choice; it applies to one message only.
    setGonderim("queue");
  };

  const izinYanitla = async (izin: Izin, karar: Decision) => {
    await cekirdek.istek({
      method: "answer_permission",
      params: { request_id: izin.istekKimligi, fingerprint: izin.parmakIzi, decision: karar },
    });
  };

  // The values go straight to the core; nothing here keeps or logs them.
  const sirYanitla = async (sir: Sir, degerler: SirDegerleri) => {
    await cekirdek.istek({
      method: "answer_secret",
      params: { request_id: sir.istekKimligi, fingerprint: sir.parmakIzi, values: degerler },
    });
  };

  const oturumuDurdur = async () => {
    if (secili) {
      await cekirdek.istek({ method: "stop_session", params: { session_id: secili } });
    }
  };

  const klasorSec = async () => {
    const yol = await kabuk.klasorSec();
    if (yol) {
      setProje(yol);
    }
  };

  const cliOturumunuOku = async (kimlik: string) => {
    const cevap = await cekirdek.istek({
      method: "read_agent_history",
      params: { agent: GECMIS_AJANI, agent_session_id: kimlik.slice(CLI_ONEKI.length) },
    });
    if (cevap.type === "agent_transcript") {
      setDokumler((onceki) => new Map(onceki).set(kimlik, cevap.events));
    }
  };

  const yenidenDevret: DevirIslevleri["onYenidenDevret"] = async (devir, note) => {
    if (!secili) {
      return;
    }
    try {
      await cekirdek.istek({
        method: "hand_off",
        params: { from_session_id: secili, to_session_id: devir.alici, note },
      });
    } catch (hata) {
      // The chat shows the new attempt as not delivered too.
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
    }
  };

  const yeniOturumEkrani = () => {
    setSecili(null);
    setBaslatmaHatasi(null);
    setKartlarAcik(false);
  };

  const kartlariAc = () => {
    yeniOturumEkrani();
    setKartlarAcik(true);
  };

  const ajanlaBasla = (ajan: AjanTuru) => {
    setKabulEdilenler((onceki) => new Set(onceki).add(ajan));
    setSecilenAjan(ajan);
    setKartlarAcik(false);
  };

  const girisYap = async (ajan: AjanTuru) => {
    await kabuk.girisTerminaliAc(ajan);
    await ajanlariTara();
  };

  const oturumSec = (kimlik: string) => {
    setSecili(kimlik);
    setBaslatmaHatasi(null);
    if (cliOturumuMu(kimlik)) {
      void cliOturumunuOku(kimlik);
    } else {
      void cekirdek.olaylariTamamla(kimlik);
    }
  };

  const listeyeEkle = async (kimlikler: string[]) => {
    await cekirdek.istek({
      method: "add_agent_sessions",
      params: { agent: GECMIS_AJANI, agent_session_ids: kimlikler },
    });
    await gecmisiYenile();
    setIceAktarmaAcik(false);
  };

  const temaSec = (secim: ThemeChoice) => {
    setTema(secim);
    saveThemeChoice(secim);
    applyTheme(resolveTheme(secim, sistemKoyuMu()));
  };

  const gruplar: SatirGrubu[] = oturumGruplari(tumOturumlar, simdi()).map((grup) => ({
    grup: grup.grup,
    satirlar: grup.oturumlar.map((aday) => ({
      kimlik: aday.session_id,
      baslik: oturumBasligi(aday),
      ajanlar: [oturumAjani(aday)],
      rozet: null,
    })),
  }));
  const projeAdi = oturum ? klasorAdi(oturum.cwd) : proje ? klasorAdi(proje) : m.projeSecilmedi;
  const turSuruyor = yazilabilir && durum?.turSuruyor === true;
  const gonderimMetni: Record<Delivery, { yerTutucu: string; eylem: string }> = {
    queue: { yerTutucu: m.yerTutucuKuyruk, eylem: m.eylemKuyruk },
    interject: { yerTutucu: m.yerTutucuAraya, eylem: m.eylemAraya },
    interrupt: { yerTutucu: m.yerTutucuKes, eylem: m.eylemKes },
  };
  const yazmaKapali = ajanYok && kartlarGorunur;
  const ipucu = yazmaKapali
    ? baglantiMetni.ipucu(projeAdi)
    : !yazilabilir
      ? m.ipucuSaltOkunur(projeAdi)
      : turSuruyor
        ? m.ipucuTurSuruyor(projeAdi, gonderimMetni[gonderim].eylem)
        : m.ipucu(projeAdi);
  const yerTutucu = yazmaKapali
    ? baglantiMetni.yerTutucu
    : turSuruyor
      ? gonderimMetni[gonderim].yerTutucu
      : undefined;

  const modelSec = (ajan: AjanTuru, model: AgentModel | null) => {
    setSecilenAjan(ajan);
    setSecilenModeller((onceki) => {
      const sonraki = new Map(onceki);
      if (model) {
        sonraki.set(ajan, model);
      } else {
        sonraki.delete(ajan);
      }
      return sonraki;
    });
  };

  // A running turn has no finished work to hand over yet.
  const devredilebilir = secili !== null && yazilabilir && durum?.turSuruyor === false;
  const sonCevap = devredilebilir ? sonBitenCevap(seciliOlaylar) : null;
  const devirIslevleri: DevirIslevleri = {
    sonuc: (devir) => devirSonucu(canliOlaylar.get(devir.alici) ?? [], devir.devirKimligi),
    baslik: (kimlik) => {
      const bulunan = oturumlar.find((aday) => aday.session_id === kimlik);
      return bulunan ? oturumBasligi(bulunan) : null;
    },
    onAc: oturumSec,
    onYenidenDevret: yenidenDevret,
    simdi: simdi(),
  };
  const devriAc = () => {
    setDevirAcik(true);
    void listeyiYenile();
  };

  const kotalar = enYeniKotalar(kayitliKotalar, canliOlaylar, bilinenAjan);

  // The menu shows this shortcut.
  useEffect(() => {
    const tus = (olay: KeyboardEvent) => {
      if ((olay.ctrlKey || olay.metaKey) && olay.key === ",") {
        olay.preventDefault();
        setAcikAyar("genel");
      }
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, []);

  if (acikAyar) {
    return (
      <Ayarlar
        cekirdek={cekirdek}
        kabuk={kabuk}
        ajanRaporlari={ajanRaporlari}
        kotalar={kotalar}
        onYenidenTara={() => void ajanlariTara()}
        onGiris={(ajan) => void girisYap(ajan)}
        onSayfaAc={(adres) => void kabuk.disaridaAc(adres)}
        discord={discord}
        tema={tema}
        onTema={temaSec}
        ilkSayfa={acikAyar}
        onKapat={() => setAcikAyar(null)}
        simdi={simdi}
      />
    );
  }

  if (odaAcik) {
    return (
      <CanliOda
        cekirdek={cekirdek}
        proje={projeAdi}
        oturumlar={oturumlar}
        olaylar={canliOlaylar}
        onListeyiYenile={listeyiYenile}
        onKapat={() => setOdaAcik(false)}
        izinYanitla={izinYanitla}
        sirYanitla={sirYanitla}
        simdi={simdi}
      />
    );
  }

  return (
    <BaglantiAcBaglami value={(adres) => void kabuk.disaridaAc(adres)}>
      <Cerceve
        menu={{
          onClaudeOturumlari: () => {
            void gecmisiYenile();
            setIceAktarmaAcik(true);
          },
          onAyarlar: () => setAcikAyar("genel"),
          onHakkinda: () => setAcikAyar("hakkinda"),
        }}
        kenar={
          <KenarCubugu
            proje={proje ? { ad: klasorAdi(proje), yol: proje } : null}
            gruplar={gruplar}
            seciliKimlik={secili}
            ajanOzeti={ajanYok ? baglantiMetni.hazirYok : null}
            kullaniciOzeti={ajanYok ? baglantiMetni.bagliAjanYok : null}
            telefonBagli={false}
            kullanim={
              <Kullanim
                raporlar={ajanRaporlari ?? []}
                kotalar={kotalar}
                onBagla={kartlariAc}
                simdi={simdi}
              />
            }
            onProjeSec={() => void klasorSec()}
            onOturumSec={oturumSec}
            onYeniOturum={yeniOturumEkrani}
            onAyarlar={() => setAcikAyar("genel")}
          />
        }
      >
        <SohbetEkrani
          ust={
            <UstSerit
              baslik={oturum ? oturumBasligi(oturum) : m.yeniOturum}
              dal={null}
              ajanlar={secili ? [seciliAjan] : []}
              onKontrolOdasi={() => setOdaAcik(true)}
              onDevret={devredilebilir ? devriAc : undefined}
            />
          }
          yazmaKutusu={
            <YazmaKutusu
              metin={metin}
              onMetin={setMetin}
              onGonder={
                yazilabilir && !yazmaKapali && (secili || proje) ? () => void gonder() : undefined
              }
              ipucu={ipucu}
              baglam={durum?.baglam ?? null}
              model={durum?.model ?? AJAN_ADLARI[seciliAjan].ad}
              ajanSecici={
                secili === null && ajanRaporlari
                  ? {
                      etiket: yazmaKapali
                        ? baglantiMetni.ajanBagliDegil
                        : (secilenModeller.get(secilenAjan)?.name ??
                          secimMetni.cipVarsayilan(AJAN_ADLARI[secilenAjan].ad)),
                      menu: (kapat) => (
                        <AjanModelMenusu
                          raporlar={ajanRaporlari}
                          secilenAjan={secilenAjan}
                          secilenModel={secilenModeller.get(secilenAjan) ?? null}
                          listeler={modelListeleri}
                          onAjan={setSecilenAjan}
                          onModel={(ajan, model) => {
                            modelSec(ajan, model);
                            kapat();
                          }}
                          onListele={(ajan) => void modelleriListele(ajan)}
                          onYenidenTara={() => void ajanlariTara()}
                          onHesaplar={() => setAcikAyar("hesaplar")}
                        />
                      ),
                    }
                  : undefined
              }
              cip={turSuruyor ? <GonderimSecici secili={gonderim} onSec={setGonderim} /> : null}
              yerTutucu={yerTutucu}
              kapali={yazmaKapali}
              ust={
                durum && (
                  <>
                    {durum.bekleyenDevirler.length > 0 && (
                      <BekleyenDevirler isler={durum.bekleyenDevirler} />
                    )}
                    {durum.kuyruk.length > 0 && <Kuyruk mesajlar={durum.kuyruk} />}
                  </>
                )
              }
            />
          }
        >
          {durum ? (
            <DevirBaglami value={devirIslevleri}>
              <Akis
                ogeler={durum.ogeler}
                izinYanitla={yazilabilir ? izinYanitla : undefined}
                sirYanitla={yazilabilir ? sirYanitla : undefined}
                oturumuDurdur={yazilabilir ? () => void oturumuDurdur() : undefined}
                cevapEylemleri={
                  sonCevap !== null && (
                    <CevapEylemleri
                      onKopyala={() => void navigator.clipboard.writeText(sonCevap)}
                      onDevret={devriAc}
                    />
                  )
                }
              />
            </DevirBaglami>
          ) : baslatmaHatasi ? (
            <BaslatmaHatasi
              ajan={baslatilamayan}
              hata={baslatmaHatasi}
              onYeniden={() => void oturumBaslat(metin)}
              onGiris={() => void girisYap(baslatilamayan)}
              onSayfaAc={(adres) => void kabuk.disaridaAc(adres)}
            />
          ) : kartlarGorunur ? (
            <BaglantiKartlari
              raporlar={ajanRaporlari}
              oturumVar={tumOturumlar.length > 0}
              onGiris={(ajan) => void girisYap(ajan)}
              onSayfaAc={(adres) => void kabuk.disaridaAc(adres)}
              onBasla={ajanlaBasla}
              onYenidenTara={() => void ajanlariTara()}
              onKlasorSec={() => void klasorSec()}
            />
          ) : (
            <IlkAcilis
              ajanlar={ajanRaporlari?.map((rapor) => ajanSatiri(rapor, m)) ?? null}
              onKlasorSec={() => void klasorSec()}
              onYenidenTara={() => void ajanlariTara()}
            />
          )}
        </SohbetEkrani>
      </Cerceve>
      {devirAcik && secili && oturum && (
        <CanliDevir
          cekirdek={cekirdek}
          gonderen={{ kimlik: secili, ajan: seciliAjan, cevap: sonCevap }}
          proje={projeAdi}
          adaylar={oturumlar.filter(
            (aday) => aday.session_id !== secili && aday.cwd === oturum.cwd && aday.agent !== null,
          )}
          olaylar={canliOlaylar}
          oturumAjani={oturumAjani}
          oturumBasligi={oturumBasligi}
          yeniAjanlar={(ajanRaporlari ?? []).filter(kullanilabilir).map(({ agent }) => agent)}
          onGonderildi={(yeni) => {
            setDevirAcik(false);
            if (yeni) {
              setBaslatilanlar((onceki) => new Map(onceki).set(yeni.kimlik, yeni.ajan));
            }
            void listeyiYenile();
          }}
          onKapat={() => setDevirAcik(false)}
        />
      )}
      {iceAktarmaAcik && (
        <IceAktarma
          girdiler={gecmis}
          simdi={simdi()}
          onEkle={(kimlikler) => void listeyeEkle(kimlikler)}
          onKapat={() => setIceAktarmaAcik(false)}
        />
      )}
    </BaglantiAcBaglami>
  );
}

interface BaslatmaHatasiProps {
  ajan: AjanTuru;
  hata: IstekHatasi;
  onYeniden: () => void;
  onGiris: () => void;
  onSayfaAc: (adres: string) => void;
}

function BaslatmaHatasi({ ajan, hata, onYeniden, onGiris, onSayfaAc }: BaslatmaHatasiProps) {
  const m = useSohbetMetinleri();
  const ajanDurumu = hata.ajanDurumu;
  return (
    <div className="amsg">
      <Kim ajan={ajan} alt={m.baslatilamadi} />
      {ajanDurumu && hazirDegilMi(ajanDurumu) ? (
        <AjanDurumuKarti
          ajan={ajan}
          durum={ajanDurumu}
          onYeniden={onYeniden}
          onGiris={onGiris}
          onSayfaAc={onSayfaAc}
        />
      ) : (
        <div className="perm x4a-err" role="alert">
          <div className="phead">
            <Simge ad="alert" boyut={16} renk="var(--err)" />
            <b>{m.oturumBaslatilamadi}</b>
          </div>
          <div className="x4a-act">
            <span>{hata.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
