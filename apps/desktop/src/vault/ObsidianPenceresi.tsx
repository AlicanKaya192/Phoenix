import { useCallback, useContext, useEffect, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { McpPencere } from "../mcp/McpPencere";
import { klasorAdi, klasorAnahtari } from "../ortak/projeKlasoru";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { VaultCarry } from "../protokol/uretilen/VaultCarry";
import type { VaultSkipped } from "../protokol/uretilen/VaultSkipped";
import type { VaultWay } from "../protokol/uretilen/VaultWay";
import { boyutMetni } from "../yerel/modeller";
import { useVaultMetinleri } from "./metinler";
import "./obsidian.css";

/** Smaller copies need no word about the room they take. */
const SOYLENECEK_BOYUT = 1e6;

interface ObsidianPenceresiProps {
  cekirdek: Pick<Istemci, "istek">;
  yon: VaultWay;
  /** Where the vault is; it is not offered as the other end. */
  vaultKlasoru: string;
  /** Asks the user for a folder; `null` when they cancel. */
  klasorSec?: () => Promise<string | null>;
  onKapat: () => void;
}

type Is = "yok" | "bakiliyor" | "aktariliyor" | "bitti";

/** Copies the vault from or to a folder of the user's: first what it would do, then the copy itself. */
export function ObsidianPenceresi({
  cekirdek,
  yon,
  vaultKlasoru,
  klasorSec,
  onKapat,
}: ObsidianPenceresiProps) {
  const m = useVaultMetinleri().obsidian;
  const [bilinenler, setBilinenler] = useState<readonly string[]>([]);
  const [klasor, setKlasor] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<VaultCarry | null>(null);
  const [is, setIs] = useState<Is>("yok");
  const [sorun, setSorun] = useState<string | null>(null);
  const suruyor = is === "bakiliyor" || is === "aktariliyor";

  useEffect(() => {
    cekirdek.istek({ method: "list_obsidian_vaults" }).then(
      (cevap) => {
        if (cevap.type === "obsidian_vaults") {
          setBilinenler(
            cevap.folders.filter((yol) => klasorAnahtari(yol) !== klasorAnahtari(vaultKlasoru)),
          );
        }
      },
      // Without the list the user still picks the folder.
      (hata: unknown) => console.error("phoenix: Obsidian's vaults could not be listed", hata),
    );
  }, [cekirdek, vaultKlasoru]);

  const iste = useCallback(
    async (method: "look_over_vault_carry" | "carry_vault", folder: string) => {
      setSorun(null);
      try {
        const cevap = await cekirdek.istek({ method, params: { way: yon, folder } });
        return cevap.type === "vault_carry" ? cevap.carry : null;
      } catch (hata) {
        const olmaz = hata instanceof IstekHatasi && hata.kod === "invalid_request";
        setSorun(olmaz ? m.olmaz : hata instanceof Error ? hata.message : String(hata));
        return null;
      }
    },
    [cekirdek, yon, m.olmaz],
  );

  const sec = async (yol: string) => {
    setKlasor(yol);
    setSonuc(null);
    setIs("bakiliyor");
    setSonuc(await iste("look_over_vault_carry", yol));
    setIs("yok");
  };

  const aktar = async (yol: string) => {
    setIs("aktariliyor");
    const yapilan = await iste("carry_vault", yol);
    if (yapilan) {
      setSonuc(yapilan);
    }
    setIs(yapilan ? "bitti" : "yok");
  };

  const baskaSec = async () => {
    const yol = await klasorSec?.();
    if (yol) {
      await sec(yol);
    }
  };

  const secenekler =
    klasor === null || bilinenler.includes(klasor) ? bilinenler : [...bilinenler, klasor];
  const yeniVar = sonuc !== null && sonuc.notes + sonuc.attachments + sonuc.folders > 0;
  return (
    <McpPencere
      simge="note"
      baslik={yon === "in" ? m.icAd : m.disAd}
      genis
      suruyor={is === "aktariliyor"}
      sorun={sorun}
      onKapat={onKapat}
      kapatmaAdi={is === "bitti" ? m.kapat : undefined}
      dugmeler={
        is !== "bitti" && (
          <button
            type="button"
            className="btn2 pri"
            disabled={suruyor || klasor === null || !yeniVar}
            onClick={() => klasor !== null && void aktar(klasor)}
          >
            {is === "aktariliyor" ? m.aktariliyor : m.aktar}
          </button>
        )
      }
    >
      {is === "bitti" ? (
        <p className="ob-durum" role="status">
          {m.bitti}
        </p>
      ) : (
        <fieldset className="field ob-klasorler" disabled={suruyor}>
          <legend className="flbl">{yon === "in" ? m.hangiIc : m.hangiDis}</legend>
          {secenekler.length > 0 && (
            <div className="mcp-secenekler">
              {secenekler.map((yol) => (
                <label key={yol} className={yol === klasor ? "mcp-secenek on" : "mcp-secenek"}>
                  <input
                    type="radio"
                    name="obsidian-klasoru"
                    checked={yol === klasor}
                    onChange={() => void sec(yol)}
                  />
                  <i />
                  <span className="pcol">
                    <b>{klasorAdi(yol)}</b>
                    <span className="mono ob-yol" title={yol}>
                      {yol}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <button type="button" className="btn2 ob-baska" onClick={() => void baskaSec()}>
            {secenekler.length > 0 ? m.baskaKlasor : m.klasorSec}
          </button>
        </fieldset>
      )}
      {is === "bakiliyor" && (
        <p className="ob-durum" role="status">
          {m.bakiliyor}
        </p>
      )}
      {sonuc && <Sonuc sonuc={sonuc} bitti={is === "bitti"} yeniVar={yeniVar} />}
      {is !== "bitti" && <p className="help">{yon === "in" ? m.ayniKlasor : m.ajanOkur}</p>}
    </McpPencere>
  );
}

interface SonucProps {
  sonuc: VaultCarry;
  bitti: boolean;
  yeniVar: boolean;
}

function Sonuc({ sonuc, bitti, yeniVar }: SonucProps) {
  const { sayi, obsidian: m } = useVaultMetinleri();
  const dil = useContext(DilBaglami);
  const boyut = sonuc.bytes >= SOYLENECEK_BOYUT ? boyutMetni(sonuc.bytes, dil) : null;
  return (
    <>
      {!yeniVar && !bitti && (
        <p className="ob-durum" role="status">
          {m.yeniYok}
        </p>
      )}
      <dl className="ob-sonuc">
        <Sayi ad={m.notlar} deger={sonuc.notes} sayi={sayi} />
        <Sayi ad={m.ekler} deger={sonuc.attachments} sayi={sayi} />
        <Sayi ad={m.klasorler} deger={sonuc.folders} sayi={sayi} />
        {boyut && (
          <div>
            <dt>{m.boyut}</dt>
            <dd>{boyut}</dd>
          </div>
        )}
        <Sayi ad={m.ayni} deger={sonuc.same} sayi={sayi} />
        <Sayi ad={m.yanina} deger={sonuc.beside} sayi={sayi} aciklama={m.yaninaAciklama} />
        <Kalanlar ad={m.sirli} kalan={sonuc.with_secret} aciklama={m.sirliAciklama} />
        <Kalanlar ad={m.kalan} kalan={sonuc.left_out} aciklama={m.kalanAciklama} />
      </dl>
    </>
  );
}

interface SayiProps {
  ad: string;
  deger: number;
  sayi: (deger: number) => string;
  aciklama?: string;
  adlar?: readonly string[];
}

function Sayi({ ad, deger, sayi, aciklama, adlar = [] }: SayiProps) {
  if (deger === 0) {
    return null;
  }
  return (
    <div>
      <dt>
        {ad}
        {aciklama && <span className="help">{aciklama}</span>}
        {adlar.map((yol) => (
          <span key={yol} className="mono ob-yol" title={yol}>
            {yol}
          </span>
        ))}
        {adlar.length > 0 && adlar.length < deger && <span className="help">…</span>}
      </dt>
      <dd>{sayi(deger)}</dd>
    </div>
  );
}

function Kalanlar({ ad, kalan, aciklama }: { ad: string; kalan: VaultSkipped; aciklama: string }) {
  const { sayi } = useVaultMetinleri();
  return <Sayi ad={ad} deger={kalan.count} sayi={sayi} aciklama={aciklama} adlar={kalan.names} />;
}
