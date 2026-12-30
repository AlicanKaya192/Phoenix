/* The sample data of the design's frames (v5c.py `GORUNTULER`), shown only in the design-data mode. */
import type { BackupEntry } from "../protokol/uretilen/BackupEntry";
import type { BackupListing } from "../protokol/uretilen/BackupListing";
import type { BackupPreview } from "../protokol/uretilen/BackupPreview";

export const SIMDI = new Date(2026, 11, 22, 14, 54);
const an = (gun: number, saat: number, dakika = 0) =>
  new Date(2026, 11, gun, saat, dakika).getTime();
const MEGABAYT = 1e6;

const yedek = (at_ms: number, megabayt: number): BackupEntry => ({
  file: `phoenix-${at_ms}.phoenix-backup`,
  at_ms,
  size_bytes: megabayt * MEGABAYT,
  sessions: null,
  state: "ready",
  scanned: true,
  encrypted: true,
  before_restore: false,
});

export const LISTE: BackupListing = {
  folder: "D:\\Yedek\\Phoenix",
  problem: null,
  backups: [yedek(an(22, 9), 42), yedek(an(17, 9), 41)],
  restore_waits: false,
  key_exported_at_ms: null,
  care: { keeps_secrets: false, unencrypted: false },
  remote: {
    address: "https://github.com/deniz/yedek.git",
    on: false,
    sent_at_ms: an(17, 9, 1),
  },
};

export const YAZILMAYAN = { at: an(22, 14, 40), yer: 1 };

export const ONIZLEME: BackupPreview = {
  at_ms: an(22, 9),
  version: "0.1.0",
  sessions: 48,
  added_sessions: 3,
  missing_sessions: 0,
  changes: [
    { part: "permissions", before: null, after: null },
    { part: "guidelines", before: 6, after: 5 },
  ],
  closed: [
    { kind: "allow_rules", count: 1 },
    { kind: "kept_answers", count: 2 },
    { kind: "vault_for_agents" },
    { kind: "moving_chats" },
  ],
  fingerprint: "ornek",
};
