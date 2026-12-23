import { useCallback, useEffect, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { neden } from "../ayarlar/neden";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { Istemci } from "../protokol/istemci";
import type { McpCliFile } from "../protokol/uretilen/McpCliFile";
import type { McpReply } from "../protokol/uretilen/McpReply";
import type { McpRequest } from "../protokol/uretilen/McpRequest";
import type { McpServer } from "../protokol/uretilen/McpServer";
import type { McpTrial } from "../protokol/uretilen/McpTrial";
import { retMetni } from "./cevaplar";
import { DenePenceresi } from "./DenePenceresi";
import { DuzenlePenceresi } from "./DuzenlePenceresi";
import { IceAktarPenceresi } from "./IceAktarPenceresi";
import { McpSayfasi } from "./McpSayfasi";
import { useMcpMetinleri } from "./metinler";
import { OnayPenceresi } from "./OnayPenceresi";

/** The one dialog that is open. It holds the server as the user sees it there. */
type AcikPencere =
  | { tur: "ekle" }
  | { tur: "duzenle"; sunucu: McpServer }
  | { tur: "onay"; sunucu: McpServer }
  | { tur: "dene"; sunucu: McpServer; sonuc: McpTrial | null }
  | { tur: "aktar"; dosyalar: McpCliFile[] | null };

interface CanliMcpProps {
  cekirdek: Pick<Istemci, "istek">;
  simdi?: () => Date;
}

/** The page over what the core holds: every change goes there and comes back as the new list. */
export function CanliMcp({ cekirdek, simdi = () => new Date() }: CanliMcpProps) {
  const m = useMcpMetinleri();
  const politika = usePolitikaMetinleri();
  const ayar = useAyarMetinleri();
  const [sunucular, setSunucular] = useState<McpServer[] | null>(null);
  const [pencere, setPencere] = useState<AcikPencere | null>(null);
  const [suruyor, setSuruyor] = useState(false);
  /** Why the last attempt did nothing; stands in the dialog while one is open. */
  const [sorun, setSorun] = useState<string | null>(null);
  const [okunamadi, setOkunamadi] = useState<string | null>(null);

  const sor = useCallback(
    async (request: McpRequest): Promise<McpReply> => {
      const cevap = await cekirdek.istek({ method: "mcp", params: { request } });
      if (cevap.type !== "mcp") {
        throw new Error(cevap.type);
      }
      if (cevap.reply.kind === "servers") {
        setSunucular(cevap.reply.servers);
      }
      return cevap.reply;
    },
    [cekirdek],
  );

  useEffect(() => {
    sor({ kind: "list" }).then(
      () => setOkunamadi(null),
      (hata: unknown) => setOkunamadi(neden(hata)),
    );
  }, [sor]);

  /** Sends one request; `null` when it changed nothing, with the reason on the screen. */
  const dene = async (request: McpRequest): Promise<McpReply | null> => {
    setSuruyor(true);
    setSorun(null);
    try {
      const cevap = await sor(request);
      if (cevap.kind !== "refused") {
        return cevap;
      }
      setSorun(retMetni(m, politika, cevap.refusal));
      // What was refused may be out of date on the screen too.
      await sor({ kind: "list" });
    } catch (hata) {
      setSorun(neden(hata));
    } finally {
      setSuruyor(false);
    }
    return null;
  };

  const ac = (yeni: AcikPencere) => {
    setSorun(null);
    setPencere(yeni);
  };
  const kapat = () => {
    setSorun(null);
    setPencere(null);
  };
  const yapVeKapat = async (request: McpRequest) => {
    if (await dene(request)) {
      setPencere(null);
    }
  };

  const iceAktar = async () => {
    ac({ tur: "aktar", dosyalar: null });
    const cevap = await dene({ kind: "read_cli_files" });
    const dosyalar = cevap?.kind === "cli_files" ? cevap.files : [];
    setPencere((acik) => (acik?.tur === "aktar" ? { tur: "aktar", dosyalar } : acik));
  };

  const calistir = async (sunucu: McpServer) => {
    const { id, fingerprint } = sunucu;
    const cevap = await dene({ kind: "try", id, fingerprint });
    if (cevap?.kind === "tried") {
      setPencere({ tur: "dene", sunucu, sonuc: cevap.trial });
      // The list tells when it was last tried.
      await sor({ kind: "list" }).catch((hata: unknown) => setSorun(neden(hata)));
    }
  };

  const anahtar = (sunucu: McpServer, acik: boolean) => {
    const { id, fingerprint } = sunucu;
    if (!acik) {
      void dene({ kind: "switch_off", id });
    } else if (sunucu.approval === "approved") {
      void dene({ kind: "switch_on", id, fingerprint });
    } else {
      ac({ tur: "onay", sunucu });
    }
  };

  const okumaHatasi = okunamadi && <KayitHatasi baslik={ayar.okunamadi} neden={okunamadi} />;
  if (!sunucular) {
    return okumaHatasi;
  }
  const pencereDurumu = { sorun, suruyor, onKapat: kapat };
  return (
    <>
      <McpSayfasi
        sunucular={sunucular}
        simdi={simdi()}
        bekliyor={suruyor}
        hata={
          okumaHatasi ||
          (!pencere && sorun && <KayitHatasi baslik={ayar.kaydedilemedi} neden={sorun} />)
        }
        onEkle={() => ac({ tur: "ekle" })}
        onIceAktar={() => void iceAktar()}
        onDuzenle={(sunucu) => ac({ tur: "duzenle", sunucu })}
        onDene={(sunucu) => ac({ tur: "dene", sunucu, sonuc: null })}
        onIncele={(sunucu) => ac({ tur: "onay", sunucu })}
        onAnahtar={anahtar}
      />
      {pencere?.tur === "ekle" && (
        <DuzenlePenceresi
          {...pencereDurumu}
          onKaydet={(draft) => void yapVeKapat({ kind: "save", id: null, draft })}
        />
      )}
      {pencere?.tur === "duzenle" && (
        <DuzenlePenceresi
          {...pencereDurumu}
          sunucu={pencere.sunucu}
          onKaydet={(draft) => void yapVeKapat({ kind: "save", id: pencere.sunucu.id, draft })}
          onKaldir={() => void yapVeKapat({ kind: "remove", id: pencere.sunucu.id })}
        />
      )}
      {pencere?.tur === "onay" && (
        <OnayPenceresi
          {...pencereDurumu}
          sunucu={pencere.sunucu}
          onOnayla={() => {
            const { id, fingerprint } = pencere.sunucu;
            void yapVeKapat({ kind: "switch_on", id, fingerprint });
          }}
        />
      )}
      {pencere?.tur === "dene" && (
        <DenePenceresi
          {...pencereDurumu}
          sunucu={pencere.sunucu}
          sonuc={pencere.sonuc}
          onCalistir={() => void calistir(pencere.sunucu)}
        />
      )}
      {pencere?.tur === "aktar" && (
        <IceAktarPenceresi
          {...pencereDurumu}
          dosyalar={pencere.dosyalar}
          onAktar={(picks) => void yapVeKapat({ kind: "import", picks })}
        />
      )}
    </>
  );
}
