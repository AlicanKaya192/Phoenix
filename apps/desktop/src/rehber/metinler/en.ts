import type { RehberMetinleri } from "./tr";

export const en: RehberMetinleri = {
  baslik: "Get to know Phoenix",
  bolumler: "Parts",
  kapat: "Close the introduction",
  geri: "Back",
  ileri: "Next",
  basla: "Start",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "Your agents",
    baslik: "Works with your own account",
    metin:
      "Phoenix brings the Claude, Codex and Gemini on your computer into one window. You sign in with your own subscription; Phoenix never sees your password. Connecting one of them is enough to start. You can bring your earlier chats from Claude Code, Codex, Antigravity and ChatGPT with the menu and go on with them here.",
    dugme: "Open your accounts",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} and ${kod}`,
    baslik: (sohbet, kod) => `${sohbet} for questions, ${kod} for projects`,
    metin: (sohbet, kod) =>
      `The two icons at the top left switch sides. In ${sohbet} you ask questions and have texts and files made. In ${kod} you choose a folder, and the agent works with the files in it. If Blender, Unity or Unreal Engine is on your computer, the agent can work in that program too.`,
    sohbetOrnekleri: ["Make this text simpler", "Make a monthly budget table"],
    kodOrnekleri: ["Find out why the tests fail and fix it", "Rework the sign-in page"],
  },
  izin: {
    ad: "Permissions",
    baslik: "It asks you before anything important",
    metin:
      "When an agent wants to run a command, a card like this appears. You can allow it once, tell it not to ask again for the same thing, or say no. Commands that delete data are asked about every time.",
    dugme: "Choose what it asks about",
  },
  ada: {
    ad: "Island",
    baslik: "See what it does while Phoenix is in the background",
    metin:
      "The island is the small window at the top edge of the screen. While an agent works, it shows the step it is on. Rest the pointer on it to see the steps; if it needs permission, you answer right there.",
    dugme: "Set up the island",
    is: "Prepare the homework",
    adimlar: ["Read the homework", "Collect sources", "Write the answers", "Save the file"],
  },
  sesli: {
    ad: "Talking",
    baslik: "Say “Phoenix” first, then what you want",
    metin:
      "The microphone waits only for its name, so begin every request with “Phoenix”. When the island opens, it has heard you. Below that you see which model you are speaking with. You can break in the same way while it works. The voice files are downloaded once, in the settings. Turkish and English are ready, and you pick the other eight languages in the settings; the Chinese voice is a download of its own. Your voice is turned into text on this computer and not kept.",
    tusAciklama:
      "Switches the microphone on and off in any program. Pick it now, or later in the settings.",
    dugme: "Turn on talking",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "Opens programs and uses them" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "Tells you in a few words" },
      { soz: "Phoenix, switch to Opus", ne: "Changes the model" },
      { soz: "Phoenix, have Claude write a game", ne: "Gives the job to another agent" },
      { soz: "Phoenix, step back", ne: "Leaves the screen" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Your notes and chats in a folder of your own",
    metin:
      "The vault is an ordinary folder on your computer, switched on in the settings. If you use Obsidian, you can connect your own vault or copy your notes over. When you begin a new chat, you are asked whether to save it there. Agents read your notes only if you allow it.",
    dugme: "Set up the vault",
    klasorler: ["Chats", "Decisions", "Ideas", "Projects"],
    not: "Weekend plan",
    satirlar: ["Leave on Saturday morning.", "Two options for the hotel:"],
    bag: "Hotel comparison",
  },
  harita: {
    ad: "Vault map",
    baslik: "All your notes around the brain",
    metin:
      "This map greets you when you open the vault. Notes that changed lately are near the brain, older ones farther out; each slice is a folder. Click a name to open that note. You can also switch to the views by group and as a plane.",
  },
  telefon: {
    ad: "Phone",
    baslik: "Go on from your phone when you leave the desk",
    metin:
      "Install the Phoenix app on your Android phone and pair it with this computer. You read your chats, write to the agent and answer its requests. For that the computer has to be on and in the same network as the phone.",
    dugme: "Add a phone",
    sohbetler: ["Monthly budget table", "Sign-in page", "Weekend plan"],
  },
  kisayollar: {
    ad: "Shortcuts",
    baslik: "The keys you will use most",
    metin:
      "You can change all of them in the settings. This introduction stays in the menu at the top left; open it again whenever you like.",
    dugme: "All shortcuts",
    yeni: "New chat",
    ara: "Search the chats",
    palet: "Find any command by name",
    ayarlar: "Settings",
  },
};
