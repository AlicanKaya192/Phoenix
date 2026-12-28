import { useState } from "react";
import { Anahtar } from "../ayarlar/parcalar";
import { KuralListesi } from "../kurallar/KuralListesi";
import { useKuralMetinleri } from "../kurallar/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import type { AgentStanding } from "../protokol/uretilen/AgentStanding";
import type { Guideline } from "../protokol/uretilen/Guideline";
import { SorulanModelSecimi } from "../sorulanModel/SorulanModelSecimi";
import { AcmaPenceresi, AjanSilmePenceresi } from "./EkipPencereleri";
import { ajaninKurallari, type Ekip, type EkipEylemleri, EN_UZUN_AD, yeniKimlik } from "./ekip";
import { KarakterSecici } from "./KarakterSecici";
import { useEkipMetinleri } from "./metinler";
import { TanimAvatari } from "./TanimAvatari";
import { YaziAlani } from "./YaziAlani";
import { acilacaklar, YETKILER, type Yetki } from "./yetkiler";

const PROGRAMLAR: readonly AjanTuru[] = ["claude", "codex", "gemini", "local"];
const EN_UZUN_TANITIM = 300;

interface AjanDuzenleyiciProps {
  cekirdek: Pick<Istemci, "istek">;
  tanim: AgentDefinition;
  durum: AgentStanding;
  ekip: Ekip;
  eylemler: EkipEylemleri;
  onCogalt: () => void;
}

