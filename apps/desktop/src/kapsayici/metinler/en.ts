import type { KapsayiciMetinleri } from "./tr";

export const en: KapsayiciMetinleri = {
  baslik: "Running in a container",
  ayar: "Run the agent in a container",
  aciklama:
    "The agent of each new chat opens in its own Docker container and doesn't see your files outside the project folder. Older chats go on where they began.",
  motor: {
    missing: "Docker wasn't found on this computer. You can choose this once it's installed.",
    not_running: "Docker is installed but not running. Open Docker, then check again.",
    windows_containers:
      "Docker is set to Windows containers. Switch to Linux containers in Docker's menu.",
  },
  yenidenDenetle: "Check again",
  uyari:
    "A container is not full isolation: it shares its kernel with other containers. The agent can write to the project folder and reach the addresses you allow.",
  imaj: {
    missing: "Its container isn't ready. Docker downloads about 1 GB.",
    building: "Being prepared; this can take a few minutes.",
    failed: "It couldn't be prepared.",
    ready: "Its container is ready.",
  },
  hazirla: "Prepare",
  yenidenDene: "Try again",
  hazirlaniyor: "Preparing…",
  giris: (ajan: string) => `How ${ajan} reaches its model`,
  girisYollari: { key: "API key", own: "Its own sign-in" },
  girisAciklama: {
    key: "The key never enters the container; Phoenix adds it to each request outside. You pay for what you use.",
    own: "You sign in once inside the container with your subscription. The sign-in stays in there, where the agent could read it.",
  },
  anahtar: "API key",
  anahtarVar: "A key is saved. It's kept in the operating system's credential store.",
  anahtarYok: "No key yet; the agent won't start without one.",
  kaydet: "Save",
  kaldir: "Remove",
  girisYap: "Sign in from a terminal",
  girisDurumu: {
    var: "Signed in inside the container.",
    yok: "Not signed in inside the container.",
    bilinmiyor: "Whether it's signed in shows once the container is ready.",
  },
  cikis: "Addresses the container can reach",
  cikisBos:
    "The list is empty: the agent only reaches its model. Web search, reading pages and downloading packages are off.",
  cikisDolu:
    "Besides its model, the agent only reaches these addresses. The model's own web search isn't limited by this list.",
  adres: "Address",
  adresIpucu: "example: pypi.org",
  ekle: "Add",
  adresiKaldir: (adres: string) => `Remove: ${adres}`,
  neler:
    "Git's hooks and config and the .claude, .codex and .gemini folders are read-only in the container. An agent in there can't use your computer, your browser or your MCP servers. Gemini and plugin agents don't run in a container.",
  temizle: "Delete container files",
  temizleAciklama:
    "Deletes the prepared containers, the sign-ins in them and the agent's history of chats that began there.",
  sil: "Delete",
  temizlensinMi: "Delete the container files?",
  temizleNe:
    "Chats that began there stay readable in Phoenix, but the agent can't pick them up again. This can't be undone.",
  vazgec: "Cancel",
  okunamadi: "The container setting couldn't be read",
  degismedi: "The container setting didn't change",
  sorun: {
    bad_host: "That's not a domain name. Write only the name, such as pypi.org; no IP addresses.",
    too_many_hosts: "The list is full. Remove an address you don't use first.",
    bad_key: "That doesn't look like an API key.",
    vault_failed: "The operating system's credential store didn't answer.",
    not_this_agent: "This agent doesn't run in a container.",
    no_engine: "Docker isn't running.",
    image_missing: "Prepare the container first.",
    engine_failed: "Docker couldn't do it. If an open chat uses the container, close it first.",
  },
  isaret: "In a container",
  isaretNotu: "This chat's agent runs in a Docker container.",
  baslamadi: "The agent couldn't start in its container",
  engel: {
    not_this_agent:
      "This agent doesn't run in a container. Choose Claude or Codex, or turn the container off in Settings → Security and permissions.",
    no_engine:
      "Docker isn't running. Open Docker, or turn the container off in Settings → Security and permissions.",
    image_missing: "Its container isn't ready. Prepare it in Settings → Security and permissions.",
    sign_in_missing:
      "The sign-in in the container is missing. Add a key or sign in under Settings → Security and permissions.",
    not_started: "Docker couldn't open the container. Make sure Docker is running, then try again.",
  },
};
