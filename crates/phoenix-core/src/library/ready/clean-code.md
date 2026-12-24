---
name: clean-code
description: "Use when you write or change code: how to name things, how small to keep them and what to leave alone."
---
# Clean code

1. Read the code around the change first and write like it: its names, its way of handling errors, its comments.
2. Look for something in the project, the standard library or an installed package that already does the job before you write it.
3. Give every name its meaning. A reader should not have to look up what `d` or `data2` holds.
4. Let a function do one thing. Return early instead of nesting conditions.
5. Do not swallow an error. Say what failed and with which input, and never put a secret in the message.
6. Write a comment for why, not for what. Remove one that is no longer true.
7. Change what the task needs and nothing else. Name other problems you see instead of fixing them on the way.

Before you say it is done: run the project's formatter, its linter and its tests, and report what they said.
