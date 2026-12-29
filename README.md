# Social Network · Common Room

[Try the live demo](https://common-room-aditya-816.finemeadow256.chatgpt.site) · [Report a bug](https://github.com/Aditya-816/social-network/issues/new?template=bug_report.yml) · [Contribute](CONTRIBUTING.md)

Search for **duplicate** to find a study group through a reply. The public demo uses fictional examples and keeps your changes in the current tab until you reload. No signup or installation is required.

A small, local-first community board and hands-on database teaching project. Use the same application with SQLite or MySQL to explore relational self-joins, parameterized queries, cursor pagination and search without a cloud account.

**For learners and educators:** start with the [relational database lab](docs/database-lab.md), which includes SQL exercises, expected results and a portable JSON conversation dataset.

**Local prototype.** Anyone using the board can type any display name. There are no accounts, moderation tools or access controls. Keep it on your computer and use sample data.

![Common Room showing two sample posts and a reply](docs/preview.png)

## Run the demo offline

1. Use **Code → Download ZIP** on GitHub and extract the folder.
2. Open `public/index.html` in your browser. Keep the JavaScript and CSS files beside it.
3. Search for **duplicate** to find a reply inside Mira’s study group post. Reply or create a new post.

This demo runs offline with fictional sample messages. Reloading the page resets it. To keep messages and share them across tabs on the same computer, run the server below.

## Run it

Install Node.js 24.2 or newer. In the project folder, run

```sh
npm ci
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Use this exact address because the server checks the host. Press Ctrl+C in the terminal to stop.

1. Post “Anyone studying databases on Friday?” as Sam.
2. Open a second tab, click **Reply** and respond as Lee.
3. Click **Refresh** in the first tab. Lee's reply should appear below Sam's post.
4. Restart the server. Both messages should still be there.

SQLite stores messages in `board.sqlite` in the working directory. A warning about experimental SQLite support can appear on some Node versions.

## Use MySQL instead

Create an empty local MySQL 8.4 database and a dedicated user with CREATE, REFERENCES, INSERT and SELECT privileges on that database. Set the environment variable `MYSQL_URL` before starting the server. Use the format `mysql://USER:PASSWORD@127.0.0.1:3306/DB_NAME` with URL-encoded credentials. For MySQL password authentication, set `MYSQL_PUBLIC_KEY_FILE` to the path of a trusted copy of the local MySQL server’s `public_key.pem`. Copy it directly from your database installation. Keep credentials out of Git. The app creates its messages table on first start. Switching databases does not copy posts.

## Export a conversation

Select **Export JSON** on a post to download its root and replies, ordered oldest reply first. This works in the offline demo and local server. The versioned JSON contains names, message text, IDs and timestamps; share only fictional data or data you have permission to share. It exports one conversation, not the entire board.

## How it works

- The browser uses `GET /threads` to load up to ten conversations per page. Posts appear newest first, with replies in chronological order.
- `POST /messages` accepts JSON such as `{"author":"Sam","body":"Study group?"}`. To reply, include a numeric `parent_id` pointing to a top-level post.
- Names and messages are trimmed and limited to 40 and 500 UTF-16 code units respectively. The server returns 201 on success, 400 for invalid fields and 404 for an unavailable parent.
- Search with `GET /threads?q=study`. A match in a name, post or reply returns the whole conversation. The response contains `rows` and `next`. Pass the last cursor as `before` with the same search term to fetch older conversations. Stop when `next` is null.
- Search terms are limited to 100 UTF-16 code units. Case matching for non-English text depends on the database. All replies to a selected post load together. The original `GET /messages` endpoint still returns the full board.

## Development

Run `npm test` for isolated SQLite tests. Set `TEST_MYSQL_URL` only for a disposable MySQL database. The optional integration test writes sample messages there.

See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md). The [issue tracker](https://github.com/Aditya-816/social-network/issues) lists current work. Run `npm run demo` to build the static demo in `dist/` and `npm run browser` to test it with Google Chrome.

## License

[MIT](LICENSE) © 2026 Aditya Y Sanglikar.
