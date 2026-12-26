import type { GirisDoldurma } from "../ajanTarayicisi/adim";
import { Simge } from "../ortak/Simge";
import { useKasaMetinleri } from "./metinler";
import "./girisKasasi.css";

const semasiz = (adres: string) => adres.replace(/^https?:\/\//, "");

/**
 * What is filled in and where (v5f.py `kasa_onay`). The core asks only when
 * every address is the site of the login, so each is marked as matching.
 */
export function DoldurmaIzni({ doldurma }: { doldurma: GirisDoldurma }) {
  const m = useKasaMetinleri();
  const { kart } = m;
  const uyuyor = (
    <span className="gks-uyuyor">
      <Simge ad="check" boyut={12} kalinlik={2.2} />
      {kart.eslesiyor}
    </span>
  );
  const alanlar = [doldurma.kullaniciAdi && m.kullaniciAdi, doldurma.parola && m.parolasi];
  return (
    <>
      <dl className="gks-izin">
        <div>
          <dt>{kart.kayit}</dt>
          <dd>
            <b>{doldurma.ad}</b>
          </dd>
        </div>
        <div>
          <dt>{kart.sayfa}</dt>
          <dd>
            <span className="mono">{semasiz(doldurma.sayfa)}</span>
            {uyuyor}
          </dd>
        </div>
        <div>
          <dt>{kart.gonderim}</dt>
          {doldurma.gonderim.length === 0 ? (
            <dd>{kart.sayfaninKendisi}</dd>
          ) : (
            doldurma.gonderim.map((adres) => (
              <dd key={adres}>
                <span className="mono">{semasiz(adres)}</span>
                {uyuyor}
              </dd>
            ))
          )}
        </div>
        <div>
          <dt>{kart.alanlar}</dt>
          <dd>{alanlar.filter(Boolean).join(", ")}</dd>
        </div>
      </dl>
      <div className="x4a-desc">
        <Simge ad="lock" boyut={13} /> {kart.not}
      </div>
      {doldurma.yerel && <div className="x4a-desc">{m.yerelNot}</div>}
    </>
  );
}
