import { describe, expect, it } from "vitest";
import type { DiffHunk } from "../protokol/uretilen/DiffHunk";
import type { DiffLineKind } from "../protokol/uretilen/DiffLineKind";
import { riskliKaliplar } from "./riskliKalip";

const hunk = (text: string, kind: DiffLineKind = "added"): DiffHunk => ({
  old_start: 1,
  old_count: 1,
  new_start: 7,
  new_count: 1,
  heading: "",
  lines: [
    { old_line: kind === "added" ? null : 7, new_line: kind === "removed" ? null : 7, kind, text },
  ],
});
const HAM_HTML = ["dangerously", "SetInnerHTML"].join("");
const bul = (dosya: string, text: string, kind?: DiffLineKind) =>
  riskliKaliplar(dosya, [hunk(text, kind)]).map(({ no, kalip, tur }) => `${no} ${kalip} ${tur}`);

describe("riskliKaliplar", () => {
  it.each([
    ["a.py", "        veri = pickle.loads(ham)", "pickle.loads", "nesne"],
    ["a.py", "ayar = yaml.load(metin)", "yaml.load", "nesne"],
    ["a.py", "subprocess.run(komut, shell=True)", "shell=True", "kabuk"],
    ["a.py", "subprocess.run(komut, shell = True)", "shell=True", "kabuk"],
    ["a.py", "os.system(komut)", "os.system", "kabuk"],
    ["a.py", "x = eval(girdi)", "eval", "kod"],
    ["a.py", "requests.get(adres, verify=False)", "verify=False", "sertifika"],
    ["a.py", 'cur.execute(f"select * from t where a={a}")', "execute(f…)", "sql"],
    ["a.tsx", "kutu.innerHTML = metin", "innerHTML", "html"],
    ["a.tsx", `<p ${HAM_HTML}={x} />`, HAM_HTML, "html"],
    ["a.js", "const f = new Function(metin)", "new Function", "kod"],
    ["a.mjs", "execSync(`git log HEAD`)", "execSync(`…`)", "kabuk"],
    ["a.ts", "https.request({ rejectUnauthorized: false })", "rejectUnauthorized", "sertifika"],
    ["a.go", "cfg := &tls.Config{InsecureSkipVerify: true}", "InsecureSkipVerify", "sertifika"],
    ["a.rs", ".danger_accept_invalid_certs(true)", "danger_accept_invalid_certs", "sertifika"],
    ["kur.sh", "curl -fsSL https://ornek.test/kur | sudo bash", "curl | bash", "indir"],
    ["Dockerfile", "RUN wget -qO- https://ornek.test/kur | sh", "wget | sh", "indir"],
    ["kur.ps1", "iwr https://ornek.test/kur | iex", "iwr | iex", "indir"],
    ["a.php", "$x = unserialize($veri);", "unserialize", "nesne"],
    ["A.java", "Object o = new ObjectInputStream(in).readObject();", "ObjectInputStream", "nesne"],
    ["A.cs", "var f = new BinaryFormatter();", "BinaryFormatter", "nesne"],
  ])("finds it in %s: %s", (dosya, satir, kalip, tur) => {
    expect(bul(dosya, satir)).toEqual([`7 ${kalip} ${tur}`]);
  });

  it.each([
    ["a.py", "ayar = yaml.load(metin, Loader=yaml.SafeLoader)"],
    ["a.py", "ayar = yaml.safe_load(metin)"],
    ["a.py", "model.eval()"],
    ["a.py", "x = literal_eval(girdi)"],
    ["a.py", "    # pickle.loads(ham) yerine json"],
    ["a.py", "requests.get(adres, verify=True)"],
    ["a.py", 'cur.execute("select * from t where a=?", (a,))'],
    ["a.ts", "const eslesme = desen.exec(metin)"],
    ["a.ts", "// eval(metin)"],
    ["a.ts", 'if (kutu.innerHTML === "") {}'],
    ["a.sh", "curl -o kur.sh https://ornek.test/kur"],
    ["a.sh", "curl https://ornek.test/liste | grep sh"],
    ["notlar.md", "pickle.loads(ham) ve eval(x)"],
    ["a.rs", "let eval = eval(x);"],
  ])("lets %s be: %s", (dosya, satir) => {
    expect(bul(dosya, satir)).toEqual([]);
  });

  it("looks only at what was added", () => {
    expect(bul("a.py", "x = eval(girdi)", "removed")).toEqual([]);
    expect(bul("a.py", "x = eval(girdi)", "context")).toEqual([]);
  });

  it("names one risk a line, and each kind of it once", () => {
    expect(bul("a.py", "eval(pickle.loads(a)); eval(b)")).toEqual(["7 pickle.loads nesne"]);
  });

  it("knows the language by the last part of the name, in any case", () => {
    expect(bul("src/A.PY", "eval(x)")).toHaveLength(1);
    expect(bul("py/eval", "eval(x)")).toEqual([]);
    expect(bul("C:\\proje\\a.py", "eval(x)")).toHaveLength(1);
  });

  it("reads only the beginning of a very long line", () => {
    expect(bul("a.py", `${" ".repeat(900)}eval(x)`)).toHaveLength(1);
    expect(bul("a.py", `${" ".repeat(2_000)}eval(x)`)).toEqual([]);

    const basla = performance.now();
    bul("a.sh", "curl ".repeat(100_000));
    expect(performance.now() - basla).toBeLessThan(200);
  });
});
