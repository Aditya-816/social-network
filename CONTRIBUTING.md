# Contributing

Start with the [two-tab exercise](README.md#run-it). If a step fails, open an issue with your operating system, Node version, database choice, steps, expected result and actual result. Remove connection strings and personal data. Follow [Security](SECURITY.md) for sensitive reports.

For a change, branch from main, run `npm ci`, then `npm test`. Add a regression test for a bug fix. For browser changes, try the two-tab exercise at phone and desktop widths. Describe what you tested and any remaining limitations in your pull request.

The HTTP handlers live in server.js, the database adapters in store.js and the browser code in public/. Keep SQL values parameterized and render user text with textContent.
