import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { FoundSkill } from "../protokol/uretilen/FoundSkill";
import type { LibraryEntry } from "../protokol/uretilen/LibraryEntry";
import type { LibraryFolder } from "../protokol/uretilen/LibraryFolder";
import type { LibraryKind } from "../protokol/uretilen/LibraryKind";
import type { LibraryListing } from "../protokol/uretilen/LibraryListing";
import type { BeceriFarki } from "./BeceriDuzenleyici";

// The design's sample data (v5c.py `BECERILER`, `komut_beceri`, `beceri_duzenle`).

export const SIMDI = new Date(2026, 11, 22, 15, 0);
const PROJE = "Odyssey";

function klasor(
  path: string,
  agents: AgentKind[],
  kind: LibraryKind,
  entries: number,
): LibraryFolder {
  return { path, agents, kind, own: false, entries, problem: null };
}

function beceri(
  name: string,
  description: string,
  agents: AgentKind[],
  klasoru: string,
  project: string | null = null,
): LibraryEntry {
  const path = `${klasoru}/${name}/SKILL.md`;
  return {
    id: name,
    kind: "skill",
    agents,
    own: false,
    project,
    name,
    description,
    path,
    problem: null,
  };
}

function komut(sira: number): LibraryEntry {
  const name = `komut-${sira}`;
  return {
    id: name,
    kind: "command",
    agents: ["claude"],
    own: false,
    project: null,
    name,
    description: "",
    path: `~/.claude/commands/${name}.md`,
    problem: null,
  };
}

const CLAUDE_EV = "~/.claude/skills";
const CODEX_EV = "~/.codex/skills";
const GEMINI_EV = "~/.gemini/config/skills";
const CLAUDE_PROJE = "odyssey/.claude/skills";
const ORTAK_PROJE = "odyssey/.agents/skills";

export const LISTE: LibraryListing = {
  folders: [
    klasor("~/.claude/commands", ["claude"], "command", 4),
    klasor(CLAUDE_EV, ["claude"], "skill", 1),
    klasor(CODEX_EV, ["codex"], "skill", 1),
    klasor(GEMINI_EV, ["gemini"], "skill", 1),
    klasor("odyssey/.claude/commands", ["claude"], "command", 2),
    klasor(CLAUDE_PROJE, ["claude"], "skill", 1),
    klasor(ORTAK_PROJE, ["codex", "gemini"], "skill", 1),
  ],
  entries: [
    beceri("temiz-kod", "Kod yazarken uyulacak kurallar", ["claude"], CLAUDE_EV),
    beceri("test-yazma", "Değişiklikten önce test yazdırır", ["gemini"], GEMINI_EV),
    beceri(
      "changelog-yaz",
      "Birleşen değişikliklerden CHANGELOG girdisi hazırlar",
      ["claude"],
      CLAUDE_PROJE,
      PROJE,
    ),
    beceri("inceleme", "Farkı birkaç geçişte inceler", ["codex"], CODEX_EV),
    beceri(
      "ders-akisi",
      "Ders ekranı değişince kontrol listesini çıkarır",
      ["codex", "gemini"],
      ORTAK_PROJE,
      PROJE,
    ),
    ...[1, 2, 3, 4, 5, 6].map(komut),
  ],
  ready: [],
  shortened: false,
  looked_at_ms: new Date(2026, 11, 22, 14, 40).getTime(),
};

/** The same, with skills of Phoenix's own. */
export const PHOENIXLI: LibraryListing = {
  ...LISTE,
  entries: [
    {
      ...beceri(
        "surum-notu",
        "Sürüm çıkarken değişenleri kullanıcı için yazar",
        ["claude"],
        "beceriler",
      ),
      agents: ["claude", "codex", "gemini"],
      own: true,
    },
    {
      ...beceri("clean-code", "Use when you write or change code", ["claude"], "beceriler"),
      agents: ["claude", "codex", "gemini"],
      own: true,
    },
    ...LISTE.entries,
  ],
  ready: [
    "clean-code",
    "tests-first",
    "find-the-cause",
    "review-a-change",
    "plan-first",
    "release-notes",
    "blender",
    "unity",
    "unreal",
  ].map((name) => ({ name, added: name === "clean-code" })),
};

function bulunan(ek: Partial<FoundSkill> & Pick<FoundSkill, "id" | "name">): FoundSkill {
  return {
    description: "",
    repository: "ornek/beceriler",
    stars: 0,
    license: null,
    page: `https://github.com/ornek/beceriler/tree/main/${ek.name}`,
    files: 1,
    scripts: 0,
    hidden_text: false,
    taken: false,
    text: `---\nname: ${ek.name}\n---\n1. Oku.\n2. Yaz.`,
    ...ek,
  };
}

export const BULUNANLAR: FoundSkill[] = [
  bulunan({
    id: "1",
    name: "changelog-writer",
    description: "Writes changelog entries from merged pull requests in the project's own style",
    stars: 1240,
    license: "MIT",
    files: 4,
    scripts: 2,
  }),
  bulunan({ id: "2", name: "clean-code", description: "Reviews names and structure", stars: 87 }),
  bulunan({
    id: "3",
    name: "release-helper",
    description: "Prepares a release",
    stars: 3,
    license: "Apache-2.0",
    hidden_text: true,
  }),
];

export const SECILI = "changelog-yaz";
export const YOL = "odyssey/.claude/skills/changelog-yaz/SKILL.md";

export const METIN = [
  "---",
  "name: changelog-yaz",
  "description: Birleşen değişikliklerden CHANGELOG girdisi hazırlar.",
  "---",
  "1. Son sürüm etiketinden bu yana birleşen dalları listele.",
  "2. Her değişikliği bir satırla yaz; kullanıcıya görünen etkisini anlat.",
  "3. Sürüm numarasını sen seçme, sor.",
].join("\n");

export const FARK: BeceriFarki = {
  outcome: "ready",
  added: 1,
  removed: 1,
  left_out: 0,
  secret_line: null,
  fingerprint: "",
  hunks: [
    {
      old_start: 1,
      old_count: 2,
      new_start: 1,
      new_count: 2,
      heading: "",
      lines: [
        {
          old_line: 6,
          new_line: 6,
          kind: "context",
          text: "2. Her değişikliği bir satırla yaz; kullanıcıya görünen etkisini anlat.",
        },
        { old_line: 7, new_line: null, kind: "removed", text: "3. Sürüm numarasını belirle." },
        {
          old_line: null,
          new_line: 7,
          kind: "added",
          text: "3. Sürüm numarasını sen seçme, sor.",
        },
      ],
    },
  ],
};
