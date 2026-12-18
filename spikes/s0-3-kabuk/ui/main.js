// Connects to the core the window started and reports whether the echo came back.
const SUB_PROTOCOL = "phoenix-spike";
const PROBE = "merhaba ığüşöç";
const { invoke } = window.__TAURI__.core;

function finish(result) {
  document.getElementById("durum").textContent = JSON.stringify(result);
  return invoke("report", { result: { origin: location.origin, ...result } });
}

async function run() {
  const { port, token } = await invoke("core_endpoint");
  const socket = new WebSocket(`ws://127.0.0.1:${port}/`, [SUB_PROTOCOL, token]);
  socket.onopen = () => socket.send(PROBE);
  socket.onmessage = (event) => finish({ echoed: event.data === PROBE, protocol: socket.protocol });
  socket.onerror = () => finish({ echoed: false, error: "connection failed" });
}

run().catch((error) => finish({ echoed: false, error: String(error) }));
