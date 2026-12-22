/** Phoenix opens a session's worktree in `.wt/` at the root of its project. */
const WORKTREE_YOLU = /^(.+)[\\/]\.wt[\\/][^\\/]+[\\/]*$/;
const WINDOWS_YOLU = /^[a-z]:|\\/i;

/** The project a folder belongs to: a worktree's own project, any other folder itself. */
export function projeKlasoru(klasor: string): string {
  return WORKTREE_YOLU.exec(klasor)?.[1] ?? klasor;
}

/** The folder's last part, or the whole path when it is a root. */
export function klasorAdi(yol: string): string {
  return yol.split(/[\\/]/).filter(Boolean).at(-1) ?? yol;
}

export function windowsYoluMu(yol: string): boolean {
  return WINDOWS_YOLU.test(yol);
}

/** One key for every way a folder can be written; Windows does not mind letter case. */
export function klasorAnahtari(yol: string): string {
  const duz = yol.replaceAll("\\", "/").replace(/(?<=.)\/+$/, "");
  return windowsYoluMu(yol) ? duz.toLowerCase() : duz;
}

/** One key for a project and all of its worktrees. */
export function projeAnahtari(klasor: string): string {
  return klasorAnahtari(projeKlasoru(klasor));
}
