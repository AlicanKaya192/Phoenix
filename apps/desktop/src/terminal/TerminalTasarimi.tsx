import { KapatmaSorusu } from "./KapatmaSorusu";
import { SecimKutusu } from "./SecimKutusu";
import { TerminalCercevesi } from "./TerminalCercevesi";

const ISTEM = "PS C:\\kod\\odyssey>";
const SATIRLAR = [
  `${ISTEM} pytest tests/test_geri_tusu.py -q`,
  "..F.                                                         [100%]",
  "FAILED tests/test_geri_tusu.py::test_kaydirma_yok",
  "  AttributeError: 'NoneType' object has no attribute 'kaydirma'",
  "  ortam: ODYSSEY_E2E_TOKEN=ornek-deger",
  "1 failed, 3 passed in 0.41s",
  ISTEM,
];
const SECILI = [2, 3, 4];
const hicbirSey = () => {};

/** The design's sample states (v5b.py `terminal`), for the design-data mode only. */
export function TerminalTasarimi({ kapat = false }: { kapat?: boolean }) {
  return (
    <>
      <TerminalCercevesi
        dolu
        sekmeler={[
          { no: 1, ad: "npm run dev", klasor: "odyssey-web" },
          { no: 2, ad: "PowerShell", klasor: "odyssey" },
        ]}
        secili={2}
        onSec={hicbirSey}
        onSekmeKapat={hicbirSey}
        onYeni={hicbirSey}
        onKapat={hicbirSey}
        secim={
          !kapat && (
            <SecimKutusu
              satir={SECILI.length}
              engel={null}
              onEkle={hicbirSey}
              onBirak={hicbirSey}
            />
          )
        }
      >
        <div className="trm-yer trm-ornek mono">
          {SATIRLAR.map((satir, sira) => (
            <div key={satir} className={!kapat && SECILI.includes(sira) ? "on" : undefined}>
              {satir}
            </div>
          ))}
        </div>
      </TerminalCercevesi>
      {kapat && (
        <KapatmaSorusu
          calisanlar={["node"]}
          onDurdur={hicbirSey}
          onGizle={hicbirSey}
          onVazgec={hicbirSey}
        />
      )}
    </>
  );
}
