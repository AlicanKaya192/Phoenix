import { type ReactNode, useState } from "react";
import { Secim } from "../ayarlar/parcalar";
import { Avatar } from "../ortak/Avatar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import { AjanDuzenleyici } from "./AjanDuzenleyici";
import { ajaninKurallari, basHarf, bosAd, type Ekip, type EkipEylemleri, yeniKimlik } from "./ekip";
import { bostaKarakter } from "./karakterler";
import { type EkipMetinleri, useEkipMetinleri } from "./metinler";
import { RolDuzenleyici } from "./RolDuzenleyici";
import { TanimAvatari } from "./TanimAvatari";
import { BUTUN_YETKILER, YENI_AJAN_YETKISI, YETKILER } from "./yetkiler";
import "../kurallar/kurallar.css";
import "./ekip.css";

export type EkipBolumu = "ajanlar" | "roller";

interface EkipSayfasiProps {
  cekirdek: Pick<Istemci, "istek">;
  ekip: Ekip;
  eylemler: EkipEylemleri;
  hata?: ReactNode;
  ilkBolum?: EkipBolumu;
  ilkSecili?: string;
}

/** The user's agents and the roles they give them (v3.py `agents_page`, v5e.py `roller`). */
export function EkipSayfasi({
  cekirdek,
  ekip,
  eylemler,
  hata,
  ilkBolum = "ajanlar",
  ilkSecili,
}: EkipSayfasiProps) {
  const m = useEkipMetinleri();
  const [bolum, setBolum] = useState<EkipBolumu>(ilkBolum);
  const [secili, setSecili] = useState(ilkSecili);
  const { tanimlar, roller } = ekip;
  const ajanlarda = bolum === "ajanlar";

  const ajanEkle = (yeni: Omit<AgentDefinition, "id">) => {
    const id = yeniKimlik();
    eylemler.tanimEkle({ ...yeni, id, name: bosAd(yeni.name, tanimlar) });
    setSecili(id);
  };
  const rolEkle = (yeni: Omit<AgentRole, "id">) => {
    const id = yeniKimlik();
    eylemler.rolEkle({ ...yeni, id, name: bosAd(yeni.name, roller) });
    setSecili(id);
  };
  const yeniAjan = () =>
    ajanEkle({
      name: m.yeniAjanAdi,
      role: "",
      permissions: YENI_AJAN_YETKISI,
      role_id: null,
      character: bostaKarakter(tanimlar),
    });
  const yeniRol = () =>
    rolEkle({ name: m.yeniRolAdi, instruction: "", limit: BUTUN_YETKILER, asks: null });

  // The one just added is in the list only once the core has it.
  const tanim = tanimlar.find(({ id }) => id === secili) ?? tanimlar[0];
  const rol = roller.find(({ id }) => id === secili) ?? roller[0];
  const durum = ekip.durumlar.find(({ definition_id }) => definition_id === tanim?.id);

  return (
    <>
      {hata}
      <div className="ekp-arac">
        <Secim
          etiket={m.bolumler}
          secenekler={[
            { deger: "ajanlar", ad: m.ajanlar },
            { deger: "roller", ad: m.roller },
          ]}
          secili={bolum}
          onSec={(yeni) => {
            setBolum(yeni);
            setSecili(undefined);
          }}
        />
        <span className="sp" />
        <IkincilDugme simge="plus" cesit="birincil" onClick={ajanlarda ? yeniAjan : yeniRol}>
          {ajanlarda ? m.yeniAjan : m.yeniRol}
        </IkincilDugme>
      </div>
      <div className="ekp-izgara">
        <div className="ekp-sol">
          <h3 className="ekp-sayi">
            {ajanlarda ? m.ajanSayisi(tanimlar.length) : m.rolSayisi(roller.length)}
          </h3>
          {ajanlarda
            ? tanimlar.map((aday) => (
                <Kart
                  key={aday.id}
                  avatar={<TanimAvatari tanim={aday} boyut={34} halka="var(--surface)" />}
                  ad={aday.name}
                  alt={rolAdi(aday, roller, m)}
                  etiket={m.kuralSayisi(ajaninKurallari(ekip, aday.id).length)}
                  secili={aday.id === tanim?.id}
                  onSec={() => setSecili(aday.id)}
                />
              ))
            : roller.map((aday) => (
                <Kart
                  key={aday.id}
                  avatar={
                    <Avatar
                      harf={basHarf(aday.name)}
                      renk="var(--claude)"
                      boyut={34}
                      halka="var(--surface)"
                    />
                  }
                  ad={aday.name}
                  alt={
                    tanimlar
                      .filter(({ role_id }) => role_id === aday.id)
                      .map(({ name }) => name)
                      .join(", ") || m.kimsede
                  }
                  etiket={m.yetkiSayisi(YETKILER.filter((yetki) => aday.limit[yetki]).length)}
                  secili={aday.id === rol?.id}
                  onSec={() => setSecili(aday.id)}
                />
              ))}
          <p className="ekp-ipucu">
            <Simge ad="info" boyut={14} />
            <span>{ajanlarda ? m.ajanIpucu : m.rolIpucu}</span>
          </p>
        </div>
        {ajanlarda && tanim && durum && (
          <AjanDuzenleyici
            cekirdek={cekirdek}
            key={tanim.id}
            tanim={tanim}
            durum={durum}
            ekip={ekip}
            eylemler={eylemler}
            onCogalt={() => ajanEkle(tanim)}
          />
        )}
        {ajanlarda && !tanim && <Bos baslik={m.ajanYok} aciklama={m.ajanYokAciklama} />}
        {!ajanlarda && rol && (
          <RolDuzenleyici
            key={rol.id}
            rol={rol}
            ekip={ekip}
            eylemler={eylemler}
            onCogalt={() => rolEkle(rol)}
          />
        )}
        {!ajanlarda && !rol && (
          <Bos baslik={m.rolYok} aciklama={m.rolYokAciklama}>
            <ul className="ekp-hazir">
              {HAZIR_ROLLER.map(({ ad, limit }) => {
                const { name, instruction } = m.hazirRoller[ad];
                return (
                  <li key={ad}>
                    <div className="pcol">
                      <b>{name}</b>
                      <span>{instruction}</span>
                    </div>
                    <button
                      type="button"
                      className="btn2"
                      aria-label={`${m.ekle}: ${name}`}
                      onClick={() => rolEkle({ name, instruction, limit, asks: null })}
                    >
                      {m.ekle}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Bos>
        )}
      </div>
    </>
  );
}

const HAZIR_ROLLER = [
  { ad: "planlayici", limit: { ...YENI_AJAN_YETKISI, use_web: true } },
  { ad: "uygulayici", limit: { ...BUTUN_YETKILER, use_web: false } },
  { ad: "inceleyici", limit: YENI_AJAN_YETKISI },
  { ad: "belgeci", limit: { ...YENI_AJAN_YETKISI, write_files: true } },
] as const;

function rolAdi(tanim: AgentDefinition, roller: readonly AgentRole[], m: EkipMetinleri): string {
  if (tanim.role_id === null) {
    return m.rolsuz;
  }
  return roller.find(({ id }) => id === tanim.role_id)?.name ?? m.rolBulunamadi;
}

interface KartProps {
  avatar: ReactNode;
  ad: string;
  alt: string;
  etiket: string;
  secili: boolean;
  onSec: () => void;
}

function Kart({ avatar, ad, alt, etiket, secili, onSec }: KartProps) {
  return (
    <button type="button" className="ekp-kart" aria-pressed={secili} onClick={onSec}>
      {avatar}
      <span className="pcol">
        <b>{ad}</b>
        <span>{alt}</span>
      </span>
      <span className="sp" />
      <span className="pill">{etiket}</span>
    </button>
  );
}

interface BosProps {
  baslik: string;
  aciklama: string;
  children?: ReactNode;
}

function Bos({ baslik, aciklama, children }: BosProps) {
  return (
    <section className="ekp-sag" aria-label={baslik}>
      <h3 className="ekp-bos">{baslik}</h3>
      <p className="help ekp-bos">{aciklama}</p>
      {children}
    </section>
  );
}
