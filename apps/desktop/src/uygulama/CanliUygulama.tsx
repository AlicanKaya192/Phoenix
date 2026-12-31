import {
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { AdaBaglami } from "../ada/AdaSaglayici";
import { acikSohbetiBildir } from "../ada/sesliSohbetKaydi";
import { useAdadanAcilan, useAdaninKaldirdigi } from "../ada/sohbetteAc";
import { CanliAgac } from "../agac/CanliAgac";
import { CatalBandi } from "../agac/CatalBandi";
import { useAgacMetinleri } from "../agac/metinler";
import { AjanModelMenusu } from "../ajanSecimi/AjanModelMenusu";
import { ajaninModeli, cabaAdi, modelVeCaba } from "../ajanSecimi/cabalar";
import { enYeniyle, secildi } from "../ajanSecimi/enYeni";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import type { ModelListesi } from "../ajanSecimi/modelListeleri";
import { useModelListeleri } from "../ajanSecimi/modelListeleri";
import {
  cabaAnahtari,
  kayitliSecim,
  SECIM_KAYDI,
  type SecilenModel,
  secimiKaydet,
} from "../ajanSecimi/sonSecim";
import { YeniModelBandi } from "../ajanSecimi/YeniModelBandi";
import { useYeniModeller } from "../ajanSecimi/yeniModel";
import { TarayiciIzleme } from "../ajanTarayicisi/TarayiciIzleme";
import { AktarmaBandi } from "../aktarma/AktarmaBandi";
import { type DisaAktarim, SohbetAktarma } from "../aktarma/SohbetAktarma";
import { AlintiEkleri } from "../alinti/AlintiEkleri";
import { alintiEkle, alintiliMesaj, alintisizBaslik, EN_COK_ALINTI } from "../alinti/alinti";
import { AltSohbetSeridi } from "../altSohbet/AltSohbetSeridi";
import { useAnaMenuMetinleri } from "../anaMenu/metinler";
import { useAnaKip } from "../anaMenu/useAnaKip";
import { useTaraflar } from "../anaMenu/useTaraflar";
import { CanliArama } from "../arama/CanliArama";
import { useMesajaGit } from "../arama/useMesajaGit";
import { Ayarlar, type CanliSayfa } from "../ayarlar/Ayarlar";
import { useGorunumDurumu } from "../ayarTaslagi/useGorunumDurumu";
import { useBaglamMetinleri } from "../baglam/metinler";
import { useSikistirmaEsigi } from "../baglam/useSikistirmaEsigi";
import { BaglantiKartlari } from "../baglanti/BaglantiKartlari";
import { useBaglantiMetinleri } from "../baglanti/metinler";
import { BelgePaneli } from "../belge/BelgePaneli";
import type { PanelAdi } from "../belge/panelGenisligi";
import { YanSutun } from "../belge/YanSutun";
import { BelgeBaglami, belgeyeDair, belgeyiBul } from "../belgeler/belgeler";
import { useBelgelerMetinleri } from "../belgeler/metinler";
import { useBildirimler } from "../bildirim/useBildirimler";
import { AcikProgramlar } from "../bilgisayar/AcikProgramlar";
import { CanliDevir } from "../devir/CanliDevir";
import { BekleyenDevirler } from "../devir/DevirSatirlari";
import { useDevirMetinleri } from "../devir/metinler";
import { DISCORD_KIMLIGI, useDiscordDurumu } from "../discord/useDiscordDurumu";
import { DosyaAcBaglami } from "../dosyalar/DosyaBaglantisi";
import { calisanSayisi } from "../durum/calisanlar";
import { devirSonucu } from "../durum/devir";
import { olayEkle } from "../durum/olayEkle";
import { kendiGruplari, oturumGruplari, sohbetMi } from "../durum/oturumlar";
import { catalBasi, type GidenDevir, sonBitenMetin } from "../durum/sohbet";
import { useEkipMetinleri } from "../ekip/metinler";
import { baslarMi, TanimSecimi, useTanimlar } from "../ekip/TanimSecimi";
import { useEklentiMetinleri } from "../eklenti/metinler";
import { CanliFark } from "../fark/CanliFark";
import { FarkPaneli } from "../fark/FarkPaneli";
import { useDegisiklikler } from "../fark/useDegisiklikler";
import type { FarkYorumu } from "../fark/yorum";
import { GuncellemeBaglami } from "../guncelleme/baglam";
import { ekranOnde } from "../guncelleme/GuncellemeEkrani";
import { useCalisanBildir } from "../guncelleme/GuncellemeSaglayici";
import { hafizaSorucu } from "../hafiza/istek";
import { surenOran } from "../ilerleme/oran";
import { useIsaretler } from "../isaret/useIsaretler";
import { KayitBaglami } from "../kayit/KayitSaglayici";
import { KayitSorusu } from "../kayit/KayitSorusu";
import { useKayitMetinleri } from "../kayit/metinler";
import { notCevabi } from "../kayit/notCevabi";
import { useKlasorGuveniMetinleri } from "../klasorGuveni/metinler";
import { KolPaneli } from "../kollar/KolPaneli";
import { type Kol, KolBaglami, type KolIslevleri, kolHali, kollar } from "../kollar/kollar";
import { KolSeridi } from "../kollar/parcalar";
import { type KomutIsi, KomutSaglayici, useKomutIsleri } from "../komutlar/KomutSaglayici";
import { Kullanim } from "../kullanim/Kullanim";
import { enYeniKotalar } from "../kullanim/kota";
import { useKotaSor } from "../kullanim/useKotaSor";
import { kurulumIslevleri } from "../kurulumOnerisi/kurulumIslevleri";
import { CanliNoktalar } from "../noktalar/CanliNoktalar";
import { CanliOda } from "../oda/CanliOda";
import { CanliOnizleme } from "../onizleme/CanliOnizleme";
import { useOnizlemeMetinleri } from "../onizleme/metinler";
import { yerelAdresMi } from "../onizleme/oge";
import { useWebAcilisi } from "../onizleme/useWebAcilisi";
import { type WebIsi, webIsi } from "../onizleme/webIsi";
import { useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI, type AjanTuru, aracAlirMi } from "../ortak/ajanlar";
import { type Cikis, cikarken } from "../ortak/cikis";
import { OdemeBaglami } from "../ortak/isSiniri";
import { modelAdi } from "../ortak/modelAdi";
import { klasorAdi, projeAnahtari, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import { PencereBaglami, usePencere } from "../pencere/usePencere";
import { gosterilenPlan } from "../plan/acikPlan";
import { planIpucu, usePlanMetinleri } from "../plan/metinler";
import { PlanPaneli } from "../plan/PlanPaneli";
import type { Plan } from "../plan/planDurumu";
import { usePolitikaMetinleri } from "../politika/metinler";
import { EklenenDosyalar, useDosyaEkleme } from "../projesiz/EklenenDosyalar";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { OnerilenOturumlar } from "../projesiz/OnerilenOturumlar";
import { ProjesizGirisi } from "../projesiz/ProjesizGirisi";
import { SohbetAcilisi, SohbetEngeli } from "../projesiz/SohbetAcilisi";
import { projesizCalisirMi, useOneriler, useProjesiz } from "../projesiz/useProjesiz";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { Delivery } from "../protokol/uretilen/Delivery";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { LaterRequest } from "../protokol/uretilen/LaterRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";
import type { RoutingAnswer } from "../protokol/uretilen/RoutingAnswer";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { TakenPicture } from "../protokol/uretilen/TakenPicture";
import { rehberGorulduSay } from "../rehber/goruldu";
import { Rehber } from "../rehber/Rehber";
import { resimAcikMi } from "../resim/goruntuTercihi";
import { useResimMetinleri } from "../resim/metinler";
import { ResimDugmesi } from "../resim/ResimDugmesi";
import { ResimEkleri } from "../resim/ResimEkleri";
import { CanliRutinler } from "../rutin/CanliRutinler";
import { useRutinMetinleri } from "../rutin/metinler";
import { bekleyenSayisi } from "../rutin/rutinDurumu";
import { useRutinler } from "../rutin/useRutinler";
import { useSeslenmeMetinleri } from "../seslenme/metinler";
import { type Seslenis, seslenis } from "../seslenme/seslen";
import { SormazSeridi } from "../sesli/SormazSeridi";
import { AjanDurumuKarti, hazirDegilMi } from "../sohbet/AjanDurumuKarti";
import { BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { GonderimSecici } from "../sohbet/GonderimSecici";
import { ajanSatiri, IlkAcilis } from "../sohbet/IlkAcilis";
import { Kim } from "../sohbet/Kim";
import { Kuyruk } from "../sohbet/Kuyruk";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { sohbetMetni } from "../sohbet/sohbetMetni";
import { UstSerit } from "../sohbet/UstSerit";
import { type AjanSecici, YazmaKutusu } from "../sohbet/YazmaKutusu";
import { GorevSohbeti } from "../sonra/GorevSohbeti";
import { KotaBandi, otekiKotalar } from "../sonra/KotaBekleyisi";
import { useSonraMetinleri } from "../sonra/metinler";
import { SonrakiMesajlar } from "../sonra/SonrakiMesajlar";
import { useSonrakiMesajlar } from "../sonra/useSonrakiMesajlar";
import { ZamanDugmesi } from "../sonra/ZamanDugmesi";
import { secilenAdi } from "../sorulanModel/sorulanModel";
import { CanliTasima } from "../tasima/CanliTasima";
import { useTelefondaGoster } from "../telefon/useTelefondaGoster";
import {
  applyTheme,
  resolveTheme,
  savedThemeChoice,
  saveThemeChoice,
  type ThemeChoice,
} from "../tema/tema";
import { type EklemeSonucu, TerminalPaneli } from "../terminal/TerminalPaneli";
import { Terminaller } from "../terminal/terminaller";
import { useTetikMetinleri } from "../tetik/metinler";
import { useTetikler } from "../tetik/useTetikler";
import { CanliVault } from "../vault/CanliVault";
import { useSekme } from "../webSayfasi/sekme";
import { type BolmeYeri, BosBolmeCercevesi, OturumBolmesi } from "../yanYana/Bolme";
import { BolmeIzgarasi } from "../yanYana/BolmeIzgarasi";
import { BolmeSekmeleri } from "../yanYana/BolmeSekmeleri";
import { DuzenMenusu, DuzenSecici } from "../yanYana/DuzenSecici";
import {
  type Bolme,
  bolmeKapat,
  bolmeyeOdaklan,
  bosalt,
  type Duzen,
  type DuzenSayisi,
  duzenSec,
  kayitliDuzen,
  odaktaki,
  oturumAc,
  oturumuCikar,
  oturumuYerlestir,
  tekBasina,
  yanaAc,
  yeniOturumBolmesi,
  yeniyeAyir,
} from "../yanYana/duzen";
import { useYanYanaMetinleri } from "../yanYana/metinler";
import {
  type AcikOturum,
  catallanabilirMi,
  devredilebilirMi,
  devredilecekCevap,
  OturumAkisi,
  type OturumEylemleri,
  oturumDurumu,
} from "../yanYana/OturumAkisi";
import { type AcilabilirOturum, OturumListesi } from "../yanYana/OturumListesi";
import { type OturumHali, oturumHali } from "../yanYana/oturumHali";
import { type BirakmaYeri, useSurukleme } from "../yanYana/useSurukleme";
import { TasinanOturum, YanaBirakma } from "../yanYana/YanaBirakma";
import { YazmaHedefi } from "../yanYana/YazmaHedefi";
import { YeniOturumBolmesi } from "../yanYana/YeniOturumBolmesi";
import { usePencereGenisligi, yerlesim } from "../yanYana/yerlesim";
import { useYerelMetinleri } from "../yerel/metinler";
import { acikModeller, secimModeli } from "../yerel/modeller";
import { useYerelModeller } from "../yerel/useYerelModeller";
import { yerelKart } from "../yerel/yerelKart";
import { useKuralliModel } from "../yonlendirme/KuralRozeti";
import { useYonlendirmeMetinleri } from "../yonlendirme/metinler";
import { useKurallarAcik, useTutulanlar } from "../yonlendirme/useTutulanlar";
import { TutulanKarti } from "../yonlendirme/YukseltmeKarti";
import { Cerceve } from "./Cerceve";
import { KenarCubugu, type SatirGrubu } from "./KenarCubugu";
import type { Kabuk, KlasorYeri } from "./kabuk";
import { useUygulamaMetinleri } from "./metinler";
import { SilmePenceresi } from "./SilmePenceresi";
import type { SohbetIsleri } from "./SohbetMenusu";

/** The part of the client the window uses; tests pass a fake core. */
export type Cekirdek = Pick<Istemci, "baslat" | "istek" | "olaylariDinle" | "olaylariTamamla">;

/** Started when the user picks no other agent. */
const VARSAYILAN_AJAN: AjanTuru = "claude";

/** Whose own sessions could be put into the list to be read only. */
const GECMIS_AJANI: AjanTuru = "claude";

/** Of the sessions put into the list to be read, those that do not go on in Phoenix by now. */
function okunanlar(girdiler: readonly AgentHistoryEntry[]): SessionSummary[] {
  return girdiler.filter((girdi) => girdi.in_list && !girdi.taken_over).map(ozet);
}

/** Sidebar ids of the CLI's own sessions, kept apart from Phoenix's session ids. */
const CLI_ONEKI = "cli:";

function cliOturumuMu(kimlik: string): boolean {
  return kimlik.startsWith(CLI_ONEKI);
}

/** The core takes no more with one message. */
const EN_COK_RESIM = 4;
const LISTE_YOK: ReadonlyMap<AjanTuru, ModelListesi> = new Map();

const CALISTIRMA_BEKLEME_MS = 500;

/** A message being written, and how it is delivered while a turn runs. */
interface Taslak {
  metin: string;
  gonderim: Delivery;
  /** For a new chat: whether it gets a note in the vault; `null` until the user says. */
  kayit: boolean | null;
  /** For a new chat: the one it opens under. */
  ust: string | null;
  /** Pictures of windows that go with it. */
  resimler: TakenPicture[];
  /** Words of the chat that it answers to. */
  alintilar: readonly string[];
  /** When it goes out; `null` for at once. */
  zaman: number | null;
}

const BOS_TASLAK: Taslak = {
  metin: "",
  gonderim: "queue",
  kayit: null,
  ust: null,
  resimler: [],
  alintilar: [],
  zaman: null,
};

/** What is sent of a draft; the core and the agent know quotes only as part of the text. */
function gidenMetin({ alintilar, metin }: Taslak): string {
  return alintiliMesaj(alintilar, metin);
}

/**
 * Whose draft a pane shows: its session's, so a text never ends up in
 * another one, or the new session's that would start in it.
 */
function taslakAnahtari({ kimlik, oturum }: Bolme): string {
  return oturum ?? `yeni:${kimlik}`;
}

interface BaslatmaSorunu {
  ajan: AjanTuru;
  hata: IstekHatasi;
}

const YORUM_YOK: readonly FarkYorumu[] = [];
const OLAY_YOK: readonly Event[] = [];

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
  /** Nobody has seen the introduction here yet: it is there from the start. */
  rehberleAcilir?: boolean;
  simdi?: () => Date;
}

/** Why the session's last reply cannot be handed over now. */
function devirEngeli(oturum: AcikOturum): KomutIsi["engel"] {
  if (devredilebilirMi(oturum)) {
    return undefined;
  }
  return oturum.yazilabilir ? "turSuruyor" : "saltOkunur";
}

/** What a session's project is called; one in a worktree belongs to the project it is of. */
function oturumunProjesi({ cwd }: SessionSummary): string {
  return klasorAdi(projeKlasoru(cwd));
}

/** Whether the system prefers dark colours; a page without the media query counts as dark. */
function sistemKoyuMu(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
}

/** Whether the core would start the agent; an untested newer version runs with a warning. */
/** The agents that sum a chat up when told to; the core knows the same ones. */
const SIKISTIRANLAR: ReadonlySet<AjanTuru> = new Set(["claude", "codex"]);

function kullanilabilir({ state }: AgentReport): boolean {
  return state.status === "ready" || state.status === "version_untested";
}

/** The interface connected to the core, in the desktop window. */
export function CanliUygulama(ozellikler: CanliUygulamaProps) {
  return (
    <PencereBaglami value={usePencere(ozellikler.kabuk)}>
      <KomutSaglayici>
        <CanliEkranlar {...ozellikler} />
      </KomutSaglayici>
    </PencereBaglami>
  );
}

function CanliEkranlar({
  cekirdek,
  kabuk,
  discordKimligi = DISCORD_KIMLIGI,
  rehberleAcilir = false,
  simdi = () => new Date(),
}: CanliUygulamaProps) {
  const m = useSohbetMetinleri();
  const { sohbetMenusu: menuMetni } = useUygulamaMetinleri();
  const secimMetni = useSecimMetinleri();
  const { esik, oku: esigiOku } = useSikistirmaEsigi(cekirdek);
  const baglamMetni = useBaglamMetinleri();
  const baglantiMetni = useBaglantiMetinleri();
  const yerelMetni = useYerelMetinleri();
  const devirMetni = useDevirMetinleri();
  const seslenmeMetni = useSeslenmeMetinleri();
  const eklentiMetni = useEklentiMetinleri();
  const resimMetni = useResimMetinleri();
  const politikaMetni = usePolitikaMetinleri();
  const guvenMetni = useKlasorGuveniMetinleri();
  const yonlendirmeMetni = useYonlendirmeMetinleri();
  const ekipMetni = useEkipMetinleri();
  const tutulanlar = useTutulanlar();
  const [proje, setProje] = useState<string | null>(null);
  const [oturumlar, setOturumlar] = useState<SessionSummary[]>([]);
  /** They stand in the chats whose work they do, and on no list. */
  const [kolOturumlari, setKolOturumlari] = useState<SessionSummary[]>([]);
  const [canliOlaylar, setCanliOlaylar] = useState(new Map<string, Event[]>());
  // Nothing is kept before the last layout was read, or it would be lost.
  const [duzenOkundu, setDuzenOkundu] = useState(false);
  const taraflar = useTaraflar(duzenOkundu);
  const { duzen, setDuzen, geriYukle: taraflariGeriYukle } = taraflar;
  const [taslaklar, setTaslaklar] = useState<ReadonlyMap<string, Taslak>>(new Map());
  // By the pane the session was to start in.
  const [baslatmaSorunlari, setBaslatmaSorunlari] = useState<ReadonlyMap<number, BaslatmaSorunu>>(
    new Map(),
  );
  const [ajanRaporlari, setAjanRaporlari] = useState<AgentReport[] | null>(null);
  // Agents newer than any tested one, which the user chose to use anyway.
  const [kabulEdilenler, setKabulEdilenler] = useState<ReadonlySet<AjanTuru>>(new Set());
  const [kartlarAcik, setKartlarAcik] = useState(false);
  const [kayitliKotalar, setKayitliKotalar] = useState<AgentQuota[]>([]);
  // `null` until the user picks one.
  const [istenenAjan, setIstenenAjan] = useState<AjanTuru | null>(null);
  // What the user picked for the last chat; a new one starts with it.
  const [ilkSecim] = useState(kayitliSecim);
  const [sonAjan, setSonAjan] = useState(ilkSecim.ajan);
  const ajanSec = (ajan: AjanTuru) => {
    setIstenenAjan(ajan);
    setSonAjan(ajan);
  };
  /** The user's own agent new sessions run as; `null` is without one. */
  const [istenenTanim, setIstenenTanim] = useState<string | null>(null);
  const yerelDurum = useYerelModeller(cekirdek);
  const { yerel, tara: yereliTara, aramayiAyarla: yerelAramayiAyarla } = yerelDurum;
  // By session: why its last message was not taken.
  const [gitmeyenler, setGitmeyenler] = useState<ReadonlyMap<string, string>>(new Map());
  // An agent without an entry picks its own model.
  const [secilenModeller, setSecilenModeller] = useState(ilkSecim.modeller);
  // By agent and model: how hard it is to work. One without an entry is left to the agent.
  const [secilenCabalar, setSecilenCabalar] = useState(ilkSecim.cabalar);
  useEffect(() => {
    const secim = { ajan: sonAjan, modeller: secilenModeller, cabalar: secilenCabalar };
    const ayni =
      secim.ajan === ilkSecim.ajan &&
      secim.modeller === ilkSecim.modeller &&
      secim.cabalar === ilkSecim.cabalar;
    if (!ayni) {
      secimiKaydet(secim);
    }
  }, [ilkSecim, sonAjan, secilenModeller, secilenCabalar]);
  // The island asks with the same choice and may have changed it.
  useEffect(() => {
    const dinle = (olay: StorageEvent) => {
      if (olay.key === SECIM_KAYDI) {
        const { ajan, modeller, cabalar } = kayitliSecim();
        setSonAjan(ajan);
        setSecilenModeller(modeller);
        setSecilenCabalar(cabalar);
      }
    };
    window.addEventListener("storage", dinle);
    return () => window.removeEventListener("storage", dinle);
  }, []);
  // The agent of each session this window started, until the core lists it.
  const [baslatilanlar, setBaslatilanlar] = useState(new Map<string, AjanTuru>());
  const [gecmis, setGecmis] = useState<AgentHistoryEntry[]>([]);
  const [gecmisOkunuyor, setGecmisOkunuyor] = useState(false);
  const [dokumler, setDokumler] = useState(new Map<string, Event[]>());
  const [aktarmaAcik, aktarmayiGoster] = useState(false);
  const [aramaAcik, setAramaAcik] = useState(false);
  const { sekmede, kararVerir, penceredeYapilir } = useSekme();
  /** Has the window do what a tab may not; closing a screen is always done here. */
  const pencereninse =
    <T,>(ac: (yeni: T) => void) =>
    (yeni: T) =>
      kararVerir || !yeni ? ac(yeni) : penceredeYapilir("yetki");
  const [acikAyar, ayariGoster] = useState<CanliSayfa | null>(null);
  const setAcikAyar = pencereninse(ayariGoster);
  const setAktarmaAcik = pencereninse(aktarmayiGoster);
  /** The part of the introduction that is open. It stays so while the settings it led to are. */
  const [rehberBolumu, setRehberBolumu] = useState<number | null>(rehberleAcilir ? 0 : null);
  // Counts the openings: a command goes to its page from any page the user went on to.
  const [ayarAcilisi, setAyarAcilisi] = useState(0);
  const adaVar = useContext(AdaBaglami) !== null;
  const [odaAcik, odayiGoster] = useState(false);
  const setOdaAcik = pencereninse(odayiGoster);
  const [vault, setVault] = useState<{ acik: boolean; klasor: string } | null>(null);
  const vaultVar = vault?.acik === true;
  const [vaultAcik, vaultuGoster] = useState(false);
  const setVaultAcik = pencereninse(vaultuGoster);
  const [rutinAcik, rutinleriGoster] = useState(false);
  const setRutinAcik = pencereninse(rutinleriGoster);
  const rutinler = useRutinler(cekirdek);
  // The note the vault opens on; none when it is opened by itself.
  const [acilacakNot, setAcilacakNot] = useState<string | null>(null);
  const ekranCikisi = useRef<Cikis | null>(null);
  // The session whose last reply the open dialog hands over.
  const [devreden, setDevreden] = useState<string | null>(null);
  /** The chat the user may be about to delete. */
  const [silinecek, setSilinecek] = useState<string | null>(null);
  const [klasorYerleri, setKlasorYerleri] = useState<readonly KlasorYeri[]>([]);
  useEffect(() => {
    kabuk
      .klasorYerleri?.()
      .then(setKlasorYerleri)
      .catch((hata: unknown) => {
        console.error("phoenix: the shell does not say where a folder can be opened", hata);
      });
  }, [kabuk]);
  // Whether the user lets chats move between providers, and the one about to.
  const [tasimaAcik, setTasimaAcik] = useState(false);
  const [tasinan, setTasinan] = useState<{ oturum: string; hedef: AjanTuru } | null>(null);
  /** The file the changes begin with; without one the first of them. */
  const [farkDosyasi, setFarkDosyasi] = useState<string | undefined>(undefined);
  const [yorumlar, setYorumlar] = useState(new Map<string, FarkYorumu[]>());
  // One of them at a time: both stand beside the chat.
  const [yanPanel, setYanPanel] = useState<PanelAdi | null>(null);
  /** An earlier plan the user went back to; without one the panel shows the latest. */
  const [eskiPlan, setEskiPlan] = useState<string | null>(null);
  /** The link the preview was opened by. */
  const [onizlenen, setOnizlenen] = useState<string | undefined>(undefined);
  /** The thread the panel shows, while it shows one. */
  const [secilenKol, setSecilenKol] = useState<string | null>(null);
  const [secilenBelge, setSecilenBelge] = useState<string | null>(null);
  const belgeMetni = useBelgelerMetinleri();
  const onizlemeMetni = useOnizlemeMetinleri();
  const noktalarAcik = yanPanel === "noktalar";
  const agacAcik = yanPanel === "agac";
  const farkAcik = yanPanel === "fark";
  const farkiAc = (dosya?: string) => {
    setFarkDosyasi(dosya);
    setYanPanel("fark");
  };
  const onizlemeAcik = yanPanel === "onizleme";
  /** Kept for as long as the window is there: what runs in them goes on in between. */
  const [terminaller] = useState(
    () =>
      kabuk.terminal &&
      new Terminaller(kabuk.terminal, (adres) => void kabuk.disaridaAc(adres).catch(() => {})),
  );
  const [terminalAcik, setTerminalAcik] = useState(false);
  const terminaliDegistir = () => setTerminalAcik((acikti) => !acikti);
  const terminaliGizle = useCallback(() => setTerminalAcik(false), []);
  const onizlemeyiAc = (adres?: string) => {
    setOnizlenen(adres);
    setYanPanel("onizleme");
  };
  const webGorunen = onizlemeAcik || yanPanel === "tarayici";
  const webeBak = (is?: WebIsi) =>
    is?.tur === "tarayici" ? setYanPanel("tarayici") : onizlemeyiAc(is?.adres);
  const baglantiAc = (adres: string) =>
    kabuk.onizleme && yerelAdresMi(adres) ? onizlemeyiAc(adres) : void kabuk.disaridaAc(adres);
  const [geriYukleme, setGeriYukleme] = useState(0);
  // The choice lasts while the window is open; nothing stores it yet.
  const [tema, setTema] = useState<ThemeChoice>(savedThemeChoice);
  const temaSec = (secim: ThemeChoice) => {
    setTema(secim);
    saveThemeChoice(secim);
    applyTheme(resolveTheme(secim, sistemKoyuMu()));
  };
  const gorunum = useGorunumDurumu(tema, temaSec);
  const discord = useDiscordDurumu(kabuk, discordKimligi, canliOlaylar);
  useCalisanBildir(calisanSayisi(canliOlaylar));
  const guncelleme = useContext(GuncellemeBaglami);
  const bolmeMetni = useYanYanaMetinleri();
  const agacMetni = useAgacMetinleri();
  const planMetni = usePlanMetinleri();
  const anaMetni = useAnaMenuMetinleri();
  const projesizMetni = useProjesizMetinleri();
  const projesiz = useProjesiz(cekirdek);
  const dosyaEkleme = useDosyaEkleme(kabuk);
  const genislik = usePencereGenisligi();
  const yaziAlani = useRef<HTMLTextAreaElement>(null);
  const cekmece = useAcilirMenu();
  const cekmeceyiKapat = cekmece.kapat;

  /**
   * The sessions the list knows the name and folder of. A new one gets its name with its
   * first message and its folder once the agent has announced itself, in either order.
   * One taken off the list is not among them: a message in it puts it back.
   */
  const taninanlar = useRef<ReadonlySet<string>>(new Set());
  const listeyiYenile = useCallback(async (): Promise<SessionSummary[]> => {
    const cevap = await cekirdek.istek({ method: "list_sessions" });
    const hepsi = cevap.type === "sessions" ? cevap.sessions : [];
    const liste = hepsi.filter(sohbetMi);
    setOturumlar(liste);
    setKolOturumlari(hepsi.filter(({ thread_of }) => thread_of !== undefined));
    taninanlar.current = new Set(
      hepsi.flatMap((oturum) =>
        oturum.title && oturum.cwd && !oturum.removed ? [oturum.session_id] : [],
      ),
    );
    return liste;
  }, [cekirdek]);

  // Only Claude says what a turn costs, so only its sign-in matters.
  const odemeli = (ajanRaporlari ?? []).some(
    ({ agent, pays_by_use }) => agent === "claude" && pays_by_use === true,
  );
  // A plugin's agent has no account and no usage; only a new chat can be begun with it.
  const hesapliAjanlar = useMemo(
    () => ajanRaporlari?.filter(({ agent }) => agent !== "plugin") ?? null,
    [ajanRaporlari],
  );
  const ajanlariTara = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "agent_status" });
    if (cevap.type === "agent_status") {
      setAjanRaporlari(cevap.agents);
    }
  }, [cekirdek]);

  /** Everything a session could start with, looked at again. */
  const yenidenTara = useCallback(async () => {
    await Promise.all([ajanlariTara(), yereliTara()]);
  }, [ajanlariTara, yereliTara]);

  const kotalariYenile = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "agent_quota" });
    if (cevap.type === "agent_quota") {
      setKayitliKotalar(cevap.quotas);
    }
  }, [cekirdek]);

  // The settings turn it on and off, so it is asked again once they close.
  const ayarlarAcik = acikAyar !== null;
  const vaultuSor = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_vault_settings" });
    if (cevap.type === "vault_settings") {
      setVault({ acik: cevap.settings.on, klasor: cevap.folder });
    }
  }, [cekirdek]);
  useEffect(() => {
    if (duzenOkundu && !ayarlarAcik) {
      vaultuSor().catch((hata: unknown) => {
        console.error("phoenix: the vault's settings could not be read", hata);
      });
    }
  }, [duzenOkundu, ayarlarAcik, vaultuSor]);

  const gecmisiYenile = useCallback(async (): Promise<AgentHistoryEntry[]> => {
    setGecmisOkunuyor(true);
    try {
      const cevap = await cekirdek.istek({ method: "list_agent_history" });
      const girdiler = cevap.type === "agent_history" ? cevap.entries : [];
      setGecmis(girdiler);
      return girdiler;
    } finally {
      setGecmisOkunuyor(false);
    }
  }, [cekirdek]);

  const cliOturumunuOku = useCallback(
    async (kimlik: string) => {
      const cevap = await cekirdek.istek({
        method: "read_agent_history",
        params: { agent: GECMIS_AJANI, agent_session_id: kimlik.slice(CLI_ONEKI.length) },
      });
      if (cevap.type === "agent_transcript") {
        const olaylar = dokumOlaylari(kimlik, cevap.events);
        setDokumler((onceki) => new Map(onceki).set(kimlik, olaylar));
      }
    },
    [cekirdek],
  );

  const kaydiniOku = useCallback(
    (kimlik: string) => {
      void (cliOturumuMu(kimlik) ? cliOturumunuOku(kimlik) : cekirdek.olaylariTamamla(kimlik));
    },
    [cekirdek, cliOturumunuOku],
  );

  /** Brings back the panes of the last time, unless the user was quicker. */
  const duzeniGeriYukle = useCallback(
    (liste: readonly SessionSummary[], girdiler: readonly AgentHistoryEntry[]) => {
      const acilabilirler = [...liste.filter((aday) => !aday.removed), ...okunanlar(girdiler)];
      for (const oturum of taraflariGeriYukle(acilabilirler)) {
        kaydiniOku(oturum);
      }
      setDuzenOkundu(true);
    },
    [kaydiniOku, taraflariGeriYukle],
  );

  // Asked for at the same moments as the setting below.
  const telefon = useTelefondaGoster(cekirdek, duzenOkundu && !ayarlarAcik && !sekmede);
  const kurallarAcik = useKurallarAcik(cekirdek, duzenOkundu && !ayarlarAcik);
  const tanimlar = useTanimlar(cekirdek, duzenOkundu && !ayarlarAcik);

  // Read once the core has answered, and again whenever the settings close.
  useEffect(() => {
    if (duzenOkundu && acikAyar === null) {
      void cekirdek.istek({ method: "get_workspace_settings" }).then((cevap) => {
        setTasimaAcik(cevap.type === "workspace_settings" && cevap.settings.moving_chats_on);
      });
    }
  }, [cekirdek, duzenOkundu, acikAyar]);

  /** Lets go of a chat that was deleted; the listener below is older than the panes of now. */
  const silinince = useRef<(kimlik: string) => void>(() => {});
  useEffect(() => {
    const birak = cekirdek.olaylariDinle((olay) => {
      setCanliOlaylar((onceki) => olayEkle(onceki, olay));
      // A rule may have picked another agent than the window would have.
      if (olay.type === "model_routed") {
        setBaslatilanlar((onceki) => new Map(onceki).set(olay.session_id, olay.standing.agent));
      }
      // Started outside this window, such as from another one.
      if (
        (olay.type === "session_started" ||
          olay.type === "user_message" ||
          olay.type === "session_forked") &&
        !taninanlar.current.has(olay.session_id)
      ) {
        void listeyiYenile();
      }
      // At the user's phone, or by this window, which has let go of it already.
      if (olay.type === "session_deleted") {
        silinince.current(olay.session_id);
      }
      // Begun beside some work, it is a chat of the list from here on; or it has another name.
      if (olay.type === "opened_under" || olay.type === "session_marked") {
        void listeyiYenile();
      }
    });
    const hazirla = async () => {
      const [liste, gecmisOkumasi, digerleri] = [
        listeyiYenile(),
        gecmisiYenile(),
        Promise.all([yenidenTara(), kotalariYenile()]),
      ];
      // The agents and their files take seconds; only a pane with one of the CLI's own
      // sessions has to wait for them.
      const cliAcik = kayitliDuzen()?.oturumlar.some((acik) => acik !== null && cliOturumuMu(acik));
      duzeniGeriYukle(await liste, cliAcik ? await gecmisOkumasi : []);
      await Promise.all([gecmisOkumasi, digerleri]);
    };
    cekirdek.baslat().then(hazirla, (hata: unknown) => {
      console.error("phoenix: could not connect to the core", hata);
    });
    return birak;
  }, [cekirdek, listeyiYenile, yenidenTara, gecmisiYenile, kotalariYenile, duzeniGeriYukle]);

  useKotaSor(cekirdek, duzenOkundu, setKayitliKotalar);

  const bolmeli = duzen.bolmeler.length > 1;
  const odak = odaktaki(duzen);
  const secili = odak.oturum;
  const mesajaGit = useMesajaGit(secili);
  const hafizaSor = useMemo(() => hafizaSorucu(cekirdek), [cekirdek]);
  const odakSirasi = duzen.bolmeler.indexOf(odak);
  const yer = yerlesim(duzen.bolmeler.length, odakSirasi, genislik);
  const taslak = taslaklar.get(taslakAnahtari(odak)) ?? BOS_TASLAK;
  const taslagiYaz = (anahtar: string, yeni: Partial<Taslak>) =>
    setTaslaklar((onceki) =>
      new Map(onceki).set(anahtar, { ...(onceki.get(anahtar) ?? BOS_TASLAK), ...yeni }),
    );
  /** For words that were dictated into a draft and come once it is not shown any more. */
  const taslagaEkle = (anahtar: string, degistir: (metin: string) => string) =>
    setTaslaklar((onceki) => {
      const eski = onceki.get(anahtar) ?? BOS_TASLAK;
      return new Map(onceki).set(anahtar, { ...eski, metin: degistir(eski.metin) });
    });
  const kayitTercihi = useContext(KayitBaglami)?.tercih ?? null;
  const kayitMetni = useKayitMetinleri();
  // The panes whose message waits for the answer.
  const [kayitBekleyen, setKayitBekleyen] = useState<string | null>(null);
  /** The answer that goes with a new chat; `undefined` where nobody asks. */
  const kayitCevabi = (anahtar: string): boolean | null | undefined => {
    switch (kayitTercihi) {
      case null:
        return undefined;
      case "sor":
        return (taslaklar.get(anahtar) ?? BOS_TASLAK).kayit;
      default:
        return kayitTercihi === "hep";
    }
  };
  const baslatmaSorunu = baslatmaSorunlari.get(odak.kimlik) ?? null;
  const sorunuYaz = (bolme: number, sorun: BaslatmaSorunu | null) =>
    setBaslatmaSorunlari((onceki) => {
      const sonraki = new Map(onceki);
      if (sorun) {
        sonraki.set(bolme, sorun);
      } else {
        sonraki.delete(bolme);
      }
      return sonraki;
    });

  const cliYok =
    ajanRaporlari !== null &&
    !ajanRaporlari.some(
      (rapor) =>
        rapor.state.status === "ready" ||
        (kullanilabilir(rapor) && kabulEdilenler.has(rapor.agent)),
    );
  // Each CLI takes a while to list its models, so they are asked for before the menu opens.
  const {
    listeler: modelListeleri,
    bak: modellereBak,
    yenile: modelleriYenile,
  } = useModelListeleri(
    cekirdek,
    (ajanRaporlari ?? []).filter(kullanilabilir).map((r) => r.agent),
  );
  // A newer model the account has got takes the place of the one before it.
  useEffect(() => {
    const secim = { ajan: sonAjan, modeller: secilenModeller, cabalar: secilenCabalar };
    const yeni = enYeniyle(secim, modelListeleri);
    if (yeni !== secim) {
      setSecilenModeller(yeni.modeller);
      setSecilenCabalar(yeni.cabalar);
    }
  }, [sonAjan, secilenModeller, secilenCabalar, modelListeleri]);
  const yeniModeller = useYeniModeller(secilenModeller, modelListeleri);
  const [ilkYerel] = acikModeller(yerel);
  // The agents answer first; until the local models have too, one of them may still be there.
  const yerelBelirsiz = yerel === null && yerelDurum.araniyor;
  const ajanYok = cliYok && ilkYerel === undefined && !yerelBelirsiz;
  // Until the agents answer, the last one is taken to be there still.
  const hazirMi = (ajan: AjanTuru) =>
    ajan === "local"
      ? ilkYerel !== undefined || yerelBelirsiz
      : ajanRaporlari === null ||
        ajanRaporlari.some((rapor) => rapor.agent === ajan && kullanilabilir(rapor));
  const yereldeki = (kimlik: string | null | undefined): AgentModel | null =>
    acikModeller(yerel)
      .map(secimModeli)
      .find(({ id }) => id === kimlik) ?? null;
  /** A model picked earlier, unless its agent no longer offers it. */
  const listedeki = (ajan: AjanTuru, model: AgentModel | undefined): AgentModel | null => {
    if (!model) {
      return null;
    }
    if (ajan === "local") {
      return yerel === null ? model : yereldeki(model.id);
    }
    const liste = modelListeleri.get(ajan);
    return liste?.durum === "hazir"
      ? (liste.modeller.find((aday) => aday.id === model.id) ?? null)
      : model;
  };
  // With nothing but a local model to use, a new session starts with it.
  const secilenAjan =
    istenenAjan ??
    (sonAjan && hazirMi(sonAjan) ? sonAjan : cliYok && ilkYerel ? "local" : VARSAYILAN_AJAN);
  const eklentiListesi = modelListeleri.get("plugin");
  // These two have no model of their own to start with.
  const ilkModel = {
    local: ilkYerel && secimModeli(ilkYerel),
    plugin: eklentiListesi?.durum === "hazir" ? eklentiListesi.modeller[0] : undefined,
  };
  const secilenModel =
    listedeki(secilenAjan, secilenModeller.get(secilenAjan)) ??
    (secilenAjan === "local" || secilenAjan === "plugin" ? ilkModel[secilenAjan] : null) ??
    null;
  const secilenTanim = tanimlar.tanimlar.find(({ id }) => id === istenenTanim) ?? null;
  const tanimOlmaz = secilenTanim !== null && !baslarMi(tanimlar, secilenTanim.id, secilenAjan);
  const kurallarSecer = kurallarAcik && istenenAjan === null;
  const buCaba = cabaAnahtari(secilenAjan, secilenModel);
  const secilenCaba = kurallarSecer ? null : (secilenCabalar.get(buCaba) ?? null);
  // They stay when an agent gets connected, so its card is seen to light up.
  useEffect(() => {
    if (ajanYok) {
      setKartlarAcik(true);
    }
  }, [ajanYok]);

  const kartlarGorunur =
    duzenOkundu &&
    ajanRaporlari !== null &&
    !bolmeli &&
    secili === null &&
    !baslatmaSorunu &&
    (ajanYok || kartlarAcik);
  // The user installs, updates and signs in elsewhere and then comes back here.
  useEffect(() => {
    if (!kartlarGorunur) {
      return;
    }
    const tara = () => void yenidenTara();
    window.addEventListener("focus", tara);
    return () => window.removeEventListener("focus", tara);
  }, [kartlarGorunur, yenidenTara]);

  const projesizHazir =
    projesiz.acik && projesiz.klasor.durum === "hazir" && projesizCalisirMi(secilenAjan);
  useEffect(() => {
    // The sidebar's switch leads here too; its arrow keys keep the focus on it.
    if (projesizHazir && !document.activeElement?.closest("[role=radiogroup]")) {
      yaziAlani.current?.focus();
    }
  }, [projesizHazir]);
  const yeniOturumGorunur = duzenOkundu && !bolmeli && secili === null && !kartlarGorunur;
  const oneriler = useOneriler(cekirdek, yeniOturumGorunur);

  // The CLI's own sessions are shown where the CLI keeps them, and only read.
  const listedekiler = okunanlar(gecmis);
  const tumOturumlar = [...oturumlar, ...listedekiler];
  const listelenenler = tumOturumlar.filter((aday) => !aday.removed);
  const oturumOzeti = (kimlik: string) =>
    [...tumOturumlar, ...kolOturumlari].find((aday) => aday.session_id === kimlik) ?? null;
  const anaKip = useAnaKip({
    taraflar,
    bul: oturumOzeti,
    yeniOturumda: duzenOkundu && secili === null,
    projesiz,
  });
  const kodda = taraflar.kip === "kod";
  const oturumAjani = (aday: SessionSummary): AjanTuru =>
    aday.agent ?? baslatilanlar.get(aday.session_id) ?? VARSAYILAN_AJAN;
  // Unknown for a moment after a session starts elsewhere; its usage waits until it is listed.
  const bilinenAjan = (kimlik: string): AjanTuru | null =>
    oturumlar.find((aday) => aday.session_id === kimlik)?.agent ??
    baslatilanlar.get(kimlik) ??
    null;
  useIsaretler(cekirdek, kabuk.isaret, (kimlik) => {
    return AJAN_ADLARI[bilinenAjan(kimlik) ?? VARSAYILAN_AJAN].ad;
  });
  const oturumBasligi = (aday: SessionSummary): string => {
    const baslik = alintisizBaslik(aday.title) || m.yeniOturum;
    return aday.forked_from ? agacMetni.catal(baslik) : baslik;
  };

  const acikOturum = (kimlik: string): AcikOturum => {
    const aday = oturumOzeti(kimlik);
    const ajan = aday ? oturumAjani(aday) : (baslatilanlar.get(kimlik) ?? VARSAYILAN_AJAN);
    const yazilabilir = !cliOturumuMu(kimlik);
    const olaylar = (yazilabilir ? canliOlaylar : dokumler).get(kimlik) ?? OLAY_YOK;
    return {
      kimlik,
      baslik: aday ? oturumBasligi(aday) : m.yeniOturum,
      ajan,
      olaylar,
      durum: oturumDurumu(olaylar, ajan),
      yazilabilir,
    };
  };
  /** What a session does; `null` while that is not known, as always for the CLI's own. */
  const hali = (kimlik: string): OturumHali | null =>
    cliOturumuMu(kimlik)
      ? null
      : oturumHali(canliOlaylar.get(kimlik) ?? OLAY_YOK, oturumOzeti(kimlik)?.running ?? true);

  const acik = secili === null ? null : acikOturum(secili);
  useWebAcilisi({
    oturum: secili,
    olaylar: acik?.durum.turSuruyor ? acik.olaylar : null,
    yan: yanPanel === null ? "bos" : webGorunen ? "web" : "baska",
    onAc: (is) => {
      if (is.tur === "tarayici" || kabuk.onizleme) {
        webeBak(is);
      }
    },
  });
  useEffect(() => {
    if (secili !== null && !cliOturumuMu(secili)) {
      acikSohbetiBildir(secili);
    }
  }, [secili]);
  const oturum = secili === null ? null : oturumOzeti(secili);
  const yazilabilir = acik?.yazilabilir ?? true;
  const durum = acik?.durum ?? null;
  const acikKollar = acik ? kollar(acik.olaylar) : [];
  const kolunHali = (kol: Kol) =>
    kolHali(
      kol,
      acik?.olaylar ?? OLAY_YOK,
      canliOlaylar.get(kol.kimlik) ?? OLAY_YOK,
      oturumOzeti(kol.kimlik)?.running ?? true,
    );
  const gosterilenKol =
    yanPanel === "kol" ? acikKollar.find(({ kimlik }) => kimlik === secilenKol) : undefined;
  const kolIslevleri: KolIslevleri = {
    hal: kolunHali,
    acik: gosterilenKol?.kimlik ?? null,
    ac: (kimlik) => {
      setSecilenKol(kimlik);
      setYanPanel("kol");
    },
  };
  const acikBelge =
    yanPanel === "belge" && acik && secilenBelge ? belgeyiBul(acik.olaylar, secilenBelge) : null;
  const belgeIslevleri = {
    acik: acikBelge?.kimlik ?? null,
    ac: (kimlik: string) => {
      setSecilenBelge(kimlik);
      setYanPanel("belge");
    },
  };
  const acikPlan = yanPanel === "plan" && durum ? gosterilenPlan(durum.ogeler, eskiPlan) : null;
  const seciliAjan = acik?.ajan ?? VARSAYILAN_AJAN;
  const klasor = oturum?.cwd || null;
  const ajaninListesi = modelListeleri.get(seciliAjan);
  const oturumunModeli =
    (ajaninListesi?.durum === "hazir" &&
      ajaninListesi.modeller.find(({ id }) => id === durum?.secilenModel)) ||
    null;
  // A model just picked has the list's name until the agent says its own.
  const modelinAdi =
    oturumunModeli && durum?.model === oturumunModeli.id
      ? oturumunModeli.name
      : durum?.model && modelAdi(durum.model);
  const kuralliModel = useKuralliModel(
    modelVeCaba(
      secimMetni,
      seciliAjan,
      modelinAdi || AJAN_ADLARI[seciliAjan].ad,
      durum?.caba ?? null,
    ),
    durum?.kural,
  );
  const bitenler = acik?.olaylar.filter(
    (olay) => olay.type === "tool_finished" || olay.type === "turn_finished",
  ).length;
  const sonraMetni = useSonraMetinleri();
  const rutinMetni = useRutinMetinleri();
  const gidenler = acik?.olaylar.filter((olay) => olay.type === "user_message").length ?? 0;
  const tetikler = useTetikler(cekirdek, acikAyar !== null);
  const tetikMetni = useTetikMetinleri();
  const sonrakiler = useSonrakiMesajlar(cekirdek, yazilabilir ? secili : null, gidenler);
  const sonrakiIste = async (istek: LaterRequest): Promise<string | null> => {
    const cevap = await sonrakiler.iste(istek);
    if (cevap === null) {
      return sonraMetni.olmadi;
    }
    return cevap.kind === "refused" ? sonraMetni.redler[cevap.refusal] : null;
  };
  const gorevIste = async (istek: RoutineRequest): Promise<string | null> => {
    const cevap = await rutinler.iste(istek);
    if (cevap === null) {
      return rutinMetni.olmadi;
    }
    return cevap.kind === "refused" ? rutinMetni.redler[cevap.refusal] : null;
  };
  /** The run of a scheduled task a chat is of. */
  const calistirmasi = (kimlik: string) =>
    rutinler.liste?.runs.find(({ session_id }) => session_id === kimlik) ?? null;
  const calistirma = secili === null ? null : calistirmasi(secili);
  // The core settles how the run stands a moment after its turn has begun or ended.
  const { yenile: rutinleriYenile } = rutinler;
  const calistirmaHali = calistirma && `${calistirma.id} ${durum?.turSuruyor}`;
  useEffect(() => {
    if (calistirmaHali !== null) {
      const zaman = setTimeout(() => void rutinleriYenile(), CALISTIRMA_BEKLEME_MS);
      return () => clearTimeout(zaman);
    }
  }, [calistirmaHali, rutinleriYenile]);
  const degisiklikler = useDegisiklikler(cekirdek, klasor, `${bitenler} ${geriYukleme}`);

  // An empty pane says what the sessions it offers do; that is in their records.
  const bosBolmeVar = bolmeli && duzen.bolmeler.some((bolme) => bolme.oturum === null);
  const calisanlar = bosBolmeVar
    ? oturumlar.filter((aday) => aday.running).map((aday) => aday.session_id)
    : [];
  const okunacaklar = calisanlar.join(" ");
  useEffect(() => {
    for (const kimlik of okunacaklar.split(" ").filter(Boolean)) {
      kaydiniOku(kimlik);
    }
  }, [kaydiniOku, okunacaklar]);
  // A chat shows what each of its threads does.
  const kolKayitlari = acikKollar.map(({ kimlik }) => kimlik).join(" ");
  useEffect(() => {
    for (const kimlik of kolKayitlari.split(" ").filter(Boolean)) {
      kaydiniOku(kimlik);
    }
  }, [kaydiniOku, kolKayitlari]);

  const oturumBaslat = async (
    bolme: Bolme,
    istem: string,
    yanit: RoutingAnswer | null = null,
    kayit = kayitCevabi(taslakAnahtari(bolme)),
  ) => {
    if (!proje && !projesiz.acik) {
      return;
    }
    const ajan = secilenAjan;
    const anahtar = taslakAnahtari(bolme);
    if (kayit === null) {
      setKayitBekleyen(anahtar);
      return;
    }
    setKayitBekleyen(null);
    const { ust, resimler } = taslaklar.get(anahtar) ?? BOS_TASLAK;
    // Without a choice of the user's the core lets the rules pick, if they are on.
    const elle = istenenAjan !== null;
    const params = {
      prompt: istem,
      agent: ajan,
      model: secilenModel?.id ?? null,
      ...(secilenCaba && { effort: secilenCaba }),
      ...((kayit !== undefined || ust !== null || resimler.length > 0) && {
        choices: {
          ...(kayit !== undefined && { note: notCevabi(kayit, kayitMetni, simdi()) }),
          ...(ust !== null && { under: ust }),
          ...(resimler.length > 0 && { pictures: resimler.map((resim) => resim.id) }),
        },
      }),
      definition_id: secilenTanim?.id ?? null,
      ...(!elle && { routing: { attached: dosyaEkleme?.sayi(anahtar) ?? 0, answer: yanit } }),
    };
    try {
      const cevap = await cekirdek.istek(
        proje && !projesiz.acik
          ? { method: "start_session", params: { cwd: proje, ...params } }
          : { method: "start_scratch_session", params },
      );
      if (cevap.type === "routing_held") {
        sorunuYaz(bolme.kimlik, null);
        tutulanlar.tut(anahtar, { neden: cevap.held, metin: istem, gonderim: "queue" });
      }
      if (cevap.type === "session_started") {
        // The record may have told of the agent already.
        setBaslatilanlar((onceki) =>
          onceki.has(cevap.session_id) ? onceki : new Map(onceki).set(cevap.session_id, ajan),
        );
        // The user may be on the other side by now.
        taraflar.ikisinde((onceki) => oturumuYerlestir(onceki, bolme.kimlik, cevap.session_id));
        sorunuYaz(bolme.kimlik, null);
        tutulanlar.birak(anahtar);
        if (kurallarAcik) {
          // The choice was for this chat; the rules pick for the next one.
          setIstenenAjan(null);
        }
        taslagiYaz(anahtar, BOS_TASLAK);
        dosyaEkleme?.unut(anahtar);
        projesiz.kapat();
        void listeyiYenile();
        if (kayit) {
          // The yes may have turned it on.
          void vaultuSor();
        }
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      tutulanlar.birak(anahtar);
      sorunuYaz(bolme.kimlik, { ajan, hata });
    }
  };

  const gitmeyeniYaz = (oturumKimligi: string, neden: string | null) =>
    setGitmeyenler((onceki) => {
      const sonraki = new Map(onceki);
      if (neden) {
        sonraki.set(oturumKimligi, neden);
      } else {
        sonraki.delete(oturumKimligi);
      }
      return sonraki;
    });

  const resmiCikar = (cikan: TakenPicture) => {
    const anahtar = taslakAnahtari(odak);
    const { resimler } = taslaklar.get(anahtar) ?? BOS_TASLAK;
    taslagiYaz(anahtar, { resimler: resimler.filter((resim) => resim.id !== cikan.id) });
    // The core lets go of it by itself in time; this is only sooner.
    void cekirdek.istek({ method: "forget_picture", params: { id: cikan.id } }).catch(() => {});
  };
  /** What the user marked in their terminal; the message goes when they send it. */
  const terminaldenEkle = async (metin: string): Promise<EklemeSonucu> => {
    const cevap = await cekirdek.istek({ method: "hide_secrets", params: { text: metin } });
    if (cevap.type !== "secrets_hidden") {
      throw new Error("the core did not look the text through");
    }
    if (taslak.alintilar.length >= EN_COK_ALINTI) {
      return { durum: "dolu" };
    }
    taslagiYaz(taslakAnahtari(odak), { alintilar: alintiEkle(taslak.alintilar, cevap.text) });
    yaziAlani.current?.focus();
    return { durum: "eklendi", gizlenen: cevap.count };
  };
  const alintiyiCikar = (cikan: string) => {
    const alintilar = taslak.alintilar.filter((alinti) => alinti !== cikan);
    taslagiYaz(taslakAnahtari(odak), { alintilar });
    yaziAlani.current?.focus();
  };
  const resimEngeli =
    (secili === null ? secilenAjan : seciliAjan) === "local"
      ? resimMetni.yerelOlmaz
      : taslak.resimler.length >= EN_COK_RESIM
        ? resimMetni.dolu
        : null;
  // What waits for its time is kept as words only.
  const zamanEngeli =
    sonrakiler.liste?.allowed === false
      ? sonraMetni.politika
      : taslak.resimler.length > 0 || (secili !== null && (dosyaEkleme?.sayi(secili) ?? 0) > 0)
        ? sonraMetni.eksiz
        : null;

  const gonder = async () => {
    if (secili === null) {
      await oturumBaslat(odak, gidenMetin(taslak));
      return;
    }
    if (taslak.zaman !== null) {
      await mesajiZamanla(secili, gidenMetin(taslak), taslak.zaman);
      return;
    }
    const cagri = seslenis(taslak.metin);
    if (cagri && cagri.ajan !== seciliAjan) {
      await seslen(secili, cagri);
      return;
    }
    const metin = gidenMetin(cagri ? { ...taslak, metin: cagri.not } : taslak);
    if (metin.trim() !== "") {
      await mesajYolla(secili, { metin, gonderim: taslak.gonderim });
    }
  };

  /**
   * Hands what was written, with the chat's last reply, to the agent it calls: to the session this
   * chat handed work to before, or to a new one.
   */
  const seslen = async (kimlik: string, { ajan, not }: Seslenis) => {
    const ozeti = oturumOzeti(kimlik);
    if (!hazirAjanlar.includes(ajan) || !yanindaCalisir(ozeti)(ajan)) {
      gitmeyeniYaz(kimlik, seslenmeMetni.hazirDegil(AJAN_ADLARI[ajan].ad));
      return;
    }
    if (!acik || !devredilebilirMi(acik)) {
      gitmeyeniYaz(kimlik, seslenmeMetni.turSuruyor);
      return;
    }
    if (taslak.resimler.length > 0 || (dosyaEkleme?.sayi(kimlik) ?? 0) > 0) {
      gitmeyeniYaz(kimlik, seslenmeMetni.eklerGitmez);
      return;
    }
    const note = gidenMetin({ ...taslak, metin: not });
    const oncekiler = (durum?.ogeler ?? []).flatMap((oge) => {
      const hedef = oge.tur === "gidenDevir" && oge.kime === ajan && oturumOzeti(oge.alici);
      return hedef && !hedef.removed ? [hedef.session_id] : [];
    });
    const alici = oncekiler.at(-1);
    try {
      const cevap = await cekirdek.istek(
        alici
          ? {
              method: "hand_off",
              params: { from_session_id: kimlik, to_session_id: alici, note },
            }
          : { method: "hand_off_to_new", params: { from_session_id: kimlik, agent: ajan, note } },
      );
      if (!alici && cevap.type === "handed_off") {
        setBaslatilanlar((onceki) => new Map(onceki).set(cevap.to_session_id, ajan));
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      if (!alici || !hata.ajanDurumu) {
        gitmeyeniYaz(kimlik, devirMetni.gonderilemedi);
        return;
      }
      // Already on record: the chat shows it as not delivered, with a way to try again.
    }
    gitmeyeniYaz(kimlik, null);
    taslagiYaz(kimlik, BOS_TASLAK);
    void listeyiYenile();
  };

  const siradakiniSimdiGonder = (message_id: string) => {
    if (secili !== null) {
      void cekirdek.istek({
        method: "send_queued_now",
        params: { session_id: secili, message_id },
      });
    }
  };

  const mesajiZamanla = async (session_id: string, text: string, at_ms: number) => {
    const neden = zamanEngeli ?? (await sonrakiIste({ kind: "add", session_id, text, at_ms }));
    gitmeyeniYaz(session_id, neden);
    if (neden === null) {
      taslagiYaz(session_id, BOS_TASLAK);
    }
  };

  const mesajYolla = async (
    oturumKimligi: string,
    { metin, gonderim }: Pick<Taslak, "metin" | "gonderim">,
    yanit: RoutingAnswer | null = null,
  ) => {
    // A message written while a turn runs is delivered as the user picked; an idle
    // session takes it at once, and a session that has ended is continued by the core
    // where its agent left off.
    try {
      const ekli = dosyaEkleme?.sayi(oturumKimligi) ?? 0;
      const { resimler } = taslaklar.get(oturumKimligi) ?? BOS_TASLAK;
      const cevap = await cekirdek.istek({
        method: "send_message",
        params: {
          session_id: oturumKimligi,
          text: metin,
          delivery: gonderim,
          // The rules have their say with or without it.
          ...((yanit || ekli > 0) && { routing: { attached: ekli, answer: yanit } }),
          ...(resimler.length > 0 && { pictures: resimler.map((resim) => resim.id) }),
        },
      });
      gitmeyeniYaz(oturumKimligi, null);
      if (cevap.type === "routing_held") {
        tutulanlar.tut(oturumKimligi, { neden: cevap.held, metin, gonderim });
        return;
      }
    } catch (hata) {
      const kod = hata instanceof IstekHatasi ? hata.kod : null;
      // Its model was switched off, or the policy file no longer allows its agent;
      // the text stays where it is, and the user is told why.
      if (kod === "local_model_unavailable") {
        gitmeyeniYaz(oturumKimligi, yerelMetni.kullanilamiyor);
      } else if (kod === "plugin_agent_unavailable") {
        gitmeyeniYaz(oturumKimligi, eklentiMetni.ajan.kapali);
      } else if (kod === "locked_by_policy") {
        gitmeyeniYaz(oturumKimligi, politikaMetni.reddedildi);
      } else if (kod === "folder_not_trusted") {
        gitmeyeniYaz(oturumKimligi, guvenMetni.baslatilmadi);
      } else if (
        kod === "invalid_request" &&
        (taslaklar.get(oturumKimligi)?.resimler.length ?? 0) > 0
      ) {
        gitmeyeniYaz(oturumKimligi, resimMetni.gonderilmedi);
      } else {
        throw hata;
      }
      return;
    }
    tutulanlar.birak(oturumKimligi);
    // Interrupting is a strong choice; it applies to one message only.
    taslagiYaz(oturumKimligi, BOS_TASLAK);
    dosyaEkleme?.unut(oturumKimligi);
  };

  /** Why the pane's draft was not sent, and the answer that sends it. */
  const tutulanKarti = (bolme: Bolme) => {
    const anahtar = taslakAnahtari(bolme);
    const { oturum: kimlik } = bolme;
    const tutulan = tutulanlar.bul(anahtar, gidenMetin(taslaklar.get(anahtar) ?? BOS_TASLAK));
    if (!tutulan) {
      return null;
    }
    const { neden: tutan } = tutulan;
    const yanitla = async (accept: boolean) => {
      if (tutan.why !== "asks") {
        return;
      }
      const yanit = { fingerprint: tutan.question.fingerprint, accept };
      await (kimlik === null
        ? oturumBaslat(bolme, tutulan.metin, yanit)
        : mesajYolla(kimlik, tutulan, yanit));
    };
    return (
      <div className="amsg">
        <TutulanKarti
          tutulan={tutan}
          yeni={kimlik === null}
          // While a turn runs a card of its agent's may wait for the same keys.
          etkin={bolme === odak && !bolmeli && !turSuruyor}
          onYanit={yanitla}
          onKurallar={() => setAcikAyar("hesaplar")}
        />
      </div>
    );
  };

  const catalla = async (kimlik: string, seq: number) => {
    try {
      const cevap = await cekirdek.istek({
        method: "fork_session",
        params: { session_id: kimlik, seq },
      });
      if (cevap.type === "session_started") {
        setBaslatilanlar((onceki) =>
          new Map(onceki).set(cevap.session_id, acikOturum(kimlik).ajan),
        );
        gitmeyeniYaz(kimlik, null);
        oturumaYaz(cevap.session_id);
        void listeyiYenile();
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      gitmeyeniYaz(kimlik, agacMetni.acilamadi);
    }
  };

  /** Absent in a tab that may not decide: the card then says where it is answered. */
  const kararsiz = <T,>(yanitla: T): T | undefined => (kararVerir ? yanitla : undefined);
  const eylemler: OturumEylemleri = {
    hafizaSor,
    izinYanitla: kararsiz(async (izin, karar) => {
      await cekirdek.istek({
        method: "answer_permission",
        params: { request_id: izin.istekKimligi, fingerprint: izin.parmakIzi, decision: karar },
      });
    }),
    // The values go straight to the core; nothing here keeps or logs them.
    sirYanitla: kararsiz(async (sir, degerler) => {
      await cekirdek.istek({
        method: "answer_secret",
        params: { request_id: sir.istekKimligi, fingerprint: sir.parmakIzi, values: degerler },
      });
    }),
    soruYanitla: async (soru, yanitlar) => {
      await cekirdek.istek({
        method: "answer_question",
        params: { request_id: soru.istekKimligi, fingerprint: soru.parmakIzi, answers: yanitlar },
      });
    },
    planYanitla: kararsiz(async (plan, onay) => {
      await cekirdek.istek({
        method: "answer_plan",
        params: { request_id: plan.istekKimligi, fingerprint: plan.parmakIzi, approve: onay },
      });
    }),
    planPaneli: {
      acik: acikPlan?.istekKimligi ?? null,
      ac: (eski) => {
        setEskiPlan(eski);
        setYanPanel("plan");
      },
    },
    ayarTaslagi: {
      simdi: gorunum.simdi,
      sayfaAc: setAcikAyar,
      // The core says what may change; this window keeps these settings, so it sets them.
      yanitla: kararsiz(async (kimlik, taslak, answer) => {
        const cevap = await cekirdek.istek({
          method: "answer_settings_draft",
          params: {
            session_id: kimlik,
            draft_id: taslak.taslakKimligi,
            fingerprint: taslak.parmakIzi,
            answer,
          },
        });
        if (cevap.type === "look_to_apply") {
          gorunum.uygula(cevap.choices);
        }
      }),
    },
    beceriOnerisi: kararsiz(async (kimlik, oneri, add) => {
      const cevap = await cekirdek.istek({
        method: "answer_skill_suggestion",
        params: {
          session_id: kimlik,
          suggestion_id: oneri.oneriKimligi,
          fingerprint: oneri.parmakIzi,
          add,
        },
      });
      return cevap.type === "skills_changed" && cevap.changed.outcome === "refused"
        ? cevap.changed.problem
        : null;
    }),
    kurulum: kararsiz((kimlik) => kurulumIslevleri(cekirdek, kimlik)),
    yaridaKalaniYinele: async (kimlik, seq) => {
      await cekirdek.istek({ method: "repeat_interrupted", params: { session_id: kimlik, seq } });
    },
    mesajYaz: (kimlik) => oturumaYaz(kimlik),
    yeniOturum: () => {
      yeniOturumEkrani();
      yaziAlani.current?.focus();
    },
    durdur: (kimlik) =>
      void cekirdek.istek({ method: "stop_session", params: { session_id: kimlik } }),
    farkiAc: (kimlik) => {
      oturumSec(kimlik);
      farkiAc();
    },
    devret: (kimlik) => {
      setDevreden(kimlik);
      void listeyiYenile();
    },
    yenidenDevret: async (kimlik, devir, note) => {
      try {
        await cekirdek.istek({
          method: "hand_off",
          params: { from_session_id: kimlik, to_session_id: devir.alici, note },
        });
      } catch (hata) {
        // The chat shows the new attempt as not delivered too.
        if (!(hata instanceof IstekHatasi)) {
          throw hata;
        }
      }
    },
    kaydiniOku,
    catalla: (kimlik, seq) => void catalla(kimlik, seq),
    hatirlat: (kimlik) => {
      const ozeti = oturumOzeti(kimlik);
      if (!tetikler.liste?.allowed || !tetikler.liste.standing_on || !ozeti?.cwd || ozeti.scratch) {
        return undefined;
      }
      const folder = projeKlasoru(ozeti.cwd);
      return async (text) => {
        const cevap = await tetikler.iste({ kind: "add_standing", text, folder });
        return cevap === null
          ? tetikMetni.olmadi
          : cevap.kind === "refused"
            ? tetikMetni.redler[cevap.refusal]
            : null;
      };
    },
    dosyaEkle: (kimlik) => {
      const ozeti = oturumOzeti(kimlik);
      return dosyaEkleme && ozeti?.scratch
        ? () => void dosyaEkleme.ekle(kimlik, ozeti.cwd)
        : undefined;
    },
    alinti: (kimlik) => {
      // A thread is written to in its own panel, which takes no quotes.
      if (cliOturumuMu(kimlik) || oturumOzeti(kimlik)?.thread_of !== undefined) {
        return {};
      }
      const { alintilar } = taslaklar.get(kimlik) ?? BOS_TASLAK;
      return {
        dolu: alintilar.length >= EN_COK_ALINTI,
        alintila: (yazi) => {
          taslagiYaz(kimlik, { alintilar: alintiEkle(alintilar, yazi) });
          oturumaYaz(kimlik);
        },
        yanSor: oturumOzeti(kimlik)
          ? (yazi) => {
              flushSync(() => altSohbetAc(kimlik, [yazi]));
              yaziAlani.current?.focus();
            }
          : undefined,
      };
    },
  };

  const klasorSec = async () => {
    const yol = await kabuk.klasorSec();
    if (yol) {
      // Drawn at once: the composer it unlocks may be about to take the focus.
      flushSync(() => {
        setProje(yol);
        anaKip.sec("kod");
      });
    }
  };

  /** With one pane the text being written stays in the composer, whatever is opened there. */
  const metniTasi = (anahtar: string) => {
    const suanki = taslakAnahtari(odak);
    const hedefDolu = (taslaklar.get(anahtar)?.metin ?? "") !== "";
    if (!bolmeli && anahtar !== suanki && taslak.metin !== "" && !hedefDolu) {
      taslagiYaz(anahtar, { metin: taslak.metin });
      taslagiYaz(suanki, { metin: "" });
    }
  };

  /** Changes the panes and puts the focus where the user writes next. */
  const bolmeleriDegistir = (sonraki: Duzen) => {
    flushSync(() => setDuzen(sonraki));
    // An empty pane takes the focus to its own search field.
    if (odaktaki(sonraki).oturum !== null || sonraki.bolmeler.length === 1) {
      yaziAlani.current?.focus();
    }
  };

  const yeniOturumEkrani = () => {
    setRutinAcik(false);
    const sonraki = yeniOturumBolmesi(duzen);
    const anahtar = taslakAnahtari(odaktaki(sonraki));
    metniTasi(anahtar);
    taslagiYaz(anahtar, { ust: null, alintilar: [] });
    setDuzen(yeniyeAyir(sonraki, sonraki.odak));
    sorunuYaz(sonraki.odak, null);
    setKartlarAcik(false);
    if (yer.kenarGizli) {
      cekmeceyiKapat();
    }
  };

  /** A new chat under `kimlik`, in the folder of that one's project. */
  const isaretle = async (
    kimlik: string,
    isaret: { title?: string; pinned?: boolean; unread?: boolean; group?: string; symbol?: string },
  ) => {
    await cekirdek.istek({ method: "mark_session", params: { session_id: kimlik, ...isaret } });
    await listeyiYenile();
  };

  /** Branches a chat where it is now, whether or not it is open. */
  const sonundanDallandir = async (kimlik: string) => {
    const cevap = await cekirdek.istek({
      method: "replay_events",
      params: { session_id: kimlik, after_seq: 0 },
    });
    const olaylar = cevap.type === "events" ? cevap.events : [];
    const son = sonBitenMetin(oturumDurumu(olaylar, acikOturum(kimlik).ajan));
    if (son) {
      await catalla(kimlik, son.seq);
    } else {
      oturumSec(kimlik);
      gitmeyeniYaz(kimlik, agacMetni.acilamadi);
    }
  };

  const sohbetIsleri = (kimlik: string): SohbetIsleri => {
    const aday = oturumOzeti(kimlik);
    const klasoru = aday?.cwd;
    const herBiri: SohbetIsleri = {
      onYanaAc: () => oturumuBirak(kimlik, "yan"),
      onArsivle: () => void listedenKaldir(kimlik),
      yerler: klasorYerleri,
      ...(klasoru && {
        onKlasoruAc: kabuk.klasoruAc && ((yer) => void klasoruAc(klasoru, yer)),
        onYoluKopyala: () => void navigator.clipboard.writeText(klasoru),
      }),
    };
    if (!aday || cliOturumuMu(kimlik)) {
      return herBiri;
    }
    const { pinned: sabit = false, unread: okunmamis = false } = aday;
    return {
      ...herBiri,
      sabit,
      onSabitle: (pinned) => void isaretle(kimlik, { pinned }),
      okunmamis,
      onOkunmamis: (unread) => void isaretle(kimlik, { unread }),
      ...(telefon.secilir && {
        telefonda: telefon.gosterilen(kimlik),
        onTelefonda: (on) => void telefon.goster(kimlik, on),
      }),
      onAdlandir: (title) => void isaretle(kimlik, { title }),
      simge: oturumOzeti(kimlik)?.symbol ?? null,
      onSimge: (symbol) => void isaretle(kimlik, { symbol }),
      onAltSohbet: () => altSohbetAc(kimlik),
      onDallandir: aracAlirMi(oturumAjani(aday)) ? () => void sonundanDallandir(kimlik) : undefined,
      gruplar: kendiGruplari(oturumlar),
      grup: aday.group ?? null,
      onTasi: (group) => void isaretle(kimlik, { group }),
      onKimligiKopyala: () => void navigator.clipboard.writeText(kimlik),
      onSohbetiKopyala: () => void sohbetiKopyala(kimlik, oturumAjani(aday)),
      onSil: () => setSilinecek(kimlik),
    };
  };

  const klasoruAc = async (klasor: string, yer: KlasorYeri) => {
    try {
      await kabuk.klasoruAc?.(klasor, yer);
    } catch (hata) {
      // A folder that is gone, as one of a chat without a project may be.
      console.error("phoenix: the folder of the chat could not be opened", hata);
    }
  };

  const sohbetiKopyala = async (kimlik: string, ajan: AjanTuru) => {
    const cevap = await cekirdek.istek({
      method: "replay_events",
      params: { session_id: kimlik, after_seq: 0 },
    });
    if (cevap.type === "events") {
      const metin = sohbetMetni(cevap.events, ajan, menuMetni.sen);
      await navigator.clipboard.writeText(metin);
    }
  };

  const altSohbetAc = (kimlik: string, alintilar: readonly string[] = []) => {
    const ust = oturumOzeti(kimlik);
    if (!ust) {
      return;
    }
    yeniOturumEkrani();
    taslagiYaz(taslakAnahtari(odaktaki(yeniOturumBolmesi(duzen))), { ust: kimlik, alintilar });
    if (!ust.scratch) {
      setProje(projeKlasoru(ust.cwd));
    }
  };

  /** Without a project it is a chat, and so on the chats' side. */
  const projesizBasla = () => {
    if (kodda) {
      setKartlarAcik(false);
      taraflar.ac("sohbet", yeniOturumBolmesi);
    } else {
      yeniOturumEkrani();
    }
  };

  const kartlariAc = () => {
    if (bolmeli) {
      // The cards need the whole width; the accounts page has the same sign-ins.
      setAcikAyar("hesaplar");
      return;
    }
    yeniOturumEkrani();
    setKartlarAcik(true);
  };

  const ajanlaBasla = (ajan: AjanTuru) => {
    setKabulEdilenler((onceki) => new Set(onceki).add(ajan));
    ajanSec(ajan);
    setKartlarAcik(false);
  };

  const girisYap = async (ajan: AjanTuru) => {
    await kabuk.girisTerminaliAc(ajan);
    await ajanlariTara();
  };

  /** Opens a session on its own side, the chats or the code. */
  const oturumSec = (kimlik: string) => {
    setRutinAcik(false);
    const yeri = anaKip.yeri(kimlik);
    if (yeri === taraflar.kip) {
      metniTasi(kimlik);
      sorunuYaz(odak.kimlik, null);
    }
    taraflar.ac(yeri, (onceki) => oturumAc(onceki, kimlik));
    kaydiniOku(kimlik);
    if (yer.kenarGizli) {
      cekmeceyiKapat();
    }
    if (oturumOzeti(kimlik)?.unread) {
      void isaretle(kimlik, { unread: false });
    }
  };

  const bildirimAyari = useBildirimler(kabuk.bildirim, canliOlaylar, {
    baslik: (kimlik) => {
      const aday = oturumOzeti(kimlik);
      return aday ? oturumBasligi(aday) : m.yeniOturum;
    },
    kolMu: (kimlik) => oturumOzeti(kimlik)?.thread_of !== undefined,
    ac: (kimlik) =>
      ekranDegistir(() => {
        setAcikAyar(null);
        setOdaAcik(false);
        setVaultAcik(false);
        oturumSec(kimlik);
      }),
  });

  /** Opens a session to write in it; its composer has to be drawn to take the focus. */
  const oturumaYaz = (kimlik: string) => {
    flushSync(() => oturumSec(kimlik));
    yaziAlani.current?.focus();
  };

  useAdadanAcilan((kimlik) => {
    setOdaAcik(false);
    setAcikAyar(null);
    oturumSec(kimlik);
  });

  useAdaninKaldirdigi(() => void listeyiYenile());

  const oturumuBirak = (kimlik: string, birakilan: BirakmaYeri) => {
    if (birakilan === "yan") {
      bolmeleriDegistir(yanaAc(duzen, kimlik));
    } else {
      sorunuYaz(birakilan, null);
      bolmeleriDegistir(oturumAc(duzen, kimlik, birakilan));
    }
    kaydiniOku(kimlik);
  };
  const { suruklenen, ustundeki, basla: suruklemeyeBasla } = useSurukleme(oturumuBirak);
  useEffect(() => {
    if (suruklenen) {
      // The drawer would cover the panes the session is dragged to.
      cekmeceyiKapat();
      kaydiniOku(suruklenen.oturum);
    }
  }, [suruklenen, cekmeceyiKapat, kaydiniOku]);
  useEffect(() => {
    if (cekmece.acik) {
      cekmece.menu.current?.querySelector("button")?.focus();
    }
  }, [cekmece.acik, cekmece.menu]);

  /** Takes over chats of other programs, and gives how many could not be read. */
  const sohbetAktar = async (istek: Request): Promise<number> => {
    const cevap = await cekirdek.istek(istek);
    if (cevap.type !== "chats_taken_over") {
      return 0;
    }
    await Promise.all([listeyiYenile(), gecmisiYenile()]);
    const [ilk, ...otekiler] = cevap.session_ids;
    if (ilk !== undefined && otekiler.length === 0) {
      oturumSec(ilk);
    }
    return cevap.left_out;
  };
  const dosyayiOku = async (folder: string): Promise<DisaAktarim> => {
    const cevap = await cekirdek.istek({ method: "list_chat_export", params: { folder } });
    return cevap.type === "chat_export" ? cevap : { chats: [], problem: "unreadable" };
  };

  const planIste = async (kimlik: string, on: boolean) => {
    try {
      await cekirdek.istek({ method: "set_plan_gate", params: { session_id: kimlik, on } });
      gitmeyeniYaz(kimlik, null);
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      gitmeyeniYaz(kimlik, planMetni.degistirilemedi);
    }
  };

  const listedenKaldir = async (kimlik: string) => {
    const cli = cliOturumuMu(kimlik);
    await cekirdek.istek(
      cli
        ? {
            method: "remove_agent_session",
            params: { agent: GECMIS_AJANI, agent_session_id: kimlik.slice(CLI_ONEKI.length) },
          }
        : { method: "remove_session", params: { session_id: kimlik } },
    );
    await listedenCikti(kimlik);
  };

  const kaliciSil = async (kimlik: string) => {
    await cekirdek.istek({ method: "delete_session", params: { session_id: kimlik } });
    await listedenCikti(kimlik);
  };

  /** A chat that is gone from the list is shown in no pane any more. */
  const listedenCikti = async (kimlik: string) => {
    const bolmesi = duzen.bolmeler.find(({ oturum: acikOlan }) => acikOlan === kimlik);
    if (bolmesi) {
      bolmeleriDegistir(bosalt(duzen, bolmesi.kimlik));
    }
    taraflar.ikisinde((onceki) => oturumuCikar(onceki, kimlik));
    await (cliOturumuMu(kimlik) ? gecmisiYenile() : listeyiYenile());
  };
  silinince.current = (kimlik) => void listedenCikti(kimlik);

  const gruplar: SatirGrubu[] = oturumGruplari(
    // A run of a routine stands in that one's history once it is over.
    listelenenler.filter(
      (aday) =>
        anaKip.listelenir(aday) &&
        (aday.routine === undefined || aday.running || aday.session_id === secili),
    ),
    simdi(),
  ).map((grup) => ({
    grup: grup.grup,
    ad: grup.ad,
    satirlar: grup.oturumlar.map(({ oturum: aday, derinlik }) => ({
      kimlik: aday.session_id,
      baslik: oturumBasligi(aday),
      ajanlar: [oturumAjani(aday)],
      rozet: null,
      catal: derinlik > 0 && aday.forked_from !== undefined,
      derinlik,
      altiAcilir: !cliOturumuMu(aday.session_id),
      okunmamis: aday.unread === true,
      sesli: aday.spoken === true,
      telefondan: aday.by_phone === true,
      aktarilan: aday.brought_from,
      simge: aday.symbol ?? null,
    })),
  }));
  const ustOturum = taslak.ust === null ? undefined : oturumOzeti(taslak.ust);
  const ustBaslik = ustOturum ? oturumBasligi(ustOturum) : null;
  const projesizde = secili === null ? projesiz.acik : oturum?.scratch === true;
  // Where files can be added: the folder of the session, or of the one about to start.
  const ekKlasoru = !projesizde
    ? null
    : secili !== null
      ? klasor
      : projesiz.klasor.durum === "hazir"
        ? projesiz.klasor.yol
        : null;
  const eklenen = ekKlasoru ? dosyaEkleme?.sonuc(taslakAnahtari(odak)) : undefined;
  const projeAdi = projesizde
    ? anaMetni.sohbet
    : klasor
      ? klasorAdi(projeKlasoru(klasor))
      : proje
        ? klasorAdi(proje)
        : m.projeSecilmedi;
  const turSuruyor = yazilabilir && durum?.turSuruyor === true;
  const gonderimMetni: Record<Delivery, { yerTutucu: string; eylem: string }> = {
    queue: { yerTutucu: m.yerTutucuKuyruk, eylem: m.eylemKuyruk },
    interject: { yerTutucu: m.yerTutucuAraya, eylem: m.eylemAraya },
    interrupt: { yerTutucu: m.yerTutucuKes, eylem: m.eylemKes },
  };
  const yazmaKapali = ajanYok && secili === null && (bolmeli || kartlarGorunur);
  const ajanIpucu = turSuruyor
    ? m.ipucuTurSuruyor(projeAdi, gonderimMetni[taslak.gonderim].eylem)
    : (secili === null ? secilenAjan : seciliAjan) === "local"
      ? yerelMetni.ipucu(projeAdi)
      : m.ipucu(projeAdi);
  const ipucu = yazmaKapali
    ? baglantiMetni.ipucu(projeAdi)
    : secili === null && secilenTanim && tanimOlmaz
      ? ekipMetni.ipucuOlmaz(secilenTanim.name, AJAN_ADLARI[secilenAjan].ad)
      : !yazilabilir
        ? m.ipucuSaltOkunur(projeAdi)
        : secili !== null && taslak.zaman !== null
          ? sonraMetni.ipucu(projeAdi)
          : (planIpucu(planMetni, durum?.plan ?? "yok", turSuruyor, projeAdi) ?? ajanIpucu);
  const bolmeYerTutucusu = !yazilabilir
    ? bolmeMetni.yerTutucuSaltOkunur
    : secili !== null
      ? bolmeMetni.yerTutucu
      : odak.yeni
        ? undefined
        : bolmeMetni.yerTutucuBos;
  const yerTutucu = yazmaKapali
    ? baglantiMetni.yerTutucu
    : turSuruyor
      ? gonderimMetni[taslak.gonderim].yerTutucu
      : bolmeli
        ? bolmeYerTutucusu
        : undefined;

  const modeliYaz = (ajan: AjanTuru, model: SecilenModel | null) => {
    yeniModeller.secildi(ajan, model);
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

  const modelSec = (ajan: AjanTuru, model: SecilenModel | null) => {
    ajanSec(ajan);
    modeliYaz(ajan, model && secildi(model, modelListeleri.get(ajan)));
  };

  /** An agent of the user's brings the model it was given. */
  const tanimSec = (tanim: AgentDefinition | null) => {
    setIstenenTanim(tanim?.id ?? null);
    if (tanim?.runs_on) {
      const { agent, model } = tanim.runs_on;
      const verilen: SecilenModel = {
        id: model,
        name: secilenAdi(tanim.runs_on),
        description: "",
        is_default: false,
        // The agent was made with this very one.
        sabit: true,
      };
      modelSec(agent, verilen);
      if (tanim.effort) {
        cabayiYaz(cabaAnahtari(agent, verilen), tanim.effort);
      }
    }
  };

  const cabayiYaz = (anahtar: string, caba: string | null) =>
    setSecilenCabalar((onceki) => {
      const sonraki = new Map(onceki);
      if (caba) {
        sonraki.set(anahtar, caba);
      } else {
        sonraki.delete(anahtar);
      }
      return sonraki;
    });

  const cabaSec = (caba: string | null) => {
    ajanSec(secilenAjan);
    cabayiYaz(buCaba, caba);
  };

  /** The answer comes as an event; without one the last stays. */
  const baglamaBak = async (kimlik: string) => {
    void esigiOku();
    try {
      await cekirdek.istek({ method: "measure_context", params: { session_id: kimlik } });
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
    }
  };

  const sikistir = async (kimlik: string) => {
    try {
      await cekirdek.istek({ method: "compact_session", params: { session_id: kimlik } });
      gitmeyeniYaz(kimlik, null);
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      gitmeyeniYaz(kimlik, baglamMetni.sikistirilamadi);
    }
  };

  /** Another model or effort for the open chat; the next new one starts with it too. */
  const modeliDegistir = async (
    kimlik: string,
    model: AgentModel | null,
    caba: string | null,
    /** The menu lies over the place where a refusal is told. */
    menuyuKapat: () => void,
  ) => {
    try {
      await cekirdek.istek({
        method: "change_model",
        params: { session_id: kimlik, model: model?.id ?? null, effort: caba },
      });
      gitmeyeniYaz(kimlik, null);
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      gitmeyeniYaz(kimlik, secimMetni.degistirilemedi);
      menuyuKapat();
      return;
    }
    if (kurallarAcik) {
      // Choosing for this chat leaves the next one to the rules.
      setSonAjan(seciliAjan);
    } else {
      ajanSec(seciliAjan);
    }
    modeliYaz(seciliAjan, model);
    cabayiYaz(cabaAnahtari(seciliAjan, model), caba);
  };

  const oturumSecici: AjanSecici | undefined =
    secili !== null && yazilabilir && ajanRaporlari
      ? {
          etiket: kuralliModel,
          caba: null,
          menu: (kapat) => (
            <AjanModelMenusu
              // Which plugin's agent it would be is picked as a chat begins.
              raporlar={ajanRaporlari.filter(
                ({ agent }) => agent === seciliAjan || agent !== "plugin",
              )}
              secilenAjan={seciliAjan}
              secilenModel={
                seciliAjan === "local" ? yereldeki(durum?.secilenModel) : oturumunModeli
              }
              secilenCaba={durum?.caba ?? null}
              // The chat belongs to the one plugin that began it.
              listeler={seciliAjan === "plugin" ? LISTE_YOK : modelListeleri}
              onModel={(ajan, model) =>
                void modeliDegistir(
                  secili,
                  model,
                  secilenCabalar.get(cabaAnahtari(ajan, model)) ?? null,
                  kapat,
                )
              }
              onCaba={(caba) => void modeliDegistir(secili, oturumunModeli, caba, kapat)}
              onBak={modellereBak}
              onListele={(ajan) => void modelleriYenile(ajan)}
              onYenidenTara={() => void yenidenTara()}
              onHesaplar={() => setAcikAyar("hesaplar")}
              baska={{
                tasinir: (ajan) =>
                  !yanindaCalisir(oturumOzeti(secili))(ajan) ? "never" : tasimaAcik ? "yes" : "off",
                onTasi: (hedef) => {
                  kapat();
                  setTasinan({ oturum: secili, hedef });
                },
                onAyar: () => {
                  kapat();
                  setAcikAyar("genel");
                },
                onYeni: (ajan) => {
                  kapat();
                  yeniOturumEkrani();
                  ajanSec(ajan);
                  yaziAlani.current?.focus();
                },
              }}
              yerel={
                yerel
                  ? {
                      modeller: yerel,
                      araniyor: yerelDurum.araniyor,
                      onAra: () => void yerelAramayiAyarla(true),
                      onTara: () => void yereliTara(),
                    }
                  : undefined
              }
            />
          ),
        }
      : undefined;

  const devirler = {
    sonuc: (devir: GidenDevir) =>
      devirSonucu(canliOlaylar.get(devir.alici) ?? OLAY_YOK, devir.devirKimligi),
    baslik: (kimlik: string) => {
      const bulunan = oturumlar.find((aday) => aday.session_id === kimlik);
      return bulunan ? oturumBasligi(bulunan) : null;
    },
    onAc: oturumSec,
    simdi: simdi(),
  };

  const kotalar = enYeniKotalar(kayitliKotalar, canliOlaylar, bilinenAjan);

  // Behind a dialog or another screen the panes stay as they are.
  const devirPenceresiYok = devreden === null && tasinan === null;
  const bolmelerOnde =
    !acikAyar &&
    !odaAcik &&
    !vaultAcik &&
    devirPenceresiYok &&
    !aktarmaAcik &&
    !aramaAcik &&
    rehberBolumu === null &&
    !(guncelleme && ekranOnde(guncelleme));

  const hazirAjanlar = (hesapliAjanlar ?? []).filter(kullanilabilir).map(({ agent }) => agent);
  // The core refuses an agent it cannot keep in the folder of a session without a project.
  const yanindaCalisir = (kaynak: SessionSummary | null) => (ajan: AjanTuru) =>
    !kaynak?.scratch || projesizCalisirMi(ajan);
  const seslenilenler =
    secili === null
      ? hazirAjanlar.filter((ajan) => !projesiz.acik || projesizCalisirMi(ajan))
      : hazirAjanlar.filter(
          (ajan) => ajan !== seciliAjan && yanindaCalisir(oturumOzeti(secili))(ajan),
        );
  const catal = durum && catalBasi(durum);
  const catalBandi = (bas: NonNullable<typeof catal>) => (
    <CatalBandi
      catal={bas}
      onAsil={oturumOzeti(bas.asil) ? () => oturumSec(bas.asil) : undefined}
      simdi={simdi()}
    />
  );
  const aktarmaBandi = (kimlik: string | null) => {
    const kaynak = kimlik === null ? undefined : oturumOzeti(kimlik)?.brought_from;
    return kaynak && <AktarmaBandi kaynak={kaynak} />;
  };
  const aktarmayiAc = () => {
    void gecmisiYenile();
    setAktarmaAcik(true);
  };

  // The same work as the buttons and menu entries, for the palette and the shortcuts. What
  // answers a card is not here and cannot be: `komutlar.ts` has no place for it.
  const ekranEngeli = acikAyar !== null || odaAcik || vaultAcik ? "sohbeteDon" : undefined;
  // A screen may hold a text that is not saved; it asks about it before anything takes its place.
  const ekranDegistir = (is: () => void) => cikarken(ekranCikisi, is);
  const oturumEngeli =
    ekranEngeli ?? (acik === null ? "oturumYok" : klasor === null ? "klasorYok" : undefined);
  const bolmeEngeli = ekranEngeli ?? (bolmeli ? undefined : "tekBolme");
  const doluBolmeEngeli = bolmeEngeli ?? (odak.oturum === null ? "bosBolme" : undefined);
  const ayarSayfasi = (sayfa: CanliSayfa): KomutIsi => ({
    calistir: () =>
      ekranDegistir(() => {
        setAcikAyar(sayfa);
        setAyarAcilisi((onceki) => onceki + 1);
      }),
  });
  const duzenKomutu = (sayi: DuzenSayisi): KomutIsi => ({
    calistir: () => bolmeleriDegistir(duzenSec(duzen, sayi)),
    engel: ekranEngeli ?? (duzen.bolmeler.length === sayi ? "zatenAcik" : undefined),
  });
  const tasimaKomutu = (hedef: AjanTuru): KomutIsi => {
    const tasinabilir =
      tasimaAcik &&
      acik?.yazilabilir &&
      acik.ajan !== hedef &&
      hazirAjanlar.includes(hedef) &&
      yanindaCalisir(oturum)(hedef);
    return {
      calistir: () => acik && setTasinan({ oturum: acik.kimlik, hedef }),
      engel: tasinabilir ? oturumEngeli : "gizli",
    };
  };
  const catallanacak = acik && catallanabilirMi(acik) ? sonBitenMetin(acik.durum) : null;
  const kayitEngeli =
    ekranEngeli ?? (acik === null ? "oturumYok" : !acik.yazilabilir ? "saltOkunur" : undefined);
  // One that is given none of Phoenix's tools can show no plan.
  const planGosterir = aracAlirMi(acik?.ajan);
  const planIsteniyor = durum !== null && durum.plan !== "yok";
  // Work handed on may bring the wish along; it can always be taken back.
  const planIstenir = acik?.yazilabilir === true && (planGosterir || planIsteniyor);
  const planKomutu = (on: boolean): KomutIsi => ({
    calistir: () => acik && void planIste(acik.kimlik, on),
    engel: kayitEngeli ?? (planIstenir && planIsteniyor !== on ? undefined : "gizli"),
  });
  useKomutIsleri({
    "once-plan": planKomutu(true),
    "once-plan-kapat": planKomutu(false),
    "projesiz-oturum": { calistir: projesizBasla, engel: ekranEngeli },
    "oturum-agaci": {
      calistir: () => setYanPanel("agac"),
      engel: kayitEngeli ?? (agacAcik ? "zatenAcik" : undefined),
    },
    catalla: {
      calistir: () => acik && catallanacak && void catalla(acik.kimlik, catallanacak.seq),
      engel: kayitEngeli ?? (catallanacak ? undefined : "gizli"),
    },
    "yeni-oturum": {
      calistir: () => {
        yeniOturumEkrani();
        yaziAlani.current?.focus();
      },
      engel: ekranEngeli,
    },
    ara: { calistir: () => setAramaAcik(true), engel: ekranEngeli },
    ayarlar: {
      calistir: () => ekranDegistir(() => setAcikAyar(vaultAcik ? "vault" : "genel")),
      engel: acikAyar === null ? undefined : "zatenAcik",
    },
    "klasor-sec": { calistir: () => void klasorSec(), engel: ekranEngeli },
    "sohbet-aktar": { calistir: aktarmayiAc, engel: ekranEngeli },
    "kontrol-odasi": {
      calistir: () =>
        ekranDegistir(() => {
          setVaultAcik(false);
          setOdaAcik(true);
        }),
      engel: acikAyar !== null ? "sohbeteDon" : odaAcik ? "zatenAcik" : undefined,
    },
    "sohbete-don": {
      calistir: () =>
        ekranDegistir(() => {
          setAcikAyar(null);
          setOdaAcik(false);
          setVaultAcik(false);
        }),
      engel: ekranEngeli ? undefined : "zatenAcik",
    },
    vault: {
      calistir: () => setVaultAcik(true),
      engel: !vaultVar ? "gizli" : vaultAcik && acikAyar === null ? "zatenAcik" : ekranEngeli,
    },
    "duzen-1": duzenKomutu(1),
    "duzen-2": duzenKomutu(2),
    "duzen-4": duzenKomutu(4),
    "duzen-6": duzenKomutu(6),
    "bolmeye-gec": {
      calistir: (rakam) => {
        const bolme = duzen.bolmeler[rakam - 1];
        if (bolme) {
          bolmeleriDegistir(bolmeyeOdaklan(duzen, bolme.kimlik));
        }
      },
      engel: bolmeEngeli,
    },
    "bolme-kapat": {
      calistir: () => bolmeleriDegistir(bolmeKapat(duzen, duzen.odak)),
      engel: bolmeEngeli,
    },
    "bolme-tek-basina": {
      calistir: () => bolmeleriDegistir(tekBasina(duzen, duzen.odak)),
      engel: doluBolmeEngeli,
    },
    "bolme-degistir": {
      calistir: () => bolmeleriDegistir(bosalt(duzen, duzen.odak)),
      engel: doluBolmeEngeli,
    },
    degisiklikler: {
      calistir: () => farkiAc(),
      engel: oturumEngeli ?? (farkAcik ? "zatenAcik" : undefined),
    },
    "kontrol-noktalari": {
      calistir: () => setYanPanel("noktalar"),
      engel: oturumEngeli ?? (noktalarAcik ? "zatenAcik" : undefined),
    },
    onizleme: {
      calistir: () => onizlemeyiAc(),
      engel: kabuk.onizleme ? (oturumEngeli ?? (onizlemeAcik ? "zatenAcik" : undefined)) : "gizli",
    },
    terminal: {
      calistir: terminaliDegistir,
      engel: !terminaller ? "gizli" : ekranEngeli,
    },
    devret: {
      calistir: () => acik && eylemler.devret(acik.kimlik),
      engel: ekranEngeli ?? (acik === null ? "oturumYok" : devirEngeli(acik)),
    },
    "tasi-claude": tasimaKomutu("claude"),
    "tasi-codex": tasimaKomutu("codex"),
    "tasi-gemini": tasimaKomutu("gemini"),
    "listeden-kaldir": {
      calistir: () => acik && void listedenKaldir(acik.kimlik),
      engel: oturumEngeli ?? (turSuruyor ? "turSuruyor" : undefined),
    },
    "ayar-ajanlar": ayarSayfasi("ajanlar"),
    "ayar-kurallar": ayarSayfasi("kurallar"),
    "ayar-hesaplar": ayarSayfasi("hesaplar"),
    "ayar-komutlar": ayarSayfasi("komutlar"),
    "ayar-mcp": ayarSayfasi("mcp"),
    "ayar-eklentiler": ayarSayfasi("eklentiler"),
    "ayar-ada": { ...ayarSayfasi("ada"), engel: adaVar ? undefined : "gizli" },
    "ayar-vault": ayarSayfasi("vault"),
    "ayar-hafiza": ayarSayfasi("hafiza"),
    "ayar-gorunum": ayarSayfasi("gorunum"),
    "ayar-guvenlik": ayarSayfasi("guvenlik"),
    "ayar-tetikleyiciler": ayarSayfasi("tetikleyiciler"),
    "ayar-yedek": ayarSayfasi("yedek"),
    "ayar-kisayollar": ayarSayfasi("kisayollar"),
    "ayar-hakkinda": ayarSayfasi("hakkinda"),
  });

  /** Every project a chat was in, the open one first. */
  const bilinenProjeler = [
    ...new Map(
      [proje, ...oturumlar.filter(({ scratch }) => !scratch).map(({ cwd }) => cwd)]
        .filter((yol): yol is string => !!yol)
        .map((yol) => [projeAnahtari(yol), projeKlasoru(yol)]),
    ).values(),
  ];

  if (acikAyar) {
    return (
      <OdemeBaglami value={odemeli}>
        <Ayarlar
          key={ayarAcilisi}
          cekirdek={cekirdek}
          kabuk={kabuk}
          ajanRaporlari={ajanRaporlari}
          kotalar={kotalar}
          onYenidenTara={() => void yenidenTara()}
          onGiris={(ajan) => void girisYap(ajan)}
          onSayfaAc={(adres) => void kabuk.disaridaAc(adres)}
          yerelDurum={yerelDurum}
          bildirim={bildirimAyari}
          discord={discord}
          tema={tema}
          onTema={temaSec}
          ilkSayfa={acikAyar}
          cikis={ekranCikisi}
          projeler={bilinenProjeler}
          proje={proje}
          onKapat={() => setAcikAyar(null)}
          onVaultAc={() => {
            setAcikAyar(null);
            setVaultAcik(true);
          }}
          onRehber={() => {
            setAcikAyar(null);
            setRehberBolumu(0);
          }}
          onMesajaGit={(oturum, seq) => {
            setAcikAyar(null);
            setOdaAcik(false);
            oturumSec(oturum);
            mesajaGit({ oturum, seq });
          }}
          simdi={simdi}
        />
      </OdemeBaglami>
    );
  }

  if (vaultAcik) {
    return (
      <BaglantiAcBaglami value={(adres) => void kabuk.disaridaAc(adres)}>
        <CanliVault
          cekirdek={cekirdek}
          ilkNot={acilacakNot}
          onSohbeteDon={() => {
            setVaultAcik(false);
            setAcilacakNot(null);
          }}
          onAyarlar={() => setAcikAyar("vault")}
          cikis={ekranCikisi}
          simdi={simdi}
        />
      </BaglantiAcBaglami>
    );
  }

  if (odaAcik) {
    return (
      <CanliOda
        cekirdek={cekirdek}
        proje={projeAdi}
        klasor={oturum?.cwd ?? proje}
        oturumlar={oturumlar}
        olaylar={canliOlaylar}
        onListeyiYenile={listeyiYenile}
        onKapat={() => setOdaAcik(false)}
        onFarkiAc={
          acik && klasor
            ? (dosya) => {
                setOdaAcik(false);
                farkiAc(dosya);
              }
            : undefined
        }
        onOturumuAc={(kimlik) => {
          setOdaAcik(false);
          oturumSec(kimlik);
        }}
        izinYanitla={eylemler.izinYanitla}
        sirYanitla={eylemler.sirYanitla}
        soruYanitla={eylemler.soruYanitla}
        planYanitla={eylemler.planYanitla}
        simdi={simdi}
      />
    );
  }

  const numaralar = new Map(
    duzen.bolmeler.flatMap(({ oturum: acikOlan }, sira) =>
      acikOlan === null ? [] : [[acikOlan, sira + 1] as const],
    ),
  );
  const acilabilirler: AcilabilirOturum[] = bosBolmeVar
    ? gruplar
        .flatMap((grup) => grup.satirlar)
        .filter((satir) => !numaralar.has(satir.kimlik))
        .map(({ kimlik, baslik }) => ({ kimlik, baslik, hal: hali(kimlik) }))
    : [];

  const baslatmaKarti = (bolme: Bolme, { ajan, hata }: BaslatmaSorunu) => (
    <BaslatmaHatasi
      ajan={ajan}
      hata={hata}
      onYeniden={() =>
        void oturumBaslat(bolme, gidenMetin(taslaklar.get(taslakAnahtari(bolme)) ?? BOS_TASLAK))
      }
      onGiris={() => void girisYap(ajan)}
      onSayfaAc={(adres) => void kabuk.disaridaAc(adres)}
    />
  );

  /** The pane turns to its new session, whose composer waits for a folder to start in. */
  const yeniOturumaYaz = async (kimlik: number) => {
    // Drawn at once: the list that goes must not take the focus with it.
    flushSync(() => setDuzen((onceki) => yeniyeAyir(onceki, kimlik)));
    if (!proje && !projesiz.acik) {
      await klasorSec();
    }
    yaziAlani.current?.focus();
  };

  const bolmeCiz = (bolme: Bolme, sira: number) => {
    const { kimlik } = bolme;
    const gorunenSira = yer.gorunenler.indexOf(sira);
    const ortak: BolmeYeri = {
      no: sira + 1,
      odakta: bolme === odak,
      pay: yer.pay[gorunenSira] ?? null,
      birakma: suruklenen
        ? { yer: kimlik, ustunde: ustundeki === kimlik && !numaralar.has(suruklenen.oturum) }
        : undefined,
      onOdak: () => setDuzen((onceki) => bolmeyeOdaklan(onceki, kimlik)),
      onKapat: () => bolmeleriDegistir(bolmeKapat(duzen, kimlik)),
    };
    if (bolme.oturum === null) {
      const sorun = baslatmaSorunlari.get(kimlik);
      const kart = sorun ? baslatmaKarti(bolme, sorun) : tutulanKarti(bolme);
      return (
        <BosBolmeCercevesi key={kimlik} {...ortak} yeni={bolme.yeni}>
          {kart ? (
            <div className="yy-kaydir">
              <div className="yy-akis">{kart}</div>
            </div>
          ) : bolme.yeni ? (
            <YeniOturumBolmesi
              klasor={projesiz.acik ? undefined : { ad: projeAdi, onSec: () => void klasorSec() }}
              onYaz={() => void yeniOturumaYaz(kimlik)}
              onListe={() => setDuzen((onceki) => bosalt(onceki, kimlik))}
            />
          ) : (
            <OturumListesi
              oturumlar={acilabilirler}
              odakta={ortak.odakta}
              onAc={(secilen) => {
                bolmeleriDegistir(oturumAc(duzen, secilen, kimlik));
                kaydiniOku(secilen);
              }}
              onYeniOturum={() => void yeniOturumaYaz(kimlik)}
            />
          )}
        </BosBolmeCercevesi>
      );
    }
    const gosterilen = acikOturum(bolme.oturum);
    const ajan = AJAN_ADLARI[gosterilen.ajan].ad;
    const { model, baglam } = gosterilen.durum;
    const baslangic = catalBasi(gosterilen.durum);
    return (
      <OturumBolmesi
        key={kimlik}
        {...ortak}
        baslik={gosterilen.baslik}
        hal={hali(gosterilen.kimlik)}
        ajanlar={[gosterilen.ajan]}
        ajanMetni={model ? `${ajan} · ${model}` : ajan}
        baglam={baglam}
        yazilabilir={gosterilen.yazilabilir}
        onTekBasina={() => bolmeleriDegistir(tekBasina(duzen, kimlik))}
        onDegistir={() => bolmeleriDegistir(bosalt(duzen, kimlik))}
      >
        {baslangic && catalBandi(baslangic)}
        {aktarmaBandi(gosterilen.kimlik)}
        <GorevSohbeti
          calistirma={calistirmasi(gosterilen.kimlik)}
          ajan={gosterilen.ajan}
          simdi={simdi()}
          onIste={gorevIste}
        >
          <OturumAkisi oturum={gosterilen} eylemler={eylemler} devirler={devirler} />
        </GorevSohbeti>
        {tutulanKarti(bolme)}
      </OturumBolmesi>
    );
  };

  const yeniTutulan = secili === null && tutulanKarti(odak);
  const onerilenler = (
    <OnerilenOturumlar
      oneriler={oneriler.flatMap(({ session_id, reason }) => {
        const ozeti = oturumOzeti(session_id);
        return ozeti && anaKip.listelenir(ozeti)
          ? {
              kimlik: session_id,
              baslik: oturumBasligi(ozeti),
              ajan: oturumAjani(ozeti),
              neden: reason,
              sonMs: ozeti.last_event_at_ms,
            }
          : [];
      })}
      // The first message continues it, as in any session that has ended.
      onSurdur={oturumaYaz}
      simdi={simdi()}
    />
  );
  /** The page a chat begins on, with nothing else to show in its place. */
  const sohbetBaslar = !kodda && yeniOturumGorunur && !baslatmaSorunu && !yeniTutulan;
  const sekmeler = duzen.bolmeler
    .map(({ kimlik, oturum: acikOlan, yeni }, sira) => ({
      kimlik,
      no: sira + 1,
      baslik:
        acikOlan !== null
          ? acikOturum(acikOlan).baslik
          : yeni
            ? bolmeMetni.yeniOturum
            : bolmeMetni.bosBolme,
      hal: acikOlan === null ? null : hali(acikOlan),
    }))
    .filter((_, sira) => !yer.gorunenler.includes(sira));

  const duzenSecimi = {
    bolmeSayisi: duzen.bolmeler.length,
    onSec: (sayi: DuzenSayisi) => setDuzen(duzenSec(duzen, sayi)),
  };
  const devredenOturum = devreden === null ? null : acikOturum(devreden);
  const devredenOzet = devreden === null ? null : oturumOzeti(devreden);
  const silinecekOzet = silinecek === null ? null : oturumOzeti(silinecek);
  const suruklenenOzet = suruklenen ? oturumOzeti(suruklenen.oturum) : null;

  const cekmeceDugmesi = yer.kenarGizli && (
    <button
      ref={cekmece.dugme}
      type="button"
      className="ibtn"
      aria-label={bolmeMetni.kenariAc}
      title={bolmeMetni.kenariAc}
      aria-expanded={cekmece.acik}
      onClick={cekmece.degistir}
    >
      <Simge ad="panel" boyut={17} />
    </button>
  );
  const kenarCubugu = (
    <KenarCubugu
      kip={taraflar.kip}
      onKip={yer.kenarGizli ? anaKip.sec : undefined}
      proje={proje ? { ad: klasorAdi(proje), yol: proje } : null}
      projesiz={projesizde}
      gruplar={gruplar}
      okunuyor={!duzenOkundu}
      seciliKimlik={secili}
      ajanOzeti={ajanYok ? baglantiMetni.hazirYok : null}
      rutinlerde={rutinAcik}
      rutinBekleyen={rutinler.liste ? bekleyenSayisi(rutinler.liste) : 0}
      telefonBagli={false}
      kullanim={
        <Kullanim
          raporlar={hesapliAjanlar ?? []}
          kotalar={kotalar}
          yerelModel={acikModeller(yerel).length}
          onBagla={kartlariAc}
          simdi={simdi}
        />
      }
      onProjeSec={() => void klasorSec()}
      onOturumSec={oturumSec}
      onYeni={yeniOturumEkrani}
      onAyarlar={() => setAcikAyar("genel")}
      onAra={() => setAramaAcik(true)}
      onKitaplik={() => setAcikAyar("komutlar")}
      onRutinler={() => {
        setRutinAcik(true);
        if (yer.kenarGizli) {
          cekmeceyiKapat();
        }
      }}
      onEklentiler={() => setAcikAyar("eklentiler")}
      onAjanlar={() => setOdaAcik(true)}
      onHesaplar={() => setAcikAyar("hesaplar")}
      onVault={vaultVar ? () => setVaultAcik(true) : undefined}
      bolmeNumaralari={bolmeli ? numaralar : undefined}
      onAltSohbet={altSohbetAc}
      sohbetIsleri={sohbetIsleri}
      onOturumBasildi={suruklemeyeBasla}
    />
  );

  const sohbetEngeli = {
    klasor: projesiz.klasor,
    ajan: secilenAjan,
    onYenidenDene: projesiz.ac,
  };

  const yorumlariYaz = (kimlik: string, yeni: FarkYorumu[]) =>
    setYorumlar((onceki) => new Map(onceki).set(kimlik, yeni));
  /** By itself it waits behind a running turn: most of what is sent this way is no reason to break into it. */
  const arkadanGonder = async (
    kimlik: string,
    mesaj: string,
    delivery: Delivery = "queue",
    pictures: string[] = [],
  ) => {
    const cevap = await cekirdek.istek({
      method: "send_message",
      params: {
        session_id: kimlik,
        text: mesaj,
        delivery,
        ...(pictures.length > 0 && { pictures }),
      },
    });
    if (cevap.type === "routing_held") {
      // It waits where the question about it is asked, behind what is written there.
      const yazilan = taslaklar.get(kimlik)?.metin ?? "";
      taslagiYaz(kimlik, { metin: [yazilan, mesaj].filter(Boolean).join("\n\n") });
      tutulanlar.tut(kimlik, { neden: cevap.held, metin: mesaj, gonderim: delivery });
    }
  };
  /** Hands the core a picture of the previewed page, and gives the name a message calls it by. */
  const goruntuyuTut = async (png: string): Promise<string> => {
    const name = onizlemeMetni.onizleme;
    const cevap = await cekirdek.istek({ method: "keep_picture", params: { name, png } });
    if (cevap.type !== "picture_taken" || cevap.picture === null) {
      throw new Error("the core took no picture of the preview");
    }
    return cevap.picture.id;
  };
  /** What to change about a plan: a no while it waits, and the words into the turn that hears it. */
  const planaYorumYolla = async (kimlik: string, plan: Plan, mesaj: string) => {
    if (plan.onay === null) {
      await eylemler.planYanitla?.(plan, false);
    }
    await arkadanGonder(kimlik, mesaj, "interject");
  };
  const yorumlariGonder = async (kimlik: string, mesaj: string) => {
    await arkadanGonder(kimlik, mesaj);
    yorumlariYaz(kimlik, []);
  };
  const acikNot = acik?.durum.not ?? null;
  const ustSerit = (
    <UstSerit
      baslik={oturum ? oturumBasligi(oturum) : kodda ? m.yeniOturum : projesizMetni.yeniSohbet}
      dal={kodda && degisiklikler.durum === "hazir" ? degisiklikler.proje.branch : null}
      kapsayicida={acik?.durum.kapsayicida}
      onNot={
        vaultVar && acikNot !== null
          ? () => {
              setAcilacakNot(acikNot);
              setVaultAcik(true);
            }
          : undefined
      }
      menu={
        acik && klasor
          ? {
              onAltSohbet: acik.yazilabilir ? () => altSohbetAc(acik.kimlik) : undefined,
              onDegisiklikler: kodda ? () => farkiAc() : undefined,
              onNoktalar: kodda ? () => setYanPanel("noktalar") : undefined,
              onOnizleme: kabuk.onizleme ? () => onizlemeyiAc() : undefined,
              onAgac: acik.yazilabilir ? () => setYanPanel("agac") : undefined,
              oncePlan: planIstenir
                ? { acik: planIsteniyor, onDegistir: (on) => void planIste(acik.kimlik, on) }
                : undefined,
              onKaldir: !turSuruyor ? () => void listedenKaldir(acik.kimlik) : undefined,
              tasima:
                tasimaAcik && acik.yazilabilir
                  ? {
                      hedefler: hazirAjanlar
                        .filter((ajan) => ajan !== acik.ajan)
                        .filter(yanindaCalisir(oturum)),
                      onTasi: (hedef) => setTasinan({ oturum: acik.kimlik, hedef }),
                    }
                  : undefined,
            }
          : undefined
      }
      ajanlar={secili ? [seciliAjan] : []}
      oran={acik && surenOran(acik.durum)}
      calisiyor={turSuruyor}
      onKontrolOdasi={() => setOdaAcik(true)}
      web={
        acik && (kabuk.onizleme || webGorunen)
          ? {
              acik: webGorunen,
              onDegistir: () =>
                webGorunen ? setYanPanel(null) : webeBak(webIsi(acik.olaylar) ?? undefined),
            }
          : undefined
      }
      terminal={terminaller ? { acik: terminalAcik, onDegistir: terminaliDegistir } : undefined}
      onDevret={acik && devredilebilirMi(acik) ? () => eylemler.devret(acik.kimlik) : undefined}
      bas={cekmeceDugmesi}
      duzen={
        (bolmeli || tumOturumlar.length > 0) &&
        (yer.dar ? <DuzenMenusu {...duzenSecimi} /> : <DuzenSecici {...duzenSecimi} />)
      }
      dar={yer.dar && bolmeli}
    />
  );

  /** The one panel beside the chat. */
  const yandaki = (): { ad: PanelAdi; icerik: ReactNode } | null => {
    if (gosterilenKol) {
      return {
        ad: "kol",
        icerik: (
          <KolPaneli
            kollar={acikKollar.map((kol) => ({ kol, hal: kolunHali(kol) }))}
            secili={gosterilenKol.kimlik}
            onSec={setSecilenKol}
            onKapat={() => setYanPanel(null)}
            onDurdur={() => eylemler.durdur(gosterilenKol.kimlik)}
            onGonder={(metin) => arkadanGonder(gosterilenKol.kimlik, metin)}
          >
            <OturumAkisi
              oturum={acikOturum(gosterilenKol.kimlik)}
              eylemler={eylemler}
              devirler={devirler}
            />
          </KolPaneli>
        ),
      };
    }
    if (acikBelge && acik) {
      return {
        ad: "belge",
        icerik: (
          <BelgePaneli
            key={acikBelge.kimlik}
            ad="belge"
            baslik={acikBelge.baslik}
            kapatma={belgeMetni.kapat}
            onKapat={() => setYanPanel(null)}
            metin={acikBelge.metin}
            yorum={
              acik.yazilabilir
                ? {
                    ajan: acik.ajan,
                    onGonder: (mesaj) =>
                      arkadanGonder(acik.kimlik, belgeyeDair(acikBelge, mesaj), "interject"),
                    secici: oturumSecici,
                    calisiyor: turSuruyor,
                  }
                : undefined
            }
            duzenleme={
              acik.yazilabilir
                ? {
                    secenekler: acikBelge.secenekler,
                    onKaydet: async (metin) => {
                      await cekirdek.istek({
                        method: "edit_document",
                        params: {
                          session_id: acik.kimlik,
                          document_id: acikBelge.kimlik,
                          version: acikBelge.surum,
                          text: metin,
                        },
                      });
                    },
                  }
                : undefined
            }
          />
        ),
      };
    }
    if (acikPlan && acik) {
      return {
        ad: "plan",
        icerik: (
          <PlanPaneli
            key={acik.kimlik}
            plan={acikPlan}
            onKapat={() => setYanPanel(null)}
            yorum={
              acik.yazilabilir
                ? {
                    ajan: acik.ajan,
                    onGonder: (mesaj) => planaYorumYolla(acik.kimlik, acikPlan, mesaj),
                    secici: oturumSecici,
                    calisiyor: turSuruyor,
                  }
                : undefined
            }
          />
        ),
      };
    }
    if (noktalarAcik && acik && klasor) {
      return {
        ad: "noktalar",
        icerik: (
          <CanliNoktalar
            key={klasor}
            cekirdek={cekirdek}
            klasor={klasor}
            vesile={`${acik.olaylar.length}`}
            onKapat={() => setYanPanel(null)}
            onGeriYuklendi={() => setGeriYukleme((onceki) => onceki + 1)}
            simdi={simdi}
          />
        ),
      };
    }
    if (onizlemeAcik && kabuk.onizleme) {
      return {
        ad: "onizleme",
        icerik: (
          <CanliOnizleme
            key={onizlenen}
            kabuk={kabuk.onizleme}
            ilkAdres={onizlenen}
            ajan={acik?.yazilabilir ? acik.ajan : null}
            onMesaj={async (mesaj, goruntu) => {
              if (acik) {
                const resimler = goruntu === null ? [] : [await goruntuyuTut(goruntu)];
                await arkadanGonder(acik.kimlik, mesaj, "queue", resimler);
              }
            }}
            onKapat={() => setYanPanel(null)}
          />
        ),
      };
    }
    if (agacAcik && acik?.yazilabilir) {
      return {
        ad: "agac",
        icerik: (
          <CanliAgac
            cekirdek={cekirdek}
            oturum={acik.kimlik}
            vesile={`${oturumlar.length} ${acik.olaylar.length}`}
            onAc={oturumSec}
            onKapat={() => setYanPanel(null)}
            simdi={simdi}
          />
        ),
      };
    }
    if (farkAcik && acik && klasor) {
      return {
        ad: "fark",
        icerik: (
          <FarkPaneli onKapat={() => setYanPanel(null)}>
            <CanliFark
              key={`${acik.kimlik} ${farkDosyasi ?? ""}`}
              cekirdek={cekirdek}
              klasor={klasor}
              ilkDosya={farkDosyasi}
              degisiklikler={degisiklikler}
              ajan={acik.ajan}
              yorumlar={yorumlar.get(acik.kimlik) ?? YORUM_YOK}
              onYorumlar={(yeni) => yorumlariYaz(acik.kimlik, yeni)}
              onGonder={yazilabilir ? (mesaj) => yorumlariGonder(acik.kimlik, mesaj) : undefined}
              simdi={simdi}
            />
          </FarkPaneli>
        ),
      };
    }
    if (yanPanel === "tarayici" && acik) {
      return {
        ad: "tarayici",
        icerik: (
          <TarayiciIzleme
            key={acik.kimlik}
            cekirdek={cekirdek}
            oturum={acik.kimlik}
            onKapat={() => setYanPanel(null)}
          />
        ),
      };
    }
    return null;
  };
  const terminalPaneli = terminaller && terminalAcik && (
    <TerminalPaneli
      terminaller={terminaller}
      klasor={klasor ?? proje}
      dolu={yandaki() === null}
      onMesajaEkle={yazilabilir ? terminaldenEkle : undefined}
      onGizle={terminaliGizle}
    />
  );

  return (
    <OdemeBaglami value={odemeli}>
      <BaglantiAcBaglami value={baglantiAc}>
        <DosyaAcBaglami value={kabuk.dosyayiAc ?? null}>
          <BelgeBaglami value={belgeIslevleri}>
            <KolBaglami value={kolIslevleri}>
              <Cerceve
                menu={{
                  onSohbetAktar: aktarmayiAc,
                  onAyarlar: () => setAcikAyar("genel"),
                  onKisayollar: () => setAcikAyar("kisayollar"),
                  onRehber: () => setRehberBolumu(0),
                  onGuncelle: guncelleme
                    ? () => {
                        guncelleme.denetle();
                        setAcikAyar("hakkinda");
                      }
                    : undefined,
                  onHakkinda: () => setAcikAyar("hakkinda"),
                }}
                kip={taraflar.kip}
                onKip={anaKip.sec}
                kenarGizli={yer.kenarGizli}
                kenar={
                  yer.kenarGizli
                    ? cekmece.acik && (
                        <div ref={cekmece.menu} className="cekmece">
                          {kenarCubugu}
                        </div>
                      )
                    : kenarCubugu
                }
              >
                {rutinAcik ? (
                  <CanliRutinler
                    cekirdek={cekirdek}
                    rutinler={rutinler}
                    projeler={bilinenProjeler}
                    proje={proje}
                    onKlasorSec={() => kabuk.klasorSec()}
                    onSohbetiAc={oturumSec}
                    bas={cekmeceDugmesi}
                    onKapat={() => setRutinAcik(false)}
                  />
                ) : (
                  <SohbetEkrani
                    sondan={Boolean(acik)}
                    acilis={sohbetBaslar && onerilenler}
                    ust={ustSerit}
                    ustAlt={
                      <>
                        <YeniModelBandi
                          haberler={yeniModeller.haberler}
                          onKapat={yeniModeller.goruldu}
                        />
                        {!bolmeli && (
                          <>
                            {calistirma?.quota && (
                              <KotaBandi
                                calistirma={calistirma}
                                quota={calistirma.quota}
                                ajan={seciliAjan}
                                otekiler={otekiKotalar(
                                  ajanRaporlari ?? [],
                                  kotalar,
                                  seciliAjan,
                                  simdi(),
                                )}
                                simdi={simdi()}
                              />
                            )}
                            {catal && catalBandi(catal)}
                            {aktarmaBandi(secili)}
                          </>
                        )}
                      </>
                    }
                    yazmaKutusu={
                      <YazmaKutusu
                        alan={yaziAlani}
                        ekler={
                          <>
                            {taslak.alintilar.length > 0 && (
                              <AlintiEkleri alintilar={taslak.alintilar} onCikar={alintiyiCikar} />
                            )}
                            {taslak.resimler.length > 0 && (
                              <ResimEkleri resimler={taslak.resimler} onCikar={resmiCikar} />
                            )}
                          </>
                        }
                        resimEkle={
                          resimAcikMi() &&
                          yazilabilir && (
                            <ResimDugmesi
                              cekirdek={cekirdek}
                              onResim={(resim) =>
                                taslagiYaz(taslakAnahtari(odak), {
                                  resimler: [...taslak.resimler, resim],
                                })
                              }
                              engel={resimEngeli}
                            />
                          )
                        }
                        hedef={
                          bolmeli && (
                            <YazmaHedefi
                              no={odakSirasi + 1}
                              baslik={acik?.baslik ?? null}
                              yeni={odak.yeni}
                              yazilabilir={yazilabilir}
                              kisayol={yer.dar ? undefined : duzen.bolmeler.length}
                            />
                          )
                        }
                        metin={taslak.metin}
                        onMetin={(metin) => {
                          const cagri = secili === null ? seslenis(metin) : null;
                          // A chat that has not begun begins with the agent it calls.
                          if (
                            cagri &&
                            /\s/.test(metin.trimStart()) &&
                            seslenilenler.includes(cagri.ajan)
                          ) {
                            modelSec(cagri.ajan, null);
                            taslagiYaz(taslakAnahtari(odak), { metin: cagri.not });
                          } else {
                            taslagiYaz(taslakAnahtari(odak), { metin });
                          }
                        }}
                        seslenme={{
                          ajanlar: seslenilenler,
                          yeni: secili === null,
                          onSec: (ajan) => {
                            if (secili === null) {
                              modelSec(ajan, null);
                            }
                            taslagiYaz(taslakAnahtari(odak), {
                              metin: secili === null ? "" : `@${ajan} `,
                            });
                          },
                        }}
                        dikte={{ taslak: taslakAnahtari(odak), sonradan: taslagaEkle }}
                        onGonder={
                          yazilabilir &&
                          !yazmaKapali &&
                          (secili || (!tanimOlmaz && (projesiz.acik ? projesizHazir : proje)))
                            ? () => void gonder()
                            : undefined
                        }
                        onDurdur={
                          turSuruyor && secili !== null ? () => eylemler.durdur(secili) : undefined
                        }
                        onEkle={
                          dosyaEkleme && ekKlasoru
                            ? () => void dosyaEkleme.ekle(taslakAnahtari(odak), ekKlasoru)
                            : undefined
                        }
                        ipucu={ipucu}
                        baglam={durum?.baglam ?? null}
                        baglamIsleri={
                          secili !== null
                            ? {
                                ajan: seciliAjan,
                                onBak: yazilabilir ? () => void baglamaBak(secili) : undefined,
                                onSikistir:
                                  yazilabilir && SIKISTIRANLAR.has(seciliAjan)
                                    ? () => void sikistir(secili)
                                    : undefined,
                                esik: SIKISTIRANLAR.has(seciliAjan) ? esik : undefined,
                              }
                            : undefined
                        }
                        model={kuralliModel}
                        ajanSecici={
                          oturumSecici ??
                          (secili === null && ajanRaporlari
                            ? {
                                etiket: yazmaKapali
                                  ? baglantiMetni.ajanBagliDegil
                                  : kurallarSecer
                                    ? yonlendirmeMetni.cip
                                    : (secilenModel?.name ??
                                      ajaninModeli(secimMetni, secilenAjan, secilenCaba)),
                                caba: secilenCaba && cabaAdi(secimMetni, secilenAjan, secilenCaba),
                                menu: (kapat) => (
                                  <AjanModelMenusu
                                    raporlar={ajanRaporlari}
                                    secilenAjan={secilenAjan}
                                    secilenModel={secilenModel}
                                    secilenCaba={secilenCaba}
                                    listeler={modelListeleri}
                                    onModel={modelSec}
                                    onCaba={cabaSec}
                                    onBak={modellereBak}
                                    onListele={(ajan) => void modelleriYenile(ajan)}
                                    onYenidenTara={() => void yenidenTara()}
                                    onHesaplar={() => setAcikAyar("hesaplar")}
                                    kurallar={
                                      kurallarAcik
                                        ? {
                                            secili: kurallarSecer,
                                            onSec: () => {
                                              setIstenenAjan(null);
                                              kapat();
                                            },
                                          }
                                        : undefined
                                    }
                                    yerel={
                                      yerel
                                        ? {
                                            modeller: yerel,
                                            araniyor: yerelDurum.araniyor,
                                            onAra: () => void yerelAramayiAyarla(true),
                                            onTara: () => void yereliTara(),
                                          }
                                        : undefined
                                    }
                                  />
                                ),
                              }
                            : undefined)
                        }
                        cip={
                          secili !== null && yazilabilir ? (
                            <>
                              {turSuruyor && taslak.zaman === null && (
                                <GonderimSecici
                                  secili={taslak.gonderim}
                                  onSec={(gonderim) =>
                                    taslagiYaz(taslakAnahtari(odak), { gonderim })
                                  }
                                />
                              )}
                              <ZamanDugmesi
                                secili={taslak.zaman}
                                onSec={(zaman) => {
                                  taslagiYaz(taslakAnahtari(odak), { zaman });
                                  yaziAlani.current?.focus();
                                }}
                                yenilenmeMs={sonrakiler.liste?.quota?.resets_at_ms ?? null}
                                engel={zamanEngeli}
                                simdi={simdi}
                              />
                            </>
                          ) : secili === null && !yazmaKapali && tanimlar.tanimlar.length > 0 ? (
                            <TanimSecimi
                              tanimlar={tanimlar}
                              ajan={secilenAjan}
                              secili={secilenTanim}
                              onSec={tanimSec}
                            />
                          ) : null
                        }
                        yerTutucu={yerTutucu}
                        kapali={yazmaKapali}
                        ust={
                          <>
                            {durum && durum.bekleyenDevirler.length > 0 && (
                              <BekleyenDevirler isler={durum.bekleyenDevirler} />
                            )}
                            {durum && durum.kuyruk.length > 0 && (
                              <Kuyruk mesajlar={durum.kuyruk} onSimdi={siradakiniSimdiGonder} />
                            )}
                            {sonrakiler.liste && (
                              <SonrakiMesajlar
                                key={secili}
                                mesajlar={sonrakiler.liste.messages}
                                onIste={sonrakiIste}
                                simdi={simdi}
                              />
                            )}
                            {durum && secili !== null && durum.acikProgramlar.length > 0 && (
                              <AcikProgramlar
                                programlar={durum.acikProgramlar}
                                gosterilenler={durum.gosterilenler}
                                tusVar={durum.durdurmaTusu}
                                ajan={AJAN_ADLARI[durum.ajan].ad}
                                onKapat={() =>
                                  void cekirdek.istek({
                                    method: "close_computer",
                                    params: { session_id: secili },
                                  })
                                }
                              />
                            )}
                            {durum?.sormaz && secili !== null && (
                              <SormazSeridi
                                onGeri={() =>
                                  void cekirdek.istek({
                                    method: "ask_nothing",
                                    params: { session_id: secili, on: false },
                                  })
                                }
                              />
                            )}
                            {secili !== null && gitmeyenler.has(secili) && (
                              <div className="note2" role="alert">
                                <Simge ad="alert" boyut={14} renk="var(--warn)" />
                                {gitmeyenler.get(secili)}
                              </div>
                            )}
                            {!bolmeli && <KolSeridi kollar={acikKollar} />}
                            {secili === null && ustBaslik !== null && (
                              <AltSohbetSeridi
                                baslik={ustBaslik}
                                onVazgec={() => taslagiYaz(taslakAnahtari(odak), { ust: null })}
                              />
                            )}
                            {secili === null && kayitTercihi === "sor" && !yazmaKapali && (
                              <KayitSorusu
                                secili={taslak.kayit}
                                acilacakVault={vault && !vault.acik ? vault.klasor : null}
                                bekliyor={kayitBekleyen === taslakAnahtari(odak)}
                                onSec={(kayit) => {
                                  taslagiYaz(taslakAnahtari(odak), { kayit });
                                  if (kayitBekleyen === taslakAnahtari(odak)) {
                                    void oturumBaslat(odak, gidenMetin(taslak), null, kayit);
                                  }
                                }}
                              />
                            )}
                            {/* A pane of its own has no page for a new chat. */}
                            {bolmeli && projesiz.acik && <SohbetEngeli {...sohbetEngeli} />}
                            {eklenen !== undefined && <EklenenDosyalar sonuc={eklenen} />}
                          </>
                        }
                      />
                    }
                    izgara={
                      bolmeli && (
                        <BolmeIzgarasi
                          sutunlar={yer.sutunlar}
                          onde={bolmelerOnde}
                          sekmeler={
                            sekmeler.length > 0 && (
                              <BolmeSekmeleri
                                sekmeler={sekmeler}
                                dar={yer.dar}
                                onSec={(kimlik) => bolmeleriDegistir(bolmeyeOdaklan(duzen, kimlik))}
                              />
                            )
                          }
                        >
                          {duzen.bolmeler.map(bolmeCiz)}
                        </BolmeIzgarasi>
                      )
                    }
                    ortu={
                      suruklenen &&
                      suruklenen.oturum !== secili && (
                        <YanaBirakma
                          baslik={suruklenenOzet ? oturumBasligi(suruklenenOzet) : m.yeniOturum}
                          acikOturumVar={secili !== null}
                        />
                      )
                    }
                  >
                    {acik ? (
                      <>
                        <GorevSohbeti
                          calistirma={calistirma}
                          ajan={acik.ajan}
                          simdi={simdi()}
                          onIste={gorevIste}
                        >
                          <OturumAkisi oturum={acik} eylemler={eylemler} devirler={devirler} />
                        </GorevSohbeti>
                        {tutulanKarti(odak)}
                      </>
                    ) : baslatmaSorunu ? (
                      baslatmaKarti(odak, baslatmaSorunu)
                    ) : yeniTutulan ? (
                      yeniTutulan
                    ) : kartlarGorunur ? (
                      <BaglantiKartlari
                        raporlar={hesapliAjanlar ?? []}
                        ekKartlar={
                          yerel
                            ? [
                                yerelKart(
                                  yerel,
                                  {
                                    yerel: yerelMetni,
                                    sohbet: m,
                                    baglanti: baglantiMetni,
                                    politika: politikaMetni,
                                  },
                                  {
                                    onAra: () => void yerelAramayiAyarla(true),
                                    onTara: () => void yereliTara(),
                                    onModelSec: () => setAcikAyar("hesaplar"),
                                    onBasla: () => ajanlaBasla("local"),
                                  },
                                ),
                              ]
                            : undefined
                        }
                        oturumVar={tumOturumlar.length > 0}
                        onGiris={(ajan) => void girisYap(ajan)}
                        onSayfaAc={(adres) => void kabuk.disaridaAc(adres)}
                        onBasla={ajanlaBasla}
                        onYenidenTara={() => void yenidenTara()}
                        onKlasorSec={() => void klasorSec()}
                      />
                    ) : (
                      <>
                        {!kodda ? (
                          <SohbetAcilisi {...sohbetEngeli} />
                        ) : (
                          <>
                            <IlkAcilis
                              ajanlar={
                                hesapliAjanlar?.map((rapor) =>
                                  ajanSatiri(rapor, m, politikaMetni),
                                ) ?? null
                              }
                              onKlasorSec={() => void klasorSec()}
                              onYenidenTara={() => void yenidenTara()}
                            />
                            <ProjesizGirisi onBasla={projesizBasla} />
                          </>
                        )}
                        {kodda && onerilenler}
                      </>
                    )}
                  </SohbetEkrani>
                )}
                {!rutinAcik && <YanSutun panel={yandaki()} terminal={terminalPaneli} />}
              </Cerceve>
              {suruklenen && suruklenenOzet && (
                <TasinanOturum
                  baslik={oturumBasligi(suruklenenOzet)}
                  hal={hali(suruklenen.oturum)}
                  ajanlar={[oturumAjani(suruklenenOzet)]}
                  x={suruklenen.x}
                  y={suruklenen.y}
                />
              )}
              {rehberBolumu !== null && (
                <Rehber
                  sira={rehberBolumu}
                  onSira={setRehberBolumu}
                  ajanlar={ajanRaporlari}
                  onAyar={setAcikAyar}
                  onVaultAc={vaultVar ? () => setVaultAcik(true) : undefined}
                  onKapat={() => {
                    rehberGorulduSay();
                    setRehberBolumu(null);
                  }}
                />
              )}
              {silinecekOzet && (
                <SilmePenceresi
                  baslik={oturumBasligi(silinecekOzet)}
                  onSil={() => kaliciSil(silinecekOzet.session_id)}
                  onKapat={() => setSilinecek(null)}
                />
              )}
              {devredenOturum && devredenOzet && (
                <CanliDevir
                  cekirdek={cekirdek}
                  gonderen={{
                    kimlik: devredenOturum.kimlik,
                    ajan: devredenOturum.ajan,
                    cevap: devredilecekCevap(devredenOturum),
                  }}
                  proje={devredenOzet.scratch ? anaMetni.sohbet : oturumunProjesi(devredenOzet)}
                  adaylar={oturumlar.filter(
                    (aday) =>
                      aday.session_id !== devredenOturum.kimlik &&
                      !aday.removed &&
                      projeAnahtari(aday.cwd) === projeAnahtari(devredenOzet.cwd) &&
                      aday.agent !== null,
                  )}
                  olaylar={canliOlaylar}
                  oturumAjani={oturumAjani}
                  oturumBasligi={oturumBasligi}
                  yeniAjanlar={hazirAjanlar.filter(yanindaCalisir(devredenOzet))}
                  onGonderildi={(yeni) => {
                    setDevreden(null);
                    if (yeni) {
                      setBaslatilanlar((onceki) => new Map(onceki).set(yeni.kimlik, yeni.ajan));
                    }
                    void listeyiYenile();
                  }}
                  onKapat={() => setDevreden(null)}
                />
              )}
              {tasinan && (
                <CanliTasima
                  cekirdek={cekirdek}
                  {...tasinan}
                  projesiz={oturumOzeti(tasinan.oturum)?.scratch === true}
                  onTasindi={(yeni) => {
                    setTasinan(null);
                    setBaslatilanlar((onceki) => new Map(onceki).set(yeni, tasinan.hedef));
                    oturumSec(yeni);
                    void listeyiYenile();
                  }}
                  onKapat={() => setTasinan(null)}
                />
              )}
              {aramaAcik && (
                <CanliArama
                  cekirdek={cekirdek}
                  oturumBul={(sonuc, cliOturumu) => {
                    const ozeti = oturumOzeti(
                      cliOturumu ? CLI_ONEKI + sonuc.session_id : sonuc.session_id,
                    );
                    return (
                      ozeti && {
                        kimlik: ozeti.session_id,
                        baslik: oturumBasligi(ozeti),
                        ajan: oturumAjani(ozeti),
                        cwd: projeAnahtari(ozeti.cwd),
                        sonOlayMs: ozeti.last_event_at_ms,
                      }
                    );
                  }}
                  proje={
                    kodda && proje ? { ad: klasorAdi(proje), yol: projeAnahtari(proje) } : null
                  }
                  onAc={(kimlik, seq) => {
                    setAramaAcik(false);
                    oturumSec(kimlik);
                    mesajaGit({ oturum: kimlik, seq });
                  }}
                  onKapat={() => setAramaAcik(false)}
                  simdi={simdi()}
                />
              )}
              {aktarmaAcik && (
                <SohbetAktarma
                  girdiler={gecmis}
                  okunuyor={gecmisOkunuyor}
                  simdi={simdi()}
                  onAktar={(agent, agent_session_ids) =>
                    sohbetAktar({
                      method: "take_over_agent_sessions",
                      params: { agent, agent_session_ids },
                    })
                  }
                  onDosyadanAktar={(folder, ids) =>
                    sohbetAktar({ method: "take_over_chat_export", params: { folder, ids } })
                  }
                  klasorSec={() => kabuk.klasorSec()}
                  onDosyaOku={dosyayiOku}
                  onKapat={() => setAktarmaAcik(false)}
                />
              )}
            </KolBaglami>
          </BelgeBaglami>
        </DosyaAcBaglami>
      </BaglantiAcBaglami>
    </OdemeBaglami>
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
  const yerelMetni = useYerelMetinleri();
  const eklentiMetni = useEklentiMetinleri();
  const guvenMetni = useKlasorGuveniMetinleri();
  const ajanDurumu: AgentState | null =
    hata.kod === "locked_by_policy" ? { status: "not_allowed" } : hata.ajanDurumu;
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
            <span>
              {hata.kod === "local_model_unavailable"
                ? yerelMetni.kullanilamiyor
                : hata.kod === "plugin_agent_unavailable"
                  ? eklentiMetni.ajan.kapali
                  : hata.kod === "folder_not_trusted"
                    ? guvenMetni.baslatilmadi
                    : hata.message}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
