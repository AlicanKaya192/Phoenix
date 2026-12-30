import { useId, useState } from "react";
import { Simge } from "../ortak/Simge";
import type { PhoneRights } from "../protokol/uretilen/PhoneRights";
import type { MobilKabuk } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import { useUzakta } from "./uzakta";
import { VaultSayfasi } from "./VaultSayfasi";

interface BuTelefonProps {
  kabuk: MobilKabuk;
  yetki: PhoneRights;
}

/** What Phoenix does on this phone beside showing chats. Each is off until it is switched on. */
export function BuTelefon({ kabuk, yetki }: BuTelefonProps) {
  const { buTelefon: m, vault } = useMobilMetinleri();
  const uzakta = useUzakta();
  const [vaultAcik, setVaultAcik] = useState(false);
  return (
    <section className="mbl-grup">
      <h2>{m.baslik}</h2>
      {uzakta && (
        <>
          <Acma
            ad={m.bildirim}
            ne={uzakta.notices && !uzakta.mayNotify ? m.bildirimKapali : m.bildirimNe}
            acik={uzakta.notices}
            onDegis={uzakta.bildirimleriAyarla}
          />
          {uzakta.hasHands && (
            <Acma
              ad={m.eller}
              ne={uzakta.hands && !yetki.used ? m.ellerYetki : m.ellerNe}
              acik={uzakta.hands}
              onDegis={uzakta.elleriAyarla}
            >
              {uzakta.hands && !uzakta.handsRun && (
                <div className="mbl-adim" role="note">
                  <p className="mbl-acma-ne">{m.ellerAndroid}</p>
                  <p className="mbl-acma-ne">{m.ellerKisit}</p>
                  <button type="button" className="mbl-dugme" onClick={uzakta.elAyarlariniAc}>
                    {m.ayarAc}
                  </button>
                </div>
              )}
            </Acma>
          )}
        </>
      )}
      <button type="button" className="mbl-alan" onClick={() => setVaultAcik(true)}>
        <span>{vault.baslik}</span>
        <span className="mbl-degeri">
          <Simge ad="chevr" boyut={16} />
        </span>
      </button>
      {vaultAcik && (
        <VaultSayfasi
          kabuk={kabuk}
          okuyabilir={yetki.reads_vault}
          onKapat={() => setVaultAcik(false)}
        />
      )}
    </section>
  );
}

interface AcmaProps {
  ad: string;
  ne: string;
  acik: boolean;
  onDegis: (acik: boolean) => void;
  children?: React.ReactNode;
}

function Acma({ ad, ne, acik, onDegis, children }: AcmaProps) {
  const kimlik = useId();
  return (
    <div className="mbl-acma">
      <button
        type="button"
        role="switch"
        aria-checked={acik}
        aria-label={ad}
        aria-describedby={kimlik}
        className="mbl-acma-dugme"
        onClick={() => onDegis(!acik)}
      >
        <b>{ad}</b>
        <span className={acik ? "mbl-tg mbl-acik" : "mbl-tg"} aria-hidden="true" />
      </button>
      <p id={kimlik} className="mbl-acma-ne">
        {ne}
      </p>
      {children}
    </div>
  );
}
