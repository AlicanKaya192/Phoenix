---
name: tests-first
description: "Use before you add a feature or fix a bug: write a failing test, then the code that makes it pass."
---
# Tests first

1. Write one test for one behaviour. Its name says what should happen.
2. Run it and see it fail. The failure must be the missing behaviour, not a typing mistake. A test that passes at once tests something that was there already.
3. Write the least code that makes it pass.
4. Run all the tests, not only the new one.
5. Tidy the code while the tests stay green.

For a bug, the first test repeats the bug.

- Work out the expected value by hand or from a document, never with the code under test.
- Test the edges on their own: nothing, one, very many, wrong input, a failure on the way.
- Use the real thing. Replace only what you cannot have in a test, such as another service or the clock.
- For a test that matters, break the code on purpose once and see the test fail.
