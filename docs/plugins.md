# Writing a plugin

A plugin is a folder with a file named `phoenix-eklenti.json` in it. It is made of programs of
your own, in any language; none of its code runs inside Phoenix. A plugin can do three things, one
or all of them:

| Part | What it is |
|---|---|
| `events` | A program that hears what happens in the chats, and may write into them |
| `mcp` | An MCP server that gives the agents tools |
| `agent` | An agent of its own that speaks the Agent Client Protocol (ACP) |

## The file

```json
{
  "schema": 1,
  "id": "counter",
  "name": "Counter",
  "version": "1.0.0",
  "publisher": "Your name",
  "description": "One line on what it does.",
  "events": {
    "command": "node",
    "args": ["{folder}/listen.mjs"],
    "kinds": ["turn_finished"],
    "text": false,
    "write": false
  },
  "mcp": { "command": "node", "args": ["{folder}/server.mjs"] },
  "agent": { "command": "node", "args": ["{folder}/agent.mjs"] },
  "sites": ["api.example.com"],
  "secrets": ["EXAMPLE_KEY"]
}
```

- `schema`, `id`, `name` and `version` are required, and at least one of `events`, `mcp` and
  `agent`. A field Phoenix does not know is refused, so a spelling mistake never goes unnoticed.
- `id` takes letters, digits, `-` and `_`, and does not begin with `phoenix`. Your tools are called
  `mcp__<id>__<tool>`.
- `command` is a file of the folder, or a program on `PATH`. `{folder}` stands for the folder where
  Phoenix keeps its copy.
- `secrets` are names of environment variables. The user types the values into Phoenix; they stay in
  the system's credential store and are given to your programs only. Never write a key into the file.
- `sites` tells the user where you go on the internet. Phoenix cannot check it and says so.

## Hearing events

Phoenix starts the program of `events` and writes one JSON object per line to its standard input:

```json
{"type":"turn_finished","session":"<chat id>","at_ms":1798300000000}
```

`kinds` picks from `session_started`, `turn_started`, `waiting_for_you`, `turn_finished`,
`turn_failed` and `session_ended`. No text is among them. With `"text": true`, and once the user has
allowed it, what is said comes too:

```json
{"type":"said","session":"<chat id>","at_ms":1798300000000,"from":"agent","text":"..."}
```

With `"write": true`, and once the user has allowed it, a line on your standard output writes into a
chat:

```json
{"type":"send","session":"<chat id>","text":"The build is green."}
```

The message begins with your plugin's id, and the agent is told that the user did not write it. More
than 60 messages in an hour stop the program. Any other line is ignored; do not print keys.

The program ends when its input closes.

## Giving tools

`mcp` is an ordinary MCP server over standard input and output. Every call goes through Phoenix's
permissions: the user is asked as for any other tool.

## Bringing an agent

`agent` is any program that speaks ACP over standard input and output. It is started in the
project's folder. In the model menu it stands under "Plugin agent" by your plugin's name.

- Ask with `session/request_permission` before you change a file or run a command, and offer an
  option of the kind `allow_once`; Phoenix answers with no other yes.
- For a command, send `"kind": "execute"` and the command itself as `rawInput.command`. For a change
  to one file, send a `diff` as the content. The user then sees exactly what will happen.
- Set `agentCapabilities.loadSession` and answer `session/load`, or a chat cannot go on after your
  program has ended.
- Phoenix reads no file and runs no command in your place, and gives you no MCP servers.

Because nothing can make a program ask, Phoenix tells the user that such an agent may act unasked.
It does not run in a chat without a project, in a scheduled task, or where each command has to wait
for a yes.

## Trying it

Settings, Plugins, "Install from folder". Phoenix copies the folder without `.git` and shows what
the plugin wants; it comes switched off. Once a file of the copy changes, the plugin no longer
starts, so install the folder again after each change. A folder can have up to 20,000 files and
500 MB, and no links.
