import { type ReactNode, useId, useState } from "react";
import { Simge } from "../ortak/Simge";
import type { McpServer } from "../protokol/uretilen/McpServer";
import type { McpServerDraft } from "../protokol/uretilen/McpServerDraft";
import { ucMetni, ucuOku } from "./komut";
import { McpPencere } from "./McpPencere";
import { useMcpMetinleri } from "./metinler";

interface DegiskenSatiri {
  /** Tells the rows apart while their names are being written. */
  sira: number;
  ad: string;
  deger: string;
  /** The name a value is stored under; typing nothing keeps that value. */
  kayitliAd: string | null;
}

interface DuzenlePenceresiProps {
  /** The server that is changed; without one a new one is added. */
  sunucu?: McpServer;
  /** Why the core did not take it. */
  sorun?: string | null;
  suruyor?: boolean;
  onKaydet: (taslak: McpServerDraft) => void;
  onKaldir?: () => void;
  onKapat: () => void;
  /** The design-data mode draws its choice of a file below the fields, and its own button. */
  ek?: ReactNode;
  kaydetAdi?: string;
  ilk?: McpServerDraft;
}

function ilkSatirlar(sunucu?: McpServer, ilk?: McpServerDraft): DegiskenSatiri[] {
  if (sunucu) {
    return sunucu.variables.map(({ name, has_value }, sira) => ({
      sira,
      ad: name,
      deger: "",
      kayitliAd: has_value ? name : null,
    }));
  }
  return (ilk?.variables ?? []).map(({ name, value }, sira) => ({
    sira,
    ad: name,
    deger: value ?? "",
    kayitliAd: null,
  }));
}

