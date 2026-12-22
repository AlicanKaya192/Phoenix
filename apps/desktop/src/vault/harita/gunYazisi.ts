const AY_GUN = 30;
const YIL_GUN = 365;

/** How long ago a day was, as people say it: "bugün", "dün", "3 gün önce", "2 ay önce". */
export function gunYazisi(gun: number, dil: string): string {
  const bicim = new Intl.RelativeTimeFormat(dil, { numeric: "auto" });
  if (gun <= AY_GUN) {
    return bicim.format(-gun, "day");
  }
  return gun < YIL_GUN
    ? bicim.format(-Math.floor(gun / AY_GUN), "month")
    : bicim.format(-Math.floor(gun / YIL_GUN), "year");
}
