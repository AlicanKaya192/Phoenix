import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { DiffLine } from "../protokol/uretilen/DiffLine";
import type { FileDifference } from "../protokol/uretilen/FileDifference";
import type { FarkYorumu } from "./yorum";

/** The sample data of the design's difference screen (v4d.py `sohbet_fark`). */
const dosya = (path: string, added: number, removed: number): ChangedFile => ({
  path,
  old_path: null,
  kind: removed === 0 ? "added" : "modified",
  added,
  removed,
  binary: false,
  hidden: false,
});

export const ORNEK_DOSYALAR = [
  dosya("app/ders/oynatici.py", 9, 2),
  dosya("tests/test_geri_tusu.py", 34, 0),
] as const;

const ayni = (no: number, text: string): DiffLine => ({
  old_line: no,
  new_line: no,
  kind: "context",
  text,
});
const eklenen = (new_line: number, text: string): DiffLine => ({
  old_line: null,
  new_line,
  kind: "added",
  text,
});
const silinen = (old_line: number, text: string): DiffLine => ({
  old_line,
  new_line: null,
  kind: "removed",
  text,
});

export const ORNEK_FARK: FileDifference = {
  file: ORNEK_DOSYALAR[0],
  truncated: false,
  hunks: [
    {
      old_start: 11,
      old_count: 1,
      new_start: 11,
      new_count: 2,
      heading: "",
      lines: [
        ayni(11, "from app.ders.durum import Durum"),
        eklenen(12, "from app.ders.konum import Konum"),
      ],
    },
    {
      old_start: 84,
      old_count: 9,
      new_start: 85,
      new_count: 16,
      heading: "class DersOynatici",
      lines: [
        ayni(86, "    def geri_yukle(self, kayit):"),
        ayni(87, '        """Kayıttan konumu geri getirir."""'),
        silinen(88, "        self.konum = kayit.adim"),
        eklenen(88, "        self.konum = Konum(kayit.adim, kayit.satir, kayit.kaydirma or 0)"),
        eklenen(89, "        self._durum.kaydet(self.konum)"),
        silinen(90, "        self.oynat()"),
        eklenen(90, "        self.oynat(baslangic=self.konum)"),
        ayni(91, ""),
        ayni(92, "    def oynat(self, baslangic=None):"),
        eklenen(93, "        if baslangic is None:"),
        eklenen(94, "            baslangic = self._durum.son_konum(self.ders_id)"),
        eklenen(95, "        if baslangic.kaydirma < 0:"),
        eklenen(96, "            baslangic = baslangic.basa_al()"),
        ayni(97, "        self._ekran.git(baslangic)"),
      ],
    },
  ],
};

export const ORNEK_YORUMLAR: readonly FarkYorumu[] = [
  {
    dosya: ORNEK_DOSYALAR[0].path,
    taraf: "yeni",
    no: 94,
    metin: "son_konum boş dönerse dersin başına git; bunun için de test ekle.",
    anMs: new Date(2026, 11, 22, 14, 56).getTime(),
  },
];

export const ORNEK_YAZILAN = {
  taraf: "yeni",
  no: 88,
  metin: "kaydirma None ise 0 yerine son bilinen değeri kullan",
} as const;

/** The sample data of the design's risky patterns (v5f.py `sohbet_rozet`). */
export const ORNEK_RISKLI_DOSYALAR = [
  dosya("app/ders/durum.py", 7, 1),
  dosya("app/ders/oynatici.py", 9, 2),
] as const;

export const ORNEK_RISKLI_FARK: FileDifference = {
  file: ORNEK_RISKLI_DOSYALAR[0],
  truncated: false,
  hunks: [
    {
      old_start: 36,
      old_count: 8,
      new_start: 36,
      new_count: 9,
      heading: "class DurumDeposu",
      lines: [
        ayni(38, "    def yukle(self, ders_id):"),
        silinen(39, "        veri = json.loads(self._yol(ders_id).read_text())"),
        eklenen(40, "        ham = self._yol(ders_id).read_bytes()"),
        eklenen(41, "        veri = pickle.loads(ham)"),
        ayni(42, "        return Konum(**veri)"),
      ],
    },
    {
      old_start: 52,
      old_count: 4,
      new_start: 53,
      new_count: 8,
      heading: "class DurumDeposu",
      lines: [
        ayni(55, "    def yedekle(self):"),
        eklenen(56, '        hedef = self._klasor / "yedek"'),
        eklenen(57, '        komut = f"tar -czf {hedef}.tgz {self._klasor}"'),
        eklenen(58, "        subprocess.run(komut, shell=True)"),
        eklenen(59, "        return hedef"),
      ],
    },
  ],
};
