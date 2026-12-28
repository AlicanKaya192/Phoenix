import { useEffect, useState } from "react";

/** The page's policy lets it draw a blob and no address with the content in it. */
export function Goruntu({ png, alt }: { png: string; alt: string }) {
  const [adres, setAdres] = useState<string | null>(null);
  useEffect(() => {
    const baytlar = Uint8Array.from(atob(png), (harf) => harf.charCodeAt(0));
    const yeni = URL.createObjectURL(new Blob([baytlar], { type: "image/png" }));
    setAdres(yeni);
    return () => URL.revokeObjectURL(yeni);
  }, [png]);
  return adres && <img src={adres} alt={alt} />;
}
