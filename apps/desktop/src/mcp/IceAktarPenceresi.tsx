import { useState } from "react";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { McpCandidate } from "../protokol/uretilen/McpCandidate";
import type { McpCliFile } from "../protokol/uretilen/McpCliFile";
import type { McpImportPick } from "../protokol/uretilen/McpImportPick";
import { retMetni } from "./cevaplar";
import { ucMetni } from "./komut";
import { McpPencere } from "./McpPencere";
import { useMcpMetinleri } from "./metinler";

interface IceAktarPenceresiProps {
  /** `null` while the files are read. */
  dosyalar: readonly McpCliFile[] | null;
  sorun?: string | null;
  suruyor?: boolean;
  ilkSecim?: readonly string[];
  onAktar: (secilenler: McpImportPick[]) => void;
  onKapat: () => void;
}

const anahtari = (dosya: McpCliFile, aday: McpCandidate) => `${dosya.agent}/${aday.name}`;

/** The servers in the agent CLIs' own files, with where they were read (v5c.py `mcp_ice_aktar`). */
export function IceAktarPenceresi({
  dosyalar,
  sorun = null,
  suruyor = false,
  ilkSecim = [],
  onAktar,
  onKapat,
}: IceAktarPenceresiProps) {
  const m = useMcpMetinleri();
  const [secili, setSecili] = useState<ReadonlySet<string>>(new Set(ilkSecim));

  const degistir = (anahtar: string) =>
    setSecili((onceki) => {
      const sonraki = new Set(onceki);
      if (!sonraki.delete(anahtar)) {
        sonraki.add(anahtar);
      }
      return sonraki;
    });

  const secilenler = (dosyalar ?? []).flatMap((dosya) =>
    dosya.servers
      .filter((aday) => secili.has(anahtari(dosya, aday)))
      .map(({ name, fingerprint }) => ({ agent: dosya.agent, name, fingerprint })),
  );

  return (
    <McpPencere
      simge="file"
      baslik={m.iceAktarBasligi}
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          disabled={secilenler.length === 0}
          aria-disabled={suruyor || undefined}
          onClick={() => {
            if (!suruyor) {
              onAktar(secilenler);
            }
          }}
        >
          {m.aktar(secilenler.length)}
        </button>
      }
    >
      {dosyalar === null && (
        <p className="mcp-p" role="status">
          {m.okunuyor}
        </p>
      )}
      {dosyalar?.map((dosya) => (
        <section key={dosya.path} className="mcp-kaynak" aria-label={dosya.path}>
          <div className="mcp-kaynak-bas">
            <b>{AJAN_ADLARI[dosya.agent].urun}</b>
            <span className="mono faint">{dosya.path}</span>
          </div>
          {dosya.state !== "read" || dosya.servers.length === 0 ? (
            <span className="help">
              {
                {
                  missing: m.dosyaYok,
                  unreadable: m.dosyaOkunamadi,
                  read: m.dosyadaSunucuYok,
                }[dosya.state]
              }
            </span>
          ) : (
            dosya.servers.map((aday) => (
              <Aday
                key={aday.name}
                aday={aday}
                secili={secili.has(anahtari(dosya, aday))}
                onDegistir={() => degistir(anahtari(dosya, aday))}
              />
            ))
          )}
        </section>
      ))}
      <div className="mcp-koruma">
        <span className="flbl">{m.aktarinca}</span>
        {m.aktarmaKurallari.map((kural) => (
          <span key={kural} className="mcp-koruma-satir">
            <Simge ad="check" boyut={14} kalinlik={2} />
            <span>{kural}</span>
          </span>
        ))}
      </div>
    </McpPencere>
  );
}

interface AdayProps {
  aday: McpCandidate;
  secili: boolean;
  onDegistir: () => void;
}

function Aday({ aday, secili, onDegistir }: AdayProps) {
  const m = useMcpMetinleri();
  const politika = usePolitikaMetinleri();
  const { state } = aday;
  const alinir = state.kind === "offered";
  const neden =
    state.kind === "refused"
      ? retMetni(m, politika, state.refusal)
      : state.kind === "not_understood"
        ? m.okunamayanTanim
        : null;
  return (
    <label className="mcp-aday" data-kapali={!alinir || undefined}>
      <input
        type="checkbox"
        className="x4a-cb-girdi"
        checked={secili}
        disabled={!alinir}
        aria-label={aday.name}
        onChange={onDegistir}
      />
      <span className={secili ? "x4a-cb on" : "x4a-cb"} aria-hidden="true">
        {secili && <Simge ad="check" boyut={12} kalinlik={2.6} />}
      </span>
      <span className="pcol">
        <b className="mono">{aday.name}</b>
        {aday.endpoint && <span className="mono">{ucMetni(aday.endpoint)}</span>}
        {alinir && aday.variables.length > 0 && (
          <span className="mono">{aday.variables.join(", ")}</span>
        )}
        {neden && <span>{neden}</span>}
      </span>
      {state.kind === "already_added" && <span className="mcp-ekli">{m.zatenEkli}</span>}
    </label>
  );
}
