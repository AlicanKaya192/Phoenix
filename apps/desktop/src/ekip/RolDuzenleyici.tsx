import { useState } from "react";
import { Anahtar, Secim } from "../ayarlar/parcalar";
import { Avatar } from "../ortak/Avatar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import { AcmaPenceresi } from "./EkipPencereleri";
import { basHarf, type Ekip, type EkipEylemleri, EN_UZUN_AD } from "./ekip";
import { useEkipMetinleri } from "./metinler";
import { sormaZinciri, sorulabilenler } from "./sormaZinciri";
import { YaziAlani } from "./YaziAlani";
import { type Acilis, acilacaklar, YETKILER } from "./yetkiler";

const EN_UZUN_TALIMAT = 500;

interface RolDuzenleyiciProps {
  rol: AgentRole;
  ekip: Ekip;
  eylemler: EkipEylemleri;
  onCogalt: () => void;
}

/** What the user agrees to when agents lose this role, or get it in place of another. */
interface Soru {
  baslik: string;
  acilislar: Acilis[];
  onayla: string;
  yap: () => void;
}

interface KimeSorarProps {
  rol: AgentRole;
  roller: readonly AgentRole[];
  onSec: (id: string | null) => void;
}

/** Whom an agent with the role asks when it is stuck; the user is always the last. */
function KimeSorar({ rol, roller, onSec }: KimeSorarProps) {
  const m = useEkipMetinleri();
  const zincir = sormaZinciri(rol, roller);
  return (
    <div className="field">
      <span className="flbl">{m.kimeSorar}</span>
      <fieldset className="krl-kime" aria-label={m.kimeSorar}>
        {[{ id: null, name: m.sana }, ...sorulabilenler(rol, roller)].map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className="mchip"
            aria-pressed={rol.asks === id}
            onClick={() => onSec(id)}
          >
            {name}
          </button>
        ))}
      </fieldset>
      {zincir.length > 0 && (
        <span className="ekp-zincir">
          {[rol, ...zincir].map(({ id, name }) => (
            <span key={id}>
              {name}
              <Simge ad="arrow" boyut={13} />
            </span>
          ))}
          <b>{m.sana}</b>
        </span>
      )}
      <span className="help">{m.kimeSorarAciklama}</span>
    </div>
  );
}

