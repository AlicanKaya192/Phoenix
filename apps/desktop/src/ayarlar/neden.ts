/** The core's own reason (`IstekHatasi`), or the error's message when the request never reached it. */
export function neden(sorun: unknown): string {
  return sorun instanceof Error ? sorun.message : String(sorun);
}
