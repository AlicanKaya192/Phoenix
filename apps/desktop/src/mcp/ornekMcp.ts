/*
 * The sample data of the MCP servers' page (v5c.py `SUNUCULAR`, `mcp_ekle`, `mcp_ice_aktar`,
 * `mcp_fark`), shown only in the design-data mode. The design also writes servers into the CLIs'
 * and projects' files; this version does not, so those words are sample data too.
 */
import type { McpCandidate } from "../protokol/uretilen/McpCandidate";
import type { McpCandidateState } from "../protokol/uretilen/McpCandidateState";
import type { McpCliFile } from "../protokol/uretilen/McpCliFile";
import type { McpServer } from "../protokol/uretilen/McpServer";
import type { McpServerDraft } from "../protokol/uretilen/McpServerDraft";

export const SIMDI = new Date(2026, 11, 22, 14, 54);
const DUN = new Date(2026, 11, 21, 18, 10).getTime();
const BUGUN = new Date(2026, 11, 22, 14, 52).getTime();

function sunucu(id: string, komut: string, ek: Partial<McpServer>): McpServer {
  const [command = "", ...args] = komut.split(" ");
  return {
    id,
    name: id,
    endpoint: { kind: "command", command, args },
    variables: [],
    fingerprint: id,
    approval: "approved",
    enabled: true,
    last_trial: null,
    account: "none",
    ...ek,
  };
}

export const ODYSSEY_DB = sunucu("odyssey-db", "python -m odyssey_mcp.db --salt-okuma", {
  variables: [{ name: "ODYSSEY_DB_PAROLA", has_value: true }],
  last_trial: { at_ms: BUGUN, tools: 4 },
});

export const SUNUCULAR: McpServer[] = [
  sunucu("vault-arama", "phoenix-vault-mcp --kasa ~/Phoenix/vault", {
    last_trial: { at_ms: DUN, tools: 6 },
  }),
  ODYSSEY_DB,
  sunucu("belge-arama", "uv run belge-mcp --klasor docs", {
    approval: "changed",
    enabled: false,
  }),
];

export const DOSYA_SUTUNU = "Yazıldığı dosya";
export const POLITIKA = "politika: izinli";
const OTURUM_DOSYASI = "Phoenix oturum dosyası";
export const OTURUM_YOLU = "~/.phoenix/mcp/oturum.json";

export const DOSYALAR: Record<string, string> = {
  "vault-arama": OTURUM_DOSYASI,
  "odyssey-db": "Odyssey · .mcp.json",
  "belge-arama": OTURUM_DOSYASI,
};

export const NEREYE_YAZILIR = {
  varsayilan: "Varsayılan dosya",
  varsayilanAciklama: "Phoenix'in oturuma verdiği ayrı dosya. CLI'ın kendi ayarlarına dokunmaz.",
  genel: "Genel ayar dosyasına da yaz",
  genelAciklama: "Sunucu CLI'ı Phoenix dışında açtığında da görünür.",
  genelUyarisi:
    "Açılırsa CLI'ın genel ayar dosyası değişir. Her yazmadan önce fark gösterilir, yedek alınır ve ayrıca onay istenir.",
};

export const TASLAK: McpServerDraft = {
  name: ODYSSEY_DB.name,
  endpoint: ODYSSEY_DB.endpoint,
  variables: [{ name: "ODYSSEY_DB_PAROLA", value: "ornek-deger-01" }],
};

export const YAZILACAK_DOSYA = "Yazılacak dosya";
export const FARKI_GOR = "Farkı gör";
export const DOSYA_SECENEKLERI = [
  { ad: OTURUM_DOSYASI, yol: OTURUM_YOLU, ek: "varsayılan", secili: false },
  { ad: "Proje · Odyssey", yol: "odyssey/.mcp.json", ek: "", secili: true },
  {
    ad: "Kullanıcı genel ayarı",
    yol: "~/.claude.json",
    ek: "kapalı · Ayarlardan açılır",
    secili: false,
  },
];

function aday(name: string, komut: string, state: McpCandidateState): McpCandidate {
  const { endpoint } = sunucu(name, komut, {});
  return { name, endpoint, variables: [], fingerprint: name, state };
}

export const CLI_DOSYALARI: McpCliFile[] = [
  {
    agent: "claude",
    path: "~/.claude.json",
    state: "read",
    servers: [
      aday("vault-arama", "phoenix-vault-mcp --kasa ~/Phoenix/vault", { kind: "already_added" }),
      aday("log-okuyucu", "python -m log_okuyucu", { kind: "offered" }),
    ],
  },
  {
    agent: "codex",
    path: "~/.codex/config.toml",
    state: "read",
    servers: [aday("sema-cizici", "uv run sema-cizici", { kind: "offered" })],
  },
];
export const SECILI_ADAYLAR = ["claude/log-okuyucu"];

export const FARK = {
  baslik: "Yazmadan önce fark",
  dosya: "odyssey/.mcp.json",
  duzey: "proje düzeyi",
  eklenen: "+4",
  silinen: "−0",
  satirlar: [
    { no: 4, isaret: " ", metin: '  "mcpServers": {' },
    { no: 5, isaret: "+", metin: '    "odyssey-db": {' },
    { no: 6, isaret: "+", metin: '      "command": "python",' },
    { no: 7, isaret: "+", metin: '      "args": ["-m", "odyssey_mcp.db", "--salt-okuma"]' },
    { no: 8, isaret: "+", metin: "    }," },
    { no: 9, isaret: " ", metin: '    "vault-arama": {' },
  ],
  onceBaslik: "Yazmadan önce",
  once: [
    "Yedek alınır: odyssey/.mcp.json.yedek-1452",
    "ODYSSEY_DB_PAROLA anahtarlığa yazılır, bu dosyaya girmez",
    "Sunucu kapalı eklenir",
  ],
  yaz: "Yaz",
};
