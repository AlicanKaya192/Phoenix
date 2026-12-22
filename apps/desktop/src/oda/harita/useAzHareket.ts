import { useContext } from "react";
import { GorunumBaglami, useSistemAzHareket } from "../../gorunum/GorunumSaglayici";

/** Whether to move less: the user's choice where there is one to read, otherwise the system's. */
export function useAzHareket(): boolean {
  const gorunum = useContext(GorunumBaglami);
  const sistemAz = useSistemAzHareket();
  return gorunum?.azHareket ?? sistemAz;
}