/** One role: who has it, what it tells them and the most it lets them do (v5e.py `roller`). */
export function RolDuzenleyici({ rol, ekip, eylemler, onCogalt }: RolDuzenleyiciProps) {
  const m = useEkipMetinleri();
  const [bakilan, setBakilan] = useState<string | null>(null);
  const [soru, setSoru] = useState<Soru | null>(null);
  const alanlar = ekip.tanimlar.filter(({ role_id }) => role_id === rol.id);
  const ornek = alanlar.find(({ id }) => id === bakilan) ?? alanlar[0];
  const durumu = (tanim: AgentDefinition | undefined) =>
    ekip.durumlar.find(({ definition_id }) => definition_id === tanim?.id);
  const acilisi = (tanim: AgentDefinition, yeni: AgentRole | null): Acilis => {
    const durum = durumu(tanim);
    return { ajan: tanim.name, yetkiler: durum ? acilacaklar(tanim, durum, yeni) : [] };
  };

  const degistir = (yeni: Partial<AgentRole>) =>
    eylemler.rolDegistir(rol.id, (eski) => ({ ...eski, ...yeni }));

  const ata = (tanim: AgentDefinition) => {
    const yeni = tanim.role_id === rol.id ? null : rol;
    const acilis = acilisi(tanim, yeni);
    const yap = () =>
      eylemler.tanimDegistir(tanim.id, (eski) => ({ ...eski, role_id: yeni?.id ?? null }));
    if (acilis.yetkiler.length === 0) {
      yap();
      return;
    }
    setSoru({
      baslik: yeni ? m.rolDegisir(yeni.name) : m.rolAlinir,
      acilislar: [acilis],
      onayla: m.degistir,
      yap,
    });
  };

  const sil = () =>
    setSoru({
      baslik: m.rolSilBasligi(rol.name),
      acilislar: alanlar
        .map((tanim) => acilisi(tanim, null))
        .filter(({ yetkiler }) => yetkiler.length > 0),
      onayla: m.sil,
      yap: () => eylemler.rolSil(rol.id),
    });

  const ornekDurumu = durumu(ornek);
  return (
    <section className="ekp-sag" aria-label={rol.name}>
      <div className="ekp-bas">
        <Avatar harf={basHarf(rol.name)} renk="var(--claude)" boyut={48} halka="var(--surface)" />
        <YaziAlani
          etiket={m.rolAdi}
          deger={rol.name}
          uzunluk={EN_UZUN_AD}
          buyuk
          onKaydet={(name) => degistir({ name })}
        />
        <span className="sp" />
        <IkincilDugme simge="copy" simgeBoyutu={14} onClick={onCogalt}>
          {m.cogalt}
        </IkincilDugme>
        <IkincilDugme simge="cop" simgeBoyutu={14} onClick={sil}>
          {m.sil}
        </IkincilDugme>
      </div>
      <div className="field">
        <span className="flbl">{m.rolAlanlar}</span>
        {ekip.tanimlar.length === 0 ? (
          <span className="help">{m.ajanYok}</span>
        ) : (
          <fieldset className="krl-kime" aria-label={m.rolAlanlar}>
            {ekip.tanimlar.map((tanim) => (
              <button
                key={tanim.id}
                type="button"
                className="mchip"
                aria-pressed={tanim.role_id === rol.id}
                onClick={() => ata(tanim)}
              >
                {tanim.name}
              </button>
            ))}
          </fieldset>
        )}
      </div>
      <YaziAlani
        etiket={m.talimat}
        aciklama={m.talimatAciklama}
        deger={rol.instruction}
        uzunluk={EN_UZUN_TALIMAT}
        bosOlabilir
        onKaydet={(instruction) => degistir({ instruction })}
      />
      <div className="field">
        <div className="ekp-fb">
          <span className="flbl">{m.sinir}</span>
          <span className="sp" />
          {alanlar.length > 1 && ornek && (
            <Secim
              etiket={m.hangiAjan}
              secenekler={alanlar.map(({ id, name }) => ({ deger: id, ad: name }))}
              secili={ornek.id}
              onSec={setBakilan}
            />
          )}
        </div>
        <table className="ekp-tablo">
          <thead>
            <tr>
              <th scope="col">{m.yetkiSutunu}</th>
              <th scope="col">{ornek ? m.ajaninYetkisi(ornek.name) : m.ajanSutunu}</th>
              <th scope="col">{m.rolSiniri}</th>
              <th scope="col">{m.gecerli}</th>
            </tr>
          </thead>
          <tbody>
            {YETKILER.map((yetki) => {
              const ajanda = ornek?.permissions[yetki];
              const gecerli = ornekDurumu?.permissions[yetki];
              const neden =
                ajanda === undefined || ajanda === rol.limit[yetki]
                  ? null
                  : ajanda
                    ? m.rolDaraltti
                    : m.ajandaKapali;
              return (
                <tr key={yetki}>
                  <th scope="row">{m.yetki[yetki]}</th>
                  <td>
                    {ajanda === undefined ? (
                      <span className="faint">—</span>
                    ) : (
                      <span className={ajanda ? "pill ekp-acik" : "pill"}>
                        {ajanda ? m.acik : m.kapali}
                      </span>
                    )}
                  </td>
                  <td>
                    <Anahtar
                      acik={rol.limit[yetki]}
                      etiket={`${m.rolSiniri}: ${m.yetki[yetki]}`}
                      onDegistir={(acik) =>
                        eylemler.rolDegistir(rol.id, (eski) => ({
                          ...eski,
                          limit: { ...eski.limit, [yetki]: acik },
                        }))
                      }
                    />
                  </td>
                  <td>
                    {gecerli === undefined ? (
                      <span className="faint">—</span>
                    ) : (
                      <span className="ekp-gecerli">
                        <span className={gecerli ? "st st-ok" : "st st-idle"}>
                          <i />
                          {gecerli ? m.acik : m.kapali}
                        </span>
                        {neden && <span className="help">{neden}</span>}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <span className="help ekp-not">{m.sinirAciklama}</span>
      </div>
      <KimeSorar rol={rol} roller={ekip.roller} onSec={(asks) => degistir({ asks })} />
      {soru && (
        <AcmaPenceresi
          baslik={soru.baslik}
          acilislar={soru.acilislar}
          onayla={soru.onayla}
          onKapat={() => setSoru(null)}
          onOnay={() => {
            setSoru(null);
            soru.yap();
          }}
        />
      )}
    </section>
  );
}
