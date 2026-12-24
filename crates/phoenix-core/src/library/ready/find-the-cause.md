---
name: find-the-cause
description: "Use when something fails, crashes or behaves oddly: find the cause before you change anything."
---
# Find the cause

1. Make it happen again, with the fewest steps. Write the steps down.
2. Read the whole message and the whole trace. Note the first thing that went wrong, not the last.
3. Ask what changed: the last commits, the settings, the versions, the data.
4. Say what you believe the cause is and what you would see if that were true. Then look.
5. Change one thing at a time. Undo what did not help.
6. Fix the cause where it is, not where it shows. Check every other caller of what you change.
7. Add a test that fails without the fix.

After three guesses that were wrong, stop and tell the user what you know, what you ruled out and what you would look at next.
