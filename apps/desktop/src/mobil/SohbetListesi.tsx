import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { gorunenSohbetler } from "./kayitlar";
import { useMobilMetinleri } from "./metinler";
import { SohbetSatiri, type Suregiden, sohbetinHali, useYerAdi } from "./SohbetSatiri";

interface SohbetListesiProps {
  sohbetler: readonly SessionSummary[];
  suregiden: Suregiden;
  aranan: string;
  onAc: (kimlik: string) => void;
  onMenu?: (kimlik: string) => void;
}

/**
 * The chats the user has picked for the phone: first what goes on now, then what they have
 * pinned, then the others, the one last used first.
 */
export function SohbetListesi({ sohbetler, suregiden, aranan, onAc, onMenu }: SohbetListesiProps) {
  const m = useMobilMetinleri();
  const { gruplar } = useUygulamaMetinleri();
  const yeri = useYerAdi();
  if (sohbetler.length === 0) {
    return (
      <div className="mbl-bos">
        <Simge ad="chat" boyut={28} />
        <b>{m.sohbetYok}</b>
        <p>{m.sohbetYokNasil}</p>
      </div>
    );
  }
  const kucuk = aranan.trim().toLocaleLowerCase();
  const satirlar = gorunenSohbetler(sohbetler)
    .filter((it) => `${it.title} ${yeri(it)}`.toLocaleLowerCase().includes(kucuk))
    .map((sohbet) => ({ sohbet, hal: sohbetinHali(sohbet, suregiden) }));
  const surenMi = ({ hal }: (typeof satirlar)[number]) => hal === "bekliyor" || hal === "calisiyor";
  const duranlar = satirlar.filter((satir) => !surenMi(satir));
  const bolumler = [
    {
      ad: m.suruyor,
      // What waits for the user comes first.
      ait: ["bekliyor", "calisiyor"].flatMap((hal) => satirlar.filter((it) => it.hal === hal)),
    },
    { ad: gruplar.sabit, ait: duranlar.filter(({ sohbet }) => sohbet.pinned) },
    { ad: m.sonSohbetler, ait: duranlar.filter(({ sohbet }) => !sohbet.pinned) },
  ].filter(({ ait }) => ait.length > 0);
  return bolumler.length === 0 ? (
    <p className="mbl-ortada">{m.bulunamadi}</p>
  ) : (
    bolumler.map(({ ad, ait }) => (
      <section key={ad} className="mbl-grup">
        <h2>{ad}</h2>
        {ait.map(({ sohbet, hal }) => (
          <SohbetSatiri
            key={sohbet.session_id}
            sohbet={sohbet}
            hal={hal}
            onAc={onAc}
            {...(onMenu && { onMenu })}
          />
        ))}
      </section>
    ))
  );
}
