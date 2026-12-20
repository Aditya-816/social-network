# Contributing

Start with the [two-tab exercise](README.md#run-it). If a step fails, open an issue with your operating system, Node version, database choice, steps, expected result and actual result. Remove connection strings and personal data. Follow [Security](SECURITY.md) for sensitive reports.

For a change, branch from main, run `npm ci`, then `npm test`. Add a regression test for a bug fix. For browser changes, try the two-tab exercise at phone and desktop widths. Describe what you tested and any remaining limitations in your pull request.

The HTTP handlers live in server.js, the database adapters in store.js and the browser code in public/. Keep SQL values parameterized and render user text with textContent.

## Try a first contribution

- [Add a test for multiple matching replies](https://github.com/Aditya-816/social-network/issues/3) if you are comfortable with JavaScript assertions.
- [Keep unsent drafts separate](https://github.com/Aditya-816/social-network/issues/4) if you want to work on browser state.

Check whether the issue is still open before starting. Describe the behavior you reproduced and how you verified your change. To run the browser tests, install Google Chrome and run the following after npm ci.

```sh
npm run demo
npm run browser
```

The first command builds a static copy in dist/. The second runs Playwright against the offline and static demos. CI also runs the database tests against a disposable MySQL instance.

## Test without writing code

Search for **duplicate**, reply with a made-up name and reload. Check that the sample conversation returns without your reply. Try the same flow using just your keyboard. If a step fails, [report it](https://github.com/Aditya-816/social-network/issues/new?template=bug_report.yml) with your browser, device and the step that failed. GitHub issues are public. Use fictional examples only.
