import type { Istemci } from "../protokol/istemci";
import type { MemoryReply } from "../protokol/uretilen/MemoryReply";
import type { MemoryRequest } from "../protokol/uretilen/MemoryRequest";

/** Asks the core something about the memory. */
export type HafizaSor = (istek: MemoryRequest) => Promise<MemoryReply>;

export function hafizaSorucu(cekirdek: Pick<Istemci, "istek">): HafizaSor {
  return async (request) => {
    const cevap = await cekirdek.istek({ method: "memory", params: { request } });
    if (cevap.type !== "memory") {
      throw new TypeError(`the core answered a memory request with ${cevap.type}`);
    }
    return cevap.reply;
  };
}
