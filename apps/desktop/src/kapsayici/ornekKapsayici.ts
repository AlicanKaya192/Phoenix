import type { ContainerState } from "../protokol/uretilen/ContainerState";

/** The design's sample: Docker runs, and two names are allowed. */
export const ORNEK_KAPSAYICI: ContainerState = {
  on: true,
  engine: "ready",
  hosts: ["pypi.org", "files.pythonhosted.org"],
  agents: [
    {
      agent: "claude",
      image: { status: "ready" },
      sign_in: "own",
      has_key: false,
      signed_in: true,
    },
    {
      agent: "codex",
      image: { status: "building", line: "#8 12.4 added 3 packages in 9s" },
      sign_in: "key",
      has_key: false,
      signed_in: null,
    },
  ],
};

/** The same without Docker. */
export const KAPSAYICI_YOK: ContainerState = {
  on: false,
  engine: "missing",
  hosts: [],
  agents: [],
};
