import { useEffect, useState } from "react";
import { Simge } from "../ortak/Simge";
import type { PhoneNote } from "../protokol/uretilen/PhoneNote";
import { NotMetni } from "../vault/NotYazisi";
import { govde } from "../vault/notMetni";
import { AltSayfa } from "./AltSayfa";
import { type MobilKabuk, sorunMu } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import { useVaultKopyasi } from "./useVaultKopyasi";

/** A link to another note stays text here. */
const BAG_YOK: never[] = [];
const hicbirSey = () => {};
/** More rows than that are found by searching. */
const EN_COK_SATIR = 200;

interface VaultSayfasiProps {
  kabuk: MobilKabuk;
  okuyabilir: boolean;
  onKapat: () => void;
}

const notAdi = (yol: string) => yol.slice(yol.lastIndexOf("/") + 1).replace(/\.md$/i, "");
const klasoru = (yol: string) => yol.slice(0, Math.max(0, yol.lastIndexOf("/")));

/** The notes of the computer's vault, to be read here or copied onto the phone. */
export function VaultSayfasi({ kabuk, okuyabilir, onKapat }: VaultSayfasiProps) {
  const { vault: m, okunuyor } = useMobilMetinleri();
  const [notlar, setNotlar] = useState<PhoneNote[] | null>(null);
  const [yok, setYok] = useState(false);
  const [aranan, setAranan] = useState("");
  const [acik, setAcik] = useState<string | null>(null);
  const kopya = useVaultKopyasi(kabuk);

  useEffect(() => {
    if (!okuyabilir) {
      return;
    }
    kabuk.cagir({ do: "vault_notes" }).then(
      (cevap) => {
        if (cevap.kind === "vault_notes") {
          setNotlar([...cevap.notes].sort((a, b) => b.modified_at_ms - a.modified_at_ms));
          setYok(cevap.notes.length === 0);
        }
      },
      () => setYok(true),
    );
  }, [kabuk, okuyabilir]);

  if (!okuyabilir || yok) {
    return (
      <AltSayfa baslik={m.baslik} onKapat={onKapat}>
        <p className="mbl-bos">{okuyabilir ? m.yok : m.yetkiYok}</p>
      </AltSayfa>
    );
  }
  const kucuk = aranan.trim().toLocaleLowerCase();
  const bulunan = (notlar ?? []).filter(({ path }) => path.toLocaleLowerCase().includes(kucuk));
  return (
    <AltSayfa baslik={m.baslik} onKapat={onKapat}>
      {notlar === null ? (
        <p className="mbl-bos" role="status">
          {okunuyor}
        </p>
      ) : (
        <>
          {kopya.yapilir && (
            <div className="mbl-kart">
              <button
                type="button"
                className="mbl-dugme"
                disabled={kopya.suruyor}
                onClick={() => kopya.basla(notlar)}
              >
                {kopya.suruyor ? m.kopyalaniyor(kopya.biten, notlar.length) : m.kopyala}
              </button>
              <p role="status">
                {kopya.sonuc === null
                  ? m.kopyalaNe
                  : kopya.sonuc.kalan > 0
                    ? m.kopyalanamadi(kopya.sonuc.kalan)
                    : m.kopyalandi(kopya.sonuc.yazilan)}
              </p>
            </div>
          )}
          <label className="mbl-ara">
            <Simge ad="search" boyut={18} />
            <input
              type="search"
              aria-label={m.ara}
              placeholder={m.ara}
              value={aranan}
              onChange={(olay) => setAranan(olay.target.value)}
            />
          </label>
          {bulunan.slice(0, EN_COK_SATIR).map(({ path }) => (
            <button
              key={path}
              type="button"
              className="mbl-secenek mbl-not-satiri"
              onClick={() => setAcik(path)}
            >
              <Simge ad="note" boyut={18} />
              <span className="mbl-kisalt">
                {notAdi(path)}
                <small>{klasoru(path)}</small>
              </span>
            </button>
          ))}
        </>
      )}
      {acik !== null && <Not kabuk={kabuk} yol={acik} onKapat={() => setAcik(null)} />}
    </AltSayfa>
  );
}

/** One note, as it stands on the computer now. */
function Not({ kabuk, yol, onKapat }: { kabuk: MobilKabuk; yol: string; onKapat: () => void }) {
  const { vault: m, okunuyor } = useMobilMetinleri();
  const [metin, setMetin] = useState<string | null>(null);
  const [sorun, setSorun] = useState(false);
  useEffect(() => {
    kabuk.cagir({ do: "vault_note", path: yol }).then(
      (cevap) => cevap.kind === "vault_note" && setMetin(cevap.text),
      (hata: unknown) => {
        if (!sorunMu(hata)) {
          console.warn("phoenix: the note was not read", hata);
        }
        setSorun(true);
      },
    );
  }, [kabuk, yol]);
  return (
    <AltSayfa baslik={notAdi(yol)} onKapat={onKapat}>
      {metin === null ? (
        <p className="mbl-bos" role="status">
          {sorun ? m.notYok : okunuyor}
        </p>
      ) : (
        <div className="mbl-notmetni">
          <NotMetni metin={govde(metin)} baglar={BAG_YOK} onSec={hicbirSey} />
        </div>
      )}
    </AltSayfa>
  );
}