/** Adds a server or changes one (v5c.py `mcp_ekle`). A stored value is never shown, only replaced. */
export function DuzenlePenceresi({
  sunucu,
  sorun = null,
  suruyor = false,
  onKaydet,
  onKaldir,
  onKapat,
  ek,
  kaydetAdi,
  ilk,
}: DuzenlePenceresiProps) {
  const m = useMcpMetinleri();
  const kimlik = useId();
  const ilkUc = sunucu?.endpoint ?? ilk?.endpoint;
  const [ad, setAd] = useState(sunucu?.name ?? ilk?.name ?? "");
  const [komut, setKomut] = useState(ilkUc ? ucMetni(ilkUc) : "");
  const [satirlar, setSatirlar] = useState(() => ilkSatirlar(sunucu, ilk));
  const [siradaki, setSiradaki] = useState(satirlar.length);
  const [kaldirSoruldu, setKaldirSoruldu] = useState(false);

  const uc = ucuOku(komut);
  const adresMi = uc?.kind === "address";
  const dolular = satirlar.filter((satir) => satir.ad.trim() || satir.deger);
  const adlar = dolular.map((satir) => satir.ad.trim());
  const onayDusecek =
    sunucu?.enabled === true &&
    uc !== null &&
    (JSON.stringify(uc) !== JSON.stringify(sunucu.endpoint) ||
      [...adlar].sort().join("\n") !==
        sunucu.variables
          .map((degisken) => degisken.name)
          .sort()
          .join("\n"));

  const degistir = (sira: number, yeni: Partial<DegiskenSatiri>) =>
    setSatirlar((onceki) =>
      onceki.map((satir) => (satir.sira === sira ? { ...satir, ...yeni } : satir)),
    );

  const kaydet = () => {
    if (!uc || suruyor) {
      return;
    }
    onKaydet({
      name: ad.trim(),
      endpoint: uc,
      // An empty field gives no value: the core keeps what is stored under the name, if anything.
      variables: dolular.map((satir) => ({ name: satir.ad.trim(), value: satir.deger || null })),
    });
  };

  return (
    <McpPencere
      simge="fis"
      baslik={sunucu ? m.duzenleBaslik(sunucu.name) : m.sunucuEkle}
      genis
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      dugmeler={
        <>
          {onKaldir && (
            <button
              type="button"
              className="btn2 danger mcp-kaldir"
              onClick={() => (kaldirSoruldu ? onKaldir() : setKaldirSoruldu(true))}
            >
              {kaldirSoruldu ? m.kaldirOnay : m.kaldir}
            </button>
          )}
          <button
            type="submit"
            form={`${kimlik}-form`}
            className="btn2 pri"
            disabled={!uc}
            aria-disabled={suruyor || undefined}
          >
            {kaydetAdi ?? (sunucu ? m.kaydet : m.ekle)}
          </button>
        </>
      }
    >
      <form
        id={`${kimlik}-form`}
        className="mcp-form"
        autoComplete="off"
        onSubmit={(olay) => {
          olay.preventDefault();
          kaydet();
        }}
      >
        <div className="mcp-iki">
          <div className="field">
            <label className="flbl" htmlFor={`${kimlik}-ad`}>
              {m.ad}
            </label>
            <input
              id={`${kimlik}-ad`}
              className="inp mono"
              value={ad}
              spellCheck={false}
              onChange={(olay) => setAd(olay.target.value)}
            />
          </div>
          <div className="field">
            <span className="flbl">{m.ajan}</span>
            <fieldset className="seg" aria-label={m.ajan}>
              <button type="button" className="on" aria-pressed>
                Claude Code
              </button>
              <button type="button" aria-pressed={false} disabled title={m.codexVerilemiyor}>
                Codex
              </button>
            </fieldset>
          </div>
        </div>
        <div className="field">
          <label className="flbl" htmlFor={`${kimlik}-komut`}>
            {m.komutYaDaAdres}
          </label>
          <input
            id={`${kimlik}-komut`}
            className="inp mono"
            value={komut}
            spellCheck={false}
            aria-describedby={`${kimlik}-komut-yardim`}
            aria-invalid={!uc || undefined}
            onChange={(olay) => setKomut(olay.target.value)}
          />
          <span className="help" id={`${kimlik}-komut-yardim`}>
            {uc ? m.komutYardimi : m.tirnakAcik}
          </span>
        </div>
        <div className="field">
          <span className="flbl">{adresMi ? m.basliklar : m.degiskenler}</span>
          {satirlar.map((satir, yer) => (
            <div className="mcp-degisken" key={satir.sira}>
              <input
                className="inp mono"
                value={satir.ad}
                spellCheck={false}
                aria-label={m.degiskenAdi(yer + 1)}
                onChange={(olay) => degistir(satir.sira, { ad: olay.target.value })}
              />
              <span className="inp">
                <input
                  type="password"
                  value={satir.deger}
                  autoComplete="new-password"
                  aria-label={m.degiskenDegeri(yer + 1)}
                  placeholder={
                    satir.kayitliAd !== null && satir.kayitliAd === satir.ad.trim()
                      ? m.kayitliDeger
                      : undefined
                  }
                  onChange={(olay) => degistir(satir.sira, { deger: olay.target.value })}
                />
                <Simge ad="lock" boyut={14} />
              </span>
              <button
                type="button"
                className="ibtn"
                aria-label={m.degiskeniCikar(yer + 1)}
                title={m.degiskeniCikar(yer + 1)}
                onClick={() =>
                  setSatirlar((onceki) => onceki.filter(({ sira }) => sira !== satir.sira))
                }
              >
                <Simge ad="x" boyut={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="lnk mcp-ekle"
            onClick={() => {
              setSatirlar((onceki) => [
                ...onceki,
                { sira: siradaki, ad: "", deger: "", kayitliAd: null },
              ]);
              setSiradaki(siradaki + 1);
            }}
          >
            {adresMi ? m.baslikEkle : m.degiskenEkle}
          </button>
          <span className="help">{m.degerYardimi}</span>
        </div>
        {ek}
        {onayDusecek && (
          <p className="mcp-risk" role="status">
            <Simge ad="alert" boyut={15} />
            <span>{m.onayDusecek}</span>
          </p>
        )}
      </form>
    </McpPencere>
  );
}
