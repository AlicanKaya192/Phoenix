import { useEffect, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { UntrustedFolder } from "../protokol/uretilen/UntrustedFolder";
import { GuvenPenceresi } from "./GuvenPenceresi";

interface Soru {
  klasor: UntrustedFolder;
  cevapla: (guvenildi: boolean) => void;
}

interface KlasorGuveniProps {
  cekirdek: Pick<Istemci, "istek" | "guveniSor">;
}

/** Asks the user about each folder a request waits for, one after the other. */
export function KlasorGuveni({ cekirdek }: KlasorGuveniProps) {
  const [sorular, setSorular] = useState<readonly Soru[]>([]);
  useEffect(
    () =>
      cekirdek.guveniSor(
        (klasor) =>
          new Promise((cevapla) => setSorular((onceki) => [...onceki, { klasor, cevapla }])),
      ),
    [cekirdek],
  );
  const [ilk] = sorular;
  if (!ilk) {
    return null;
  }
  const { folder } = ilk.klasor;
  /** One answer is enough for every request that waits for the same folder. */
  const cevapla = (guvenildi: boolean) => {
    for (const soru of sorular) {
      if (soru.klasor.folder === folder) {
        soru.cevapla(guvenildi);
      }
    }
    setSorular((onceki) => onceki.filter((soru) => soru.klasor.folder !== folder));
  };
  return <GuvenPenceresi key={folder} cekirdek={cekirdek} klasor={ilk.klasor} onCevap={cevapla} />;
}
