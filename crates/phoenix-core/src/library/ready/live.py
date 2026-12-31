"""Lets an agent work in the Blender or Unreal Editor that is open.

It takes Python by HTTP and runs it on the program's main thread, one piece
after the other. It listens on this computer only and answers nobody without
the key, which is a new one each time and stands in the file `header` beside
this one. It is gone when the program is closed.
"""

import contextlib
import hmac
import http.server
import io
import pathlib
import queue
import secrets
import threading
import traceback

HERE = pathlib.Path(__file__).resolve().parent
LARGEST = 1024 * 1024
WAITS = 300
BETWEEN_LOOKS = 0.2

key = secrets.token_urlsafe(32)
jobs = queue.Queue()


class Job:
    def __init__(self, code):
        self.code = code
        self.answer = ""
        self.done = threading.Event()


def run(code, around=contextlib.nullcontext):
    """What the code printed, below a line that says how it ended."""
    said = io.StringIO()
    ended = "OK"
    with contextlib.redirect_stdout(said), contextlib.redirect_stderr(said):
        try:
            with around():
                exec(compile(code, "<phoenix>", "exec"), {"__name__": "__main__"})
        except BaseException:  # A script that ends with exit() must not end the program.
            ended = "FAILED"
            traceback.print_exc()
    return f"{ended}\n{said.getvalue()}"


def next_job(around=contextlib.nullcontext):
    try:
        job = jobs.get_nowait()
    except queue.Empty:
        return
    job.answer = run(job.code, around)
    job.done.set()


class Asked(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        given = self.headers.get("X-Phoenix-Live", "")
        if not hmac.compare_digest(given.encode(), key.encode()):
            return self.reply(403, "The key is missing or from an earlier start.")
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= LARGEST:
            return self.reply(413, "Send between one byte and one megabyte of Python.")
        try:
            job = Job(self.rfile.read(length).decode("utf-8"))
        except UnicodeDecodeError:
            return self.reply(400, "The Python has to be UTF-8.")
        jobs.put(job)
        if job.done.wait(WAITS):
            return self.reply(200, job.answer)
        return self.reply(504, f"Not done after {WAITS} seconds. It may still be running.")

    def reply(self, status, text):
        body = text.encode("utf-8", "replace")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        """The program's own log stays as it is."""


def listen():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Asked)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    # The key is nothing to keep with a project.
    (HERE / ".gitignore").write_text("*\n", encoding="utf-8")
    (HERE / "header").write_text(f"X-Phoenix-Live: {key}", encoding="utf-8")
    (HERE / "address").write_text(
        f"http://127.0.0.1:{server.server_address[1]}/", encoding="utf-8"
    )
    return server


def in_blender(bpy):
    @contextlib.contextmanager
    def one_step():
        try:
            yield
        finally:
            # So that the user can take it back as one step, also one that
            # failed half way.
            with contextlib.suppress(Exception):
                bpy.ops.ed.undo_push(message="Phoenix")

    def look():
        next_job(one_step)
        return BETWEEN_LOOKS

    bpy.app.timers.register(look, persistent=True)


def in_unreal(unreal):
    unreal.register_slate_post_tick_callback(
        lambda _seconds: next_job(lambda: unreal.ScopedEditorTransaction("Phoenix"))
    )


def start():
    try:
        import bpy
    except ImportError:
        import unreal

        in_unreal(unreal)
    else:
        if bpy.app.background:
            raise SystemExit("Without a window Blender runs a script by itself: use --python.")
        in_blender(bpy)
    listen()
    print("Phoenix can work here now.")


# Unreal imports this file, Blender runs it.
if __name__ in ("__main__", "live"):
    start()
