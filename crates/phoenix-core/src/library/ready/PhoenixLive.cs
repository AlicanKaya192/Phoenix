// Lets an agent work in the Unity Editor that has this project open.
//
// It takes one short command by HTTP and does it on the Editor's main thread.
// It listens on this computer only and answers nobody without the key, which
// is a new one each time the Editor starts and stands in the file `header` in
// the project's Temp/PhoenixLive. Keep this file in a folder named Editor: it
// is then in no game that is built. Delete it when the work is done.

using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using UnityEditor;
using UnityEditor.Compilation;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Phoenix
{
    public static class PhoenixLive
    {
        const string Folder = "Temp/PhoenixLive";
        const string KeptKey = "phoenix.live.key";
        const string KeptPort = "phoenix.live.port";
        const string KeptLog = "phoenix.live.log";
        const int Largest = 4096;
        const int LongestLog = 20000;
        const int WaitsMs = 300000;
        const string Known =
            "state | refresh | log | run Class.Method | menu Path/Of/Item | play | stop | save | picture file.png";

        sealed class Job
        {
            public string Command;
            public string Answer = "";
            public readonly ManualResetEvent Done = new ManualResetEvent(false);
        }

        static readonly Queue<Job> Jobs = new Queue<Job>();
        static readonly StringBuilder Log = new StringBuilder();
        static TcpListener listener;
        static string key;

        [InitializeOnLoadMethod]
        static void Start()
        {
            // Without a window Unity runs a method by itself: use -executeMethod.
            if (Application.isBatchMode)
            {
                return;
            }
            // The scripts are loaded anew after each change; the key outlives that.
            key = SessionState.GetString(KeptKey, "");
            if (key == "")
            {
                key = NewKey();
                SessionState.SetString(KeptKey, key);
            }
            Log.Length = 0;
            Log.Append(SessionState.GetString(KeptLog, ""));
            Application.logMessageReceivedThreaded += Heard;
            CompilationPipeline.assemblyCompilationFinished += Compiled;
            EditorApplication.update += NextJob;
            AssemblyReloadEvents.beforeAssemblyReload += Stop;
            Listen(SessionState.GetInt(KeptPort, 0));
        }

        static string NewKey()
        {
            var bytes = new byte[32];
            using (var random = RandomNumberGenerator.Create())
            {
                random.GetBytes(bytes);
            }
            return BitConverter.ToString(bytes).Replace("-", "");
        }

        static void Listen(int port)
        {
            listener = new TcpListener(IPAddress.Loopback, port);
            try
            {
                listener.Start();
            }
            catch (SocketException)
            {
                // Another program has taken the port meanwhile.
                listener = new TcpListener(IPAddress.Loopback, 0);
                listener.Start();
            }
            port = ((IPEndPoint)listener.LocalEndpoint).Port;
            SessionState.SetInt(KeptPort, port);
            Directory.CreateDirectory(Folder);
            File.WriteAllText(Folder + "/header", "X-Phoenix-Live: " + key);
            File.WriteAllText(Folder + "/address", "http://127.0.0.1:" + port + "/");
            var mine = listener;
            new Thread(() => Accept(mine)) { IsBackground = true }.Start();
        }

        static void Stop()
        {
            lock (Log)
            {
                SessionState.SetString(KeptLog, Log.ToString());
            }
            Application.logMessageReceivedThreaded -= Heard;
            CompilationPipeline.assemblyCompilationFinished -= Compiled;
            EditorApplication.update -= NextJob;
            AssemblyReloadEvents.beforeAssemblyReload -= Stop;
            listener.Stop();
        }

        static void Accept(TcpListener from)
        {
            while (true)
            {
                TcpClient client;
                try
                {
                    client = from.AcceptTcpClient();
                }
                catch (Exception)
                {
                    // The scripts are about to be loaded anew.
                    return;
                }
                new Thread(() => Serve(client)) { IsBackground = true }.Start();
            }
        }

        static void Serve(TcpClient client)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 10000;
                    var stream = client.GetStream();
                    var answer = Answer(stream);
                    var body = Encoding.UTF8.GetBytes(answer.Value + "\n");
                    var head = "HTTP/1.1 " + answer.Key + "\r\nContent-Type: text/plain; charset=utf-8\r\n"
                        + "Content-Length: " + body.Length + "\r\nConnection: close\r\n\r\n";
                    var bytes = Encoding.ASCII.GetBytes(head);
                    stream.Write(bytes, 0, bytes.Length);
                    stream.Write(body, 0, body.Length);
                }
                catch (IOException)
                {
                    // Whoever asked is gone.
                }
            }
        }

        static KeyValuePair<string, string> Reply(string status, string text)
        {
            return new KeyValuePair<string, string>(status, text);
        }

        static KeyValuePair<string, string> Answer(Stream stream)
        {
            var given = "";
            var length = 0;
            var isPost = ReadLine(stream).StartsWith("POST ", StringComparison.Ordinal);
            for (var line = ReadLine(stream); line != ""; line = ReadLine(stream))
            {
                var at = line.IndexOf(':');
                var name = at < 0 ? "" : line.Substring(0, at).Trim().ToLowerInvariant();
                var value = line.Substring(at + 1).Trim();
                if (name == "x-phoenix-live")
                {
                    given = value;
                }
                else if (name == "content-length" && !int.TryParse(value, out length))
                {
                    length = 0;
                }
            }
            if (!isPost || !IsKey(given))
            {
                return Reply("403 Forbidden", "The key is missing or from an earlier start.");
            }
            if (length <= 0 || length > Largest)
            {
                return Reply("400 Bad Request", "Send one of: " + Known);
            }
            var body = new byte[length];
            for (var read = 0; read < length;)
            {
                var more = stream.Read(body, read, length - read);
                if (more == 0)
                {
                    return Reply("400 Bad Request", "The command did not come whole.");
                }
                read += more;
            }
            var job = new Job { Command = Encoding.UTF8.GetString(body).Trim() };
            lock (Jobs)
            {
                Jobs.Enqueue(job);
            }
            return job.Done.WaitOne(WaitsMs)
                ? Reply("200 OK", job.Answer)
                : Reply("504 Gateway Timeout", "Not done yet. It may still be running.");
        }

        static string ReadLine(Stream stream)
        {
            var line = new StringBuilder();
            for (var next = stream.ReadByte(); next >= 0 && next != '\n'; next = stream.ReadByte())
            {
                if (line.Length > Largest)
                {
                    throw new IOException("the line is too long");
                }
                line.Append((char)next);
            }
            return line.ToString().TrimEnd('\r');
        }

        static bool IsKey(string given)
        {
            var differs = given.Length ^ key.Length;
            for (var at = 0; at < given.Length && at < key.Length; at++)
            {
                differs |= given[at] ^ key[at];
            }
            return differs == 0;
        }

        static void Heard(string text, string trace, LogType type)
        {
            Note(type + ": " + text + (type == LogType.Exception ? "\n" + trace : ""));
        }

        static void Compiled(string assembly, CompilerMessage[] messages)
        {
            foreach (var one in messages)
            {
                if (one.type == CompilerMessageType.Error)
                {
                    Note("Compiler: " + one.message);
                }
            }
        }

        static void Note(string line)
        {
            lock (Log)
            {
                Log.Append(line).Append('\n');
                if (Log.Length > LongestLog)
                {
                    Log.Remove(0, Log.Length - LongestLog);
                }
            }
        }

        static string TakeLog()
        {
            lock (Log)
            {
                var all = Log.ToString();
                Log.Length = 0;
                return all;
            }
        }

        static void NextJob()
        {
            Job job;
            lock (Jobs)
            {
                if (Jobs.Count == 0)
                {
                    return;
                }
                job = Jobs.Dequeue();
            }
            try
            {
                job.Answer = "OK\n" + Do(job.Command);
            }
            catch (Exception problem)
            {
                var cause = problem is TargetInvocationException && problem.InnerException != null
                    ? problem.InnerException
                    : problem;
                job.Answer = "FAILED\n" + cause;
            }
            job.Done.Set();
        }

        static string Do(string command)
        {
            var at = command.IndexOf(' ');
            var what = at < 0 ? command : command.Substring(0, at);
            var with = at < 0 ? "" : command.Substring(at + 1).Trim();
            switch (what)
            {
                case "state":
                    return "compiling: " + EditorApplication.isCompiling
                        + "\ncompiler errors: " + EditorUtility.scriptCompilationFailed
                        + "\nplaying: " + EditorApplication.isPlaying
                        + "\nscene: " + EditorSceneManager.GetActiveScene().path
                        + "\nUnity: " + Application.unityVersion;
                case "refresh":
                    AssetDatabase.Refresh();
                    return "Changed scripts are being compiled now. Ask for state until compiling is False, then for log.";
                case "log":
                    return TakeLog();
                case "run":
                    return Run(with);
                case "menu":
                    if (!EditorApplication.ExecuteMenuItem(with))
                    {
                        throw new ArgumentException("There is no menu item " + with);
                    }
                    return "";
                case "play":
                    EditorApplication.isPlaying = true;
                    return "";
                case "stop":
                    EditorApplication.isPlaying = false;
                    return "";
                case "save":
                    if (EditorSceneManager.GetActiveScene().path == "")
                    {
                        // Unity would ask for a name in a window and wait there.
                        throw new InvalidOperationException(
                            "The scene has no file yet. Save it with EditorSceneManager.SaveScene(scene, path).");
                    }
                    AssetDatabase.SaveAssets();
                    return EditorSceneManager.SaveOpenScenes() ? "" : "A scene was not saved.";
                case "picture":
                    ScreenCapture.CaptureScreenshot(with);
                    return "The picture of the Game view is written after the next frame.";
                default:
                    throw new ArgumentException("Send one of: " + Known);
            }
        }

        static string Run(string path)
        {
            var at = path.LastIndexOf('.');
            var type = at < 0 ? null : TypeOf(path.Substring(0, at));
            var method = type == null
                ? null
                : type.GetMethod(
                    path.Substring(at + 1),
                    BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic,
                    null,
                    Type.EmptyTypes,
                    null);
            if (method == null)
            {
                throw new ArgumentException("There is no static method without arguments called " + path);
            }
            var gave = method.Invoke(null, null);
            return gave == null ? "" : gave.ToString();
        }

        static Type TypeOf(string name)
        {
            foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
            {
                var type = assembly.GetType(name);
                if (type != null)
                {
                    return type;
                }
            }
            return null;
        }
    }
}
