import { IkincilDugme } from "../ortak/Dugme";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useVaultMetinleri } from "./metinler";
import { NotEkrani } from "./NotEkrani";
import * as ornek from "./ornekVault";
import { VaultHaritasi } from "./VaultHaritasi";
import { VaultDurumu, VaultKabugu, VaultKenari, VaultSekmeleri } from "./VaultKabugu";

export type VaultEkrani = "notlar" | "harita" | "harita-secili" | "harita-bos" | "kapali";

const ETKISIZ = () => {};
const simdi = () => ornek.SIMDI;
/** As many notes as the design's map shows. */
const HARITA_NOTLARI = ornek.ornekHarita(600);

/** The design's own words, for what this version cannot do yet. */
const AKTARIM = {
  sonEsitleme: "son eşitleme 2 dk önce",
  ayniKod: "iki cihazda aynı olmalı",
  kod: "482 · 913",
  yalnizBuNot: "Yalnızca bu not",
  tumVault: "Tüm vault",
  aciklama: "Aktarım cihazdan cihaza şifreli gider; sunucuda kopya kalmaz.",
};
const AYGITLAR: { ad: string; yol: string; simge: SimgeAdi; baglanti: SimgeAdi }[] = [
  { ad: "Android telefon", yol: "Yerel ağ · 2 m", simge: "phone", baglanti: "wifi" },
  { ad: "Dizüstü", yol: "Bluetooth · yakında", simge: "monitor", baglanti: "bt" },
  {
    ad: "Başka bir bilgisayar",
    yol: "İnternet · şifreli, kodla",
    simge: "globe",
    baglanti: "globe",
  },
];

function OrnekKenar({ secili = null, bos = false }: { secili?: string | null; bos?: boolean }) {
  return (
    <VaultKenari
      notlar={bos ? [] : ornek.YOLLAR}
      klasorler={bos ? [] : ornek.KLASORLER}
      disarida={0}
      secili={secili}
      arama={{ sorgu: "", sonuclar: null }}
      onArama={ETKISIZ}
      yeniNot={null}
      onYeniNotFormu={ETKISIZ}
      onOlustur={ETKISIZ}
      onSec={ETKISIZ}
      esitleme={!bos && <span className="faint">{AKTARIM.sonEsitleme}</span>}
    />
  );
}

/** The vault as the design draws it, the transfer between devices included. */
export function VaultTasarimi({ ekran }: { ekran: VaultEkrani }) {
  const m = useVaultMetinleri();
  if (ekran === "kapali") {
    return (
      <VaultKabugu sekme="notlar" onSohbeteDon={ETKISIZ}>
        <VaultDurumu baslik={m.kapaliBaslik} aciklama={m.kapaliAciklama}>
          <IkincilDugme>{m.ayarlariAc}</IkincilDugme>
        </VaultDurumu>
      </VaultKabugu>
    );
  }
  if (ekran === "notlar") {
    return (
      <VaultKabugu sekme="notlar" kenar={<OrnekKenar secili={ornek.ACIK_NOT} />}>
        <NotEkrani
          bas={<VaultSekmeleri secili="notlar" />}
          not={ornek.NOT}
          duzenleme={null}
          yapi="user"
          onSec={ETKISIZ}
          tasarim={{ dugmeler: <AktarimDugmeleri />, kart: <AktarimKarti /> }}
        />
      </VaultKabugu>
    );
  }
  const bos = ekran === "harita-bos";
  return (
    <VaultKabugu sekme="harita" kenar={<OrnekKenar bos={bos} />}>
      <VaultHaritasi
        notlar={bos ? [] : HARITA_NOTLARI}
        simdi={simdi}
        onNotAc={ETKISIZ}
        onYeniNot={ETKISIZ}
        bas={<VaultSekmeleri secili="harita" />}
        ilkSecim={ekran === "harita-secili" ? "Kararlar/olay günlüğü.md" : undefined}
      />
    </VaultKabugu>
  );
}

function AktarimDugmeleri() {
  const m = useVaultMetinleri();
  return (
    <>
      <IkincilDugme simge="bot">{m.ajanlaDuzenle}</IkincilDugme>
      <IkincilDugme simge="aktar" cesit="birincil">
        {m.aktar}
      </IkincilDugme>
    </>
  );
}

function AktarimKarti() {
  const m = useVaultMetinleri();
  return (
    <section className="vlt-kart" aria-label={m.aktar}>
      <h2>{m.aktar}</h2>
      {AYGITLAR.map(({ ad, yol, simge, baglanti }, sira) => (
        <div key={ad} className={sira === 0 ? "vlt-aygit on" : "vlt-aygit"}>
          <span className="dev">
            <Simge ad={simge} boyut={18} />
          </span>
          <span className="pcol">
            <b>{ad}</b>
            <span>{yol}</span>
          </span>
          <span className="sp" />
          <Simge ad={baglanti} />
        </div>
      ))}
      <div className="vlt-kod">
        <span className="mono">{AKTARIM.kod}</span>
        <span className="faint">{AKTARIM.ayniKod}</span>
      </div>
      <div className="vlt-iki">
        <IkincilDugme>{AKTARIM.yalnizBuNot}</IkincilDugme>
        <IkincilDugme cesit="birincil">{AKTARIM.tumVault}</IkincilDugme>
      </div>
      <p className="help">{AKTARIM.aciklama}</p>
    </section>
  );
}
