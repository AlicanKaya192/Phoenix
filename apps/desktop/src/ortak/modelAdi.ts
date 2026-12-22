/** `claude-opus-5-6` as people write it; other ids stay as they are. */
export function modelAdi(kimlik: string): string {
  const parcalar = /^claude-([a-z]+)-(\d+(?:-\d{1,2})*)(?:-\d{8})?(?:\[.*\])?$/.exec(kimlik);
  const [, aile, surum] = parcalar ?? [];
  return aile && surum
    ? `${aile.charAt(0).toUpperCase()}${aile.slice(1)} ${surum.replaceAll("-", ".")}`
    : kimlik;
}
