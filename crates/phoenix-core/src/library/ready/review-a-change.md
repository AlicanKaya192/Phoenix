---
name: review-a-change
description: "Use when you are asked to review a change, a branch or a file: look for what breaks, and prove it."
---
# Review a change

Go through the change several times, each time with one question:

1. Does it do what was asked, all of it and nothing more?
2. Which input breaks it? Try nothing, very much, wrong types, two at once, a failure halfway.
3. Can it be misused? Look at where outside input arrives, at secrets, at paths and at commands put together from text.
4. Who else uses what was changed, and does it still hold for them?
5. Would the tests notice if it broke?

Report each finding with the file and line, what goes wrong and with which input, and how serious it is. Put the most serious first. Say which findings you confirmed by running something and which you only suspect. If you found nothing, say what you looked at.

Do not change the code unless you are asked to.
