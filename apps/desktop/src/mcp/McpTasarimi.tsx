import { Anahtar, Satir } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import { DenePenceresi } from "./DenePenceresi";
import { DuzenlePenceresi } from "./DuzenlePenceresi";
import { HesapPenceresi } from "./HesapPenceresi";
import { IceAktarPenceresi } from "./IceAktarPenceresi";
import { McpPencere } from "./McpPencere";
import { McpSayfasi } from "./McpSayfasi";
import * as ornek from "./ornekMcp";

const ETKISIZ = () => {};

/** The design's frames: the page, and each of its dialogs over it. */
export const MCP_EKRANLARI = [
  "mcp",
  "mcp-ekle",
  "mcp-fark",
  "mcp-ice-aktar",
  "mcp-dene",
  "mcp-hesap",
] as const;
export type McpEkrani = (typeof MCP_EKRANLARI)[number];

export function McpTasarimi({ ekran }: { ekran: McpEkrani }) {
  return (
    <>
      <McpSayfasi
        sunucular={ornek.SUNUCULAR}
        simdi={ornek.SIMDI}
        tasarim={{
          politika: ornek.POLITIKA,
          dosyaSutunu: ornek.DOSYA_SUTUNU,
          dosyalar: ornek.DOSYALAR,
          satirlar: <NereyeYazilir />,
        }}
      />
      {ekran === "mcp-ekle" && (
        <DuzenlePenceresi
          ilk={ornek.TASLAK}
          ek={<DosyaSecimi />}
          kaydetAdi={ornek.FARKI_GOR}
          onKaydet={ETKISIZ}
          onKapat={ETKISIZ}
        />
      )}
      {ekran === "mcp-fark" && <FarkPenceresi />}
      {ekran === "mcp-ice-aktar" && (
        <IceAktarPenceresi
          dosyalar={ornek.CLI_DOSYALARI}
          ilkSecim={ornek.SECILI_ADAYLAR}
          onAktar={ETKISIZ}
          onKapat={ETKISIZ}
        />
      )}
      {ekran === "mcp-hesap" && (
        <HesapPenceresi beklenen={null} onBagla={ETKISIZ} onYenidenAc={ETKISIZ} onKapat={ETKISIZ} />
      )}
      {ekran === "mcp-dene" && (
        <DenePenceresi sunucu={ornek.ODYSSEY_DB} onCalistir={ETKISIZ} onKapat={ETKISIZ} />
      )}
    </>
  );
}

function NereyeYazilir() {
  const { varsayilan, varsayilanAciklama, genel, genelAciklama, genelUyarisi } =
    ornek.NEREYE_YAZILIR;
  return (
    <>
      <Satir ad={varsayilan} aciklama={varsayilanAciklama}>
        <span className="mono">{ornek.OTURUM_YOLU}</span>
      </Satir>
      <Satir ad={genel} aciklama={genelAciklama}>
        <Anahtar acik={false} etiket={genel} />
      </Satir>
      <div className="mcp-uyari-satiri">
        <Simge ad="alert" boyut={15} />
        <span>{genelUyarisi}</span>
      </div>
    </>
  );
}

function DosyaSecimi() {
  return (
    <div className="field">
      <span className="flbl">{ornek.YAZILACAK_DOSYA}</span>
      <div className="mcp-secenekler">
        {ornek.DOSYA_SECENEKLERI.map(({ ad, yol, ek, secili }) => (
          <div key={yol} className={secili ? "mcp-secenek on" : "mcp-secenek"}>
            <i />
            <span className="pcol">
              <b>{ad}</b>
              <span className="mono">{yol}</span>
            </span>
            <span className="sp" />
            {ek && <span className="faint">{ek}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** What would be written into a file; only drawn, as this version writes into none. */
function FarkPenceresi() {
  const { FARK } = ornek;
  return (
    <McpPencere
      simge="edit"
      baslik={FARK.baslik}
      genis
      onKapat={ETKISIZ}
      dugmeler={
        <button type="button" className="btn2 pri">
          {FARK.yaz}
        </button>
      }
    >
      <div className="diff">
        <div className="dhead">
          <Simge ad="file" boyut={14} />
          <span className="mono">{FARK.dosya}</span>
          <span className="pill">{FARK.duzey}</span>
          <span className="sp" />
          <span className="okc">{FARK.eklenen}</span>
          <span className="errc">{FARK.silinen}</span>
        </div>
        <div className="dbody mono">
          {FARK.satirlar.map(({ no, isaret, metin }) => (
            <div key={no} className={isaret === "+" ? "dl add" : "dl"}>
              <span className="ln">{no}</span>
              <span className="sg">{isaret}</span>
              <span>{metin}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mcp-koruma">
        <span className="flbl">{FARK.onceBaslik}</span>
        {FARK.once.map((kural) => (
          <span key={kural} className="mcp-koruma-satir">
            <Simge ad="check" boyut={14} kalinlik={2} />
            <span>{kural}</span>
          </span>
        ))}
      </div>
    </McpPencere>
  );
}
