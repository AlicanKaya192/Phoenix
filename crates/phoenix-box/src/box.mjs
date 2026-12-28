// The container's only way out. It has no network: what is opened to this
// port goes over standard output to Phoenix, which decides about each one.
import net from "node:net";

const PORT = 8790;
const HEADER = 9;
const [OPEN, DATA, END, CLOSE] = [0, 1, 2, 3];
const NOTHING = Buffer.alloc(0);
// The code with which a hook tells its CLI to block the call.
const BLOCK = 2;

function frame(id, kind, data = NOTHING) {
  const head = Buffer.alloc(HEADER);
  head.writeUInt32BE(id, 0);
  head.writeUInt8(kind, 4);
  head.writeUInt32BE(data.length, 5);
  return Buffer.concat([head, data]);
}

function tunnel() {
  const open = new Map();
  let last = 0;
  const server = net.createServer({ allowHalfOpen: true }, (socket) => {
    last += 1;
    const id = last;
    open.set(id, socket);
    const send = (kind, data) => {
      if (!process.stdout.write(frame(id, kind, data))) {
        socket.pause();
        process.stdout.once("drain", () => socket.resume());
      }
    };
    send(OPEN);
    socket.on("data", (data) => send(DATA, data));
    socket.on("end", () => send(END));
    // "close" follows, and says all there is to say.
    socket.on("error", () => {});
    socket.on("close", () => {
      if (open.delete(id)) send(CLOSE);
    });
  });
  process.stdout.setMaxListeners(0);
  // Stream 0 is no stream: it says that the port is open.
  server.listen(PORT, "127.0.0.1", () => process.stdout.write(frame(0, OPEN)));

  let left = NOTHING;
  process.stdin.on("data", (chunk) => {
    left = left.length > 0 ? Buffer.concat([left, chunk]) : chunk;
    while (left.length >= HEADER) {
      const end = HEADER + left.readUInt32BE(5);
      if (left.length < end) return;
      const id = left.readUInt32BE(0);
      const kind = left.readUInt8(4);
      const data = Buffer.from(left.subarray(HEADER, end));
      left = left.subarray(end);
      const socket = open.get(id);
      if (!socket) continue;
      if (kind === DATA) socket.write(data);
      else if (kind === END) socket.end();
      else {
        open.delete(id);
        socket.destroy();
      }
    }
  });
  // Without Phoenix there is nothing left to do here.
  process.stdin.on("end", () => process.exit(0));
}

// Phoenix's helper as the CLI starts it; the real one runs outside.
function helper(task) {
  const socket = net.connect(PORT, "127.0.0.1", () => {
    socket.write(`PHOENIX ${task}\n`);
    process.stdin.pipe(socket);
  });
  let isAnswered = false;
  socket.on("data", (data) => {
    isAnswered = true;
    process.stdout.write(data);
  });
  // Without an answer the call must not run.
  const over = () => {
    process.exitCode = isAnswered ? 0 : BLOCK;
    process.stdin.destroy();
  };
  socket.on("error", over);
  socket.on("close", over);
}

const [task] = process.argv.slice(2);
if (task === "tunnel") tunnel();
else helper(task);
