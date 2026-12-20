# Social Network · Common Room

A local community board built with Node.js. Try a conversation in two browser tabs, or use the project to learn how replies reference a post in a relational database.

**Local prototype.** Anyone using the board can type any display name. There are no accounts, moderation tools or access controls. Keep it on your computer and use sample data.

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

## How it works

- The browser requests the feed with `GET /messages`. Posts appear newest first, with replies in chronological order.
- `POST /messages` accepts JSON such as `{"author":"Sam","body":"Study group?"}`. To reply, include a numeric `parent_id` pointing to a top-level post.
- Names and messages are trimmed and limited to 40 and 500 UTF-16 code units respectively. The server returns 201 on success, 400 for invalid fields and 404 for an unavailable parent.
- The entire feed loads at once. This version is intended for small experiments.

## Development

Run `npm test` for isolated SQLite tests. Set `TEST_MYSQL_URL` only for a disposable MySQL database. The optional integration test writes sample messages there.

See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md). Next priorities are bounded feed queries and verified identities before any shared deployment.
