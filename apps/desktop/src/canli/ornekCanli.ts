import type { Event } from "../protokol/uretilen/Event";

/** Sample data for the design-data mode only. */
const EGITIM = [0.91, 0.62, 0.48, 0.37, 0.31, 0.27, 0.25, 0.22]
  .map(
    (kayip, sira) =>
      `Epoch ${sira + 1}/8 - loss: ${kayip.toFixed(2)} - val_accuracy: ${(1 - kayip * 0.6).toFixed(2)}`,
  )
  .join("\n");
const KOD = `import torch
from torch import nn


class Model(nn.Module):
    def __init__(self, girdi: int, sinif: int) -> None:
        super().__init__()
        self.katman = nn.Sequential(
            nn.Linear(girdi, 64),
            nn.ReLU(),
            nn.Linear(64, sinif),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.katman(x)
`;

export const ORNEK_CANLI = [
  {
    type: "tool_started",
    tool_use_id: "k-1",
    tool: "Bash",
    input: { command: "python egit.py --epoch 8", description: "Modeli eğit" },
  },
  { type: "tool_finished", tool_use_id: "k-1", is_error: false, output: EGITIM },
  {
    type: "tool_started",
    tool_use_id: "y-1",
    tool: "Edit",
    input: { file_path: "egit.py", old_string: "EPOCH = 3", new_string: "EPOCH = 8" },
  },
  { type: "tool_finished", tool_use_id: "y-1", is_error: false, output: "" },
  {
    type: "tool_started",
    tool_use_id: "y-2",
    tool: "Write",
    input: { file_path: "model.py", content: KOD },
  },
].map((govde, seq) => ({ seq, session_id: "ornek", at_ms: 0, ...govde }) as Event);
