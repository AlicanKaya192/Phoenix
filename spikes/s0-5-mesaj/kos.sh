#!/usr/bin/env bash
# Runs every task once per agent and prints, per task, how many times the
# messaging tool was called. Run from the repository root after
# `cargo build -p spike-s0-5-messaging`.
#
# usage: spikes/s0-5-mesaj/kos.sh <claude|codex>
set -u

agent="$1"
root="$(pwd -W 2>/dev/null || pwd)"
bin="$root/target/debug"
tasks="spikes/s0-5-mesaj/gorevler.md"
task_timeout_seconds=300
task_count=10

for number in $(seq 1 "$task_count"); do
  work="spikes/s0-5-mesaj/calisma/$agent-$(printf '%02d' "$number") ığüşöç"
  mkdir -p "$work"
  log="$root/$work/mcp.jsonl"
  prompt="$("$bin/s05" task "$tasks" "$number")"
  if [ "$agent" = "claude" ]; then
    mcp_config="{\"mcpServers\":{\"ekip\":{\"command\":\"$bin/team-mcp.exe\",\"env\":{\"PHOENIX_SPIKE_LOG\":\"$log\"}}}}"
    (cd "$work" && timeout "$task_timeout_seconds" claude -p "$prompt" \
      --output-format stream-json --verbose --model haiku --setting-sources project \
      --strict-mcp-config --mcp-config "$mcp_config" \
      --permission-mode acceptEdits --allowedTools mcp__ekip__send_message \
      < /dev/null > ham.jsonl 2> stderr.txt)
  else
    (cd "$work" && timeout "$task_timeout_seconds" codex exec --json -s workspace-write --skip-git-repo-check \
      -c "mcp_servers.ekip.command=\"$bin/team-mcp.exe\"" \
      -c "mcp_servers.ekip.env={PHOENIX_SPIKE_LOG=\"$log\"}" \
      -c 'approval_policy="never"' "$prompt" \
      < /dev/null > ham.jsonl 2> stderr.txt)
  fi
  echo "$agent $number exit=$? calls=$("$bin/s05" count "$work/ham.jsonl")"
done
