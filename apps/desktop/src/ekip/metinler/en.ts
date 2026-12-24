import type { EkipMetinleri } from "./tr";

export const en: EkipMetinleri = {
  model: "AI and model",
  modelAciklama:
    "A new chat with this agent starts with this model chosen; you can change it in the chat.",
  modelYok: "Without a choice, the model you used last is taken.",
  modelsiz: "Remove the choice",
  bolumler: "Agents and roles",
  ajanlar: "Agents",
  roller: "Roles",
  yeniAjan: "New agent",
  yeniRol: "New role",
  yeniAjanAdi: "New agent",
  yeniRolAdi: "New role",
  ajanSayisi: (n) => `${n} ${n === 1 ? "agent" : "agents"}`,
  rolSayisi: (n) => `${n} ${n === 1 ? "role" : "roles"}`,
  kuralSayisi: (n) => `${n} ${n === 1 ? "rule" : "rules"}`,
  yetkiSayisi: (n) => `${n} ${n === 1 ? "permission" : "permissions"}`,
  rolsuz: "No role",
  rolBulunamadi: "role not found",
  kimsede: "no agent has it",
  ajanIpucu:
    "An agent does not depend on a model: whichever model runs, this name, role and these rules apply. Agents cannot change their own definition or permissions.",
  rolIpucu:
    "A role puts an upper limit on an agent's permissions and gives it a line of instruction. It only takes away and never adds.",
  ajanYok: "No agents yet",
  ajanYokAciklama:
    "Add an agent and decide its name, its rules and what it may do. A new agent only reads files.",
  rolYok: "No roles yet",
  rolYokAciklama:
    "Add a role of your own or start from a ready one. A ready role is given to no agent by itself.",
  ekle: "Add",
  cogalt: "Duplicate",
  sil: "Delete",
  degistir: "Change",
  ajanAdi: "Agent name",
  rolAdi: "Role name",
  tanitim: "Introduction",
  tanitimAciklama: "one sentence the agent introduces itself with",
  rol: "Role",
  rolKayip:
    "This agent's role no longer exists. Until you give it another or take the role away, it can use no tool.",
  kurallar: "Rules (advice) · for this agent only, the model may not follow them",
  kuralYok: "No rules for this agent only.",
  yetkiler: "Permissions (enforced) · Phoenix enforces them, the agent cannot change them",
  yetki: {
    read_files: "Read files",
    write_files: "Write files",
    run_commands: "Shell commands",
    use_web: "Web",
  },
  rolDaraltti: "narrowed by the role",
  ajandaKapali: "off for the agent; a role cannot open it",
  programlar: "What it starts with",
  baslar: "starts",
  baslatilmaz: "not started",
  codexNeden:
    "Codex does not ask Phoenix when it reads files, runs commands that only read or searches the web. With one of these permissions off it cannot be held to it, so this agent is not started with Codex.",
  rolAlanlar: "Agents with this role",
  talimat: "Instruction",
  talimatAciklama: "one line given to agents with the role",
  sinir: "Upper limit",
  hangiAjan: "Agent in the table",
  yetkiSutunu: "Permission",
  ajanSutunu: "Agent's own",
  ajaninYetkisi: (ad) => `Agent's own (${ad})`,
  rolSiniri: "Role limit",
  gecerli: "In effect",
  acik: "on",
  kapali: "off",
  kimeSorar: "Whom it asks when stuck",
  kimeSorarAciklama:
    "If an agent with that role is in the room, it is asked first; without an answer, you are. It asks a question and gets no permission.",
  sana: "You",
  sinirAciklama:
    "What is in effect is what both the agent and the role allow. A role does not open what is off for the agent.",
  yetkiDegismez: "No agent's permissions change.",
  yetkiAcilir: "The role will no longer hold these back, so they open:",
  rolDegisir: (ad) => `Change the role to "${ad}"?`,
  rolAlinir: "Leave the agent without a role?",
  rolSilBasligi: (ad) => `Delete the role "${ad}"?`,
  ajanSilBasligi: (ad) => `Delete "${ad}"?`,
  ajanSilAciklama: "Sessions opened as this agent stay in the list but can use no tool any more.",
  kurallariDaSilinir: (n) =>
    n === 1 ? "Its own rule is deleted too." : `Its own ${n} rules are deleted too.`,
  kimOlarak: "Work as",
  ajansiz: "No agent",
  programlaOlmaz: (program) => `not started with ${program}`,
  ipucuOlmaz: (ad, program) =>
    `${ad} is not started with ${program}; pick another program or agent`,
  hazirRoller: {
    planlayici: {
      name: "Planner",
      instruction:
        "Break the work into small steps and write the plan; do not change files yourself.",
    },
    uygulayici: {
      name: "Implementer",
      instruction: "Do the step you are given, run its tests and say briefly what you did.",
    },
    inceleyici: {
      name: "Reviewer",
      instruction:
        "Read the diff and name each problem with its line; do not change the code yourself.",
    },
    belgeci: {
      name: "Documenter",
      instruction: "Record what was done in the docs and the changelog; write no code.",
    },
  },
};
