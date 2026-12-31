import { type ReactNode, useMemo } from "react";
import { Ada, Kutu } from "../ada/Ada";
import { KipSecici } from "../anaMenu/KipSecici";
import { useAnaMenuMetinleri } from "../anaMenu/metinler";
import type { Izin } from "../durum/sohbet";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { AjanLogosu } from "../ortak/AjanLogosu";
import type { AjanTuru } from "../ortak/ajanlar";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { VaultNoteEntry } from "../protokol/uretilen/VaultNoteEntry";
import { SesliIci, sesliKutusu } from "../sesli/SesliKutu";
import { ajanSatiri } from "../sohbet/IlkAcilis";
import { IzinKarti } from "../sohbet/IzinKarti";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { HaritaResmi } from "../vault/VaultHaritasi";
import "../ada/ada.css";
import { useRehberMetinleri } from "./metinler";

/*
 * What stands above the words: Phoenix's own cards and island with sample content, so that the
 * user knows them when they meet them. Nothing in them can be pressed.
 */

const hicbirSey = () => {};

/** `ustten`: it hangs from the upper edge, as the island does from that of the screen. */
function Sahne({ ustten = false, children }: { ustten?: boolean; children: ReactNode }) {
  return (
    <div className={ustten ? "reh-sahne reh-ust" : "reh-sahne"} inert>
      {children}
    </div>
  );
}

const HESAPLILAR: readonly AjanTuru[] = ["claude", "codex", "gemini"];