/** One agent: who it is, its rules, which advise, and its permissions, which hold. */
export function AjanDuzenleyici({
  cekirdek,
  tanim,
  durum,
  ekip,
  eylemler,
  onCogalt,
}: AjanDuzenleyiciProps) {
  const m = useEkipMetinleri();
  const k = useKuralMetinleri();
  const [yazilan, setYazilan] = useState<Guideline | null>(null);
  const [siliniyor, setSiliniyor] = useState(false);
  /** A change of role that lets the agent do more, until the user agrees. */
  const [soru, setSoru] = useState<{ rol: AgentRole | null; yetkiler: Yetki[] } | null>(null);
  const { id } = tanim;
  const kurallar = ajaninKurallari(ekip, id);
  const rolKayip = tanim.role_id !== null && !ekip.roller.some((rol) => rol.id === tanim.role_id);

  const degistir = (yeni: Partial<AgentDefinition>) =>
    eylemler.tanimDegistir(id, (eski) => ({ ...eski, ...yeni }));
  const rolVer = (rol: AgentRole | null) => {
    if ((rol?.id ?? null) === tanim.role_id) {
      return;
    }
    const yetkiler = acilacaklar(tanim, durum, rol);
    if (yetkiler.length > 0) {
      setSoru({ rol, yetkiler });
    } else {
      degistir({ role_id: rol?.id ?? null });
    }
  };

  return (
    <section className="ekp-sag" aria-label={tanim.name}>
      <div className="ekp-bas">
        <TanimAvatari tanim={tanim} boyut={48} halka="var(--surface)" />
        <YaziAlani
          etiket={m.ajanAdi}
          deger={tanim.name}
          uzunluk={EN_UZUN_AD}
          buyuk
          onKaydet={(name) => degistir({ name })}
        />
        <span className="sp" />
        <IkincilDugme simge="copy" simgeBoyutu={14} onClick={onCogalt}>
          {m.cogalt}
        </IkincilDugme>
        <IkincilDugme simge="cop" simgeBoyutu={14} onClick={() => setSiliniyor(true)}>
          {m.sil}
        </IkincilDugme>
      </div>
      <div className="field">
        <span className="flbl">{m.karakter}</span>
        <KarakterSecici tanim={tanim} onSec={(character) => degistir({ character })} />
      </div>
      <YaziAlani
        etiket={m.tanitim}
        aciklama={m.tanitimAciklama}
        deger={tanim.role}
        uzunluk={EN_UZUN_TANITIM}
        bosOlabilir
        onKaydet={(role) => degistir({ role })}
      />
      <div className="field">
        <span className="flbl">{m.model}</span>
        <div className="ekp-model">
          <SorulanModelSecimi
            cekirdek={cekirdek}
            etiket={m.model}
            secili={tanim.runs_on ?? null}
            onSec={(runs_on) => degistir({ runs_on })}
          />
          {tanim.runs_on && (
            <IkincilDugme onClick={() => degistir({ runs_on: undefined })}>
              {m.modelsiz}
            </IkincilDugme>
          )}
        </div>
        <span className="help">{tanim.runs_on ? m.modelAciklama : m.modelYok}</span>
      </div>
      <div className="field">
        <span className="flbl">{m.rol}</span>
        <fieldset className="krl-kime" aria-label={m.rol}>
          {[null, ...ekip.roller].map((rol) => (
            <button
              key={rol?.id ?? ""}
              type="button"
              className="mchip"
              aria-pressed={(rol?.id ?? null) === tanim.role_id}
              onClick={() => rolVer(rol)}
            >
              {rol?.name ?? m.rolsuz}
            </button>
          ))}
        </fieldset>
        {rolKayip && <Uyari>{m.rolKayip}</Uyari>}
      </div>
      <div className="field">
        <div className="ekp-fb">
          <span className="flbl">{m.kurallar}</span>
          <span className="sp" />
          <button
            type="button"
            className="lnk"
            onClick={() =>
              setYazilan({
                id: yeniKimlik(),
                text: "",
                label: "",
                scope: { kind: "agent", definition_id: id },
                on: true,
              })
            }
          >
            <Simge ad="plus" boyut={13} kalinlik={2} />
            {k.kuralEkle}
          </button>
        </div>
        <KuralListesi
          etiket={m.kurallar}
          kurallar={kurallar}
          bos={m.kuralYok}
          yazilan={yazilan}
          onYaz={setYazilan}
          onKaydet={eylemler.kuralKaydet}
          onSil={eylemler.kuralSil}
        />
      </div>
      <div className="field">
        <span className="flbl">{m.yetkiler}</span>
        <ul className="ekp-yetkiler">
          {YETKILER.map((yetki) => (
            <li key={yetki}>
              <Anahtar
                acik={tanim.permissions[yetki]}
                etiket={m.yetki[yetki]}
                onDegistir={(acik) =>
                  eylemler.tanimDegistir(id, (eski) => ({
                    ...eski,
                    permissions: { ...eski.permissions, [yetki]: acik },
                  }))
                }
              />
              <span>{m.yetki[yetki]}</span>
              {tanim.permissions[yetki] && !durum.permissions[yetki] && (
                <span className="pill ekp-dar">{m.rolDaraltti}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="field">
        <span className="flbl">{m.programlar}</span>
        <ul className="ekp-programlar">
          {PROGRAMLAR.map((tur) => {
            const baslar = durum.agents.includes(tur);
            return (
              <li key={tur}>
                <AjanLogosu tur={tur} boyut={22} halka="var(--surface)" />
                <span>{AJAN_ADLARI[tur].ad}</span>
                <span className={baslar ? "st st-ok" : "st ekp-olmaz"}>
                  <i />
                  {baslar ? m.baslar : m.baslatilmaz}
                </span>
              </li>
            );
          })}
        </ul>
        {!durum.agents.includes("codex") && <Uyari>{m.codexNeden}</Uyari>}
      </div>
      {siliniyor && (
        <AjanSilmePenceresi
          ad={tanim.name}
          kuralSayisi={kurallar.length}
          onKapat={() => setSiliniyor(false)}
          onSil={() => {
            setSiliniyor(false);
            eylemler.tanimSil(id);
          }}
        />
      )}
      {soru && (
        <AcmaPenceresi
          baslik={soru.rol ? m.rolDegisir(soru.rol.name) : m.rolAlinir}
          acilislar={[{ ajan: tanim.name, yetkiler: soru.yetkiler }]}
          onayla={m.degistir}
          onKapat={() => setSoru(null)}
          onOnay={() => {
            setSoru(null);
            degistir({ role_id: soru.rol?.id ?? null });
          }}
        />
      )}
    </section>
  );
}

function Uyari({ children }: { children: string }) {
  return (
    <p className="ekp-uyari">
      <Simge ad="alert" boyut={15} />
      <span>{children}</span>
    </p>
  );
}