/** The user's own agents, as they stand now. */
export function AjanSahnesi({ raporlar }: { raporlar: readonly AgentReport[] | null }) {
  const m = useSohbetMetinleri();
  const politika = usePolitikaMetinleri();
  const satirlar = (raporlar ?? [])
    .filter(({ agent }) => HESAPLILAR.includes(agent))
    .map((rapor) => ajanSatiri(rapor, m, politika));
  return (
    <div className="reh-sahne">
      {satirlar.length === 0 ? (
        <Logo size={72} />
      ) : (
        <ul className="reh-ajanlar">
          {satirlar.map(({ ajan, ad, surum, durum, durumMetni }) => (
            <li key={ajan}>
              <AjanLogosu tur={ajan} boyut={34} halka="var(--surface)" />
              <span className="pcol">
                <b>{ad}</b>
                <span>{surum}</span>
              </span>
              <span className="sp" />
              <span className={`st st-${durum}`}>
                <i />
                {durumMetni}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TarafSahnesi() {
  const { taraflar: m } = useRehberMetinleri();
  const { sohbet, kod } = useAnaMenuMetinleri();
  return (
    <Sahne>
      <div className="reh-taraflar">
        {(
          [
            ["sohbet", sohbet, m.sohbetOrnekleri],
            ["kod", kod, m.kodOrnekleri],
          ] as const
        ).map(([kip, ad, ornekler]) => (
          <div key={kip}>
            <div className="reh-taraf-bas">
              <KipSecici secili={kip} />
              <b>{ad}</b>
            </div>
            {ornekler.map((ornek) => (
              <p key={ornek}>{ornek}</p>
            ))}
          </div>
        ))}
      </div>
    </Sahne>
  );
}

const IZIN: Izin = {
  tur: "izin",
  istekKimligi: "rehber",
  parmakIzi: "rehber",
  arac: "Bash",
  girdi: { command: "npm test" },
  risk: "normal",
  oturumKapsami: "npm test",
  telefonaGitti: false,
  karar: null,
  kaynak: null,
};

export function IzinSahnesi() {
  return (
    <Sahne>
      <IzinKarti izin={IZIN} ajan="claude" etkin={false} onYanit={async () => {}} />
    </Sahne>
  );
}

const SUREN_ADIM = 2;

export function AdaSahnesi() {
  const { ada: m } = useRehberMetinleri();
  return (
    <Sahne ustten>
      <div className="ada-alan">
        <Ada
          acik
          onayVerilebilir
          karakter="sakin"
          simdiMs={0}
          onSohbet={hicbirSey}
          onYanit={hicbirSey}
          icerik={{
            tur: "calisiyor",
            oturum: "",
            kim: { ajan: "claude", ad: null },
            calisan: 1,
            baslik: m.is,
            adimlar: [],
            programlar: [],
            adim: {
              metin: m.adimlar[SUREN_ADIM] ?? "",
              sira: SUREN_ADIM + 1,
              toplam: m.adimlar.length,
              oran: { biten: SUREN_ADIM, toplam: m.adimlar.length },
              hepsi: m.adimlar.map((metin, sira) => ({ metin, biter: sira < SUREN_ADIM })),
            },
          }}
        />
      </div>
    </Sahne>
  );
}

const DINLIYOR = { tur: "dinliyor" } as const;
const OPUS = { ajan: "claude", ad: "Opus 5.6", caba: "high" } as const;

export function SesliSahne() {
  const { sesli: m } = useRehberMetinleri();
  return (
    <Sahne ustten>
      <div className="ada-alan">
        <Kutu {...sesliKutusu(DINLIYOR)}>
          <SesliIci hal={DINLIYOR} karakter="sakin" kullanilan={OPUS} onSustur={hicbirSey} />
        </Kutu>
      </div>
      <dl className="reh-sozler">
        {m.ornekler.map(({ soz, ne }) => (
          <div key={soz}>
            <dt>“{soz}”</dt>
            <dd>{ne}</dd>
          </div>
        ))}
      </dl>
    </Sahne>
  );
}

export function VaultSahnesi() {
  const { vault: m } = useRehberMetinleri();
  return (
    <Sahne>
      <div className="reh-vault">
        <ul>
          {m.klasorler.map((klasor) => (
            <li key={klasor}>
              <Simge ad="folder" boyut={15} />
              {klasor}
            </li>
          ))}
          <li className="secili">
            <Simge ad="file" boyut={15} />
            {m.not}
          </li>
        </ul>
        <div>
          <b>{m.not}</b>
          {m.satirlar.map((satir) => (
            <p key={satir}>{satir}</p>
          ))}
          <p className="reh-bag">{m.bag}</p>
        </div>
      </div>
    </Sahne>
  );
}

const BUGUN = Date.UTC(2026, 11, 29, 12);
const GUN_MS = 24 * 60 * 60 * 1000;
const KLASOR_NOTLARI = 40;
const bugun = () => new Date(BUGUN);

/** Some notes in each folder, linked to the first ones of it and here and there across. */
function ornekNotlar(klasorler: readonly string[]): VaultNoteEntry[] {
  const yol = (klasor: number, not: number) =>
    `${klasorler[klasor % klasorler.length]}/${(not % KLASOR_NOTLARI) + 1}.md`;
  return klasorler.flatMap((_, klasor) =>
    Array.from({ length: KLASOR_NOTLARI }, (_, not) => ({
      path: yol(klasor, not),
      modified_at_ms: BUGUN - ((not * not) / 6 + klasor) * GUN_MS,
      links: [
        ...(not > 0 ? [yol(klasor, Math.floor(not / 4))] : []),
        ...(not % 5 === 2 ? [yol(klasor + 1, not * 3)] : []),
      ],
    })),
  );
}

export function HaritaSahnesi() {
  const { klasorler } = useRehberMetinleri().vault;
  const notlar = useMemo(() => ornekNotlar(klasorler), [klasorler]);
  return (
    <div className="reh-sahne reh-harita">
      <HaritaResmi notlar={notlar} simdi={bugun} />
    </div>
  );
}

export function TelefonSahnesi() {
  const { telefon: m } = useRehberMetinleri();
  return (
    <Sahne>
      <div className="reh-telefon">
        <b>Phoenix</b>
        <ul>
          {m.sohbetler.map((sohbet, sira) => (
            <li key={sohbet}>
              <AjanLogosu tur={HESAPLILAR[sira] ?? "claude"} boyut={26} halka="var(--bg)" />
              <span>{sohbet}</span>
            </li>
          ))}
        </ul>
      </div>
    </Sahne>
  );
}

export function KisayolSahnesi() {
  const { kisayollar: m } = useRehberMetinleri();
  const satirlar = [
    [m.yeni, useKisayolYazisi("yeni-oturum")],
    [m.ara, useKisayolYazisi("ara")],
    [m.palet, useKisayolYazisi("komut-paleti")],
    [m.ayarlar, useKisayolYazisi("ayarlar")],
  ] as const;
  return (
    <div className="reh-sahne">
      <dl className="reh-tuslar">
        {satirlar.map(
          ([ad, tuslar]) =>
            // The user may have taken the keys off.
            tuslar && (
              <div key={ad}>
                <dt>{ad}</dt>
                <dd className="kbd">{tuslar}</dd>
              </div>
            ),
        )}
      </dl>
    </div>
  );
}
