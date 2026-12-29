# Database lab: conversations and relational queries

Common Room is a local educational prototype. Use fictional messages only. The exercises assume Node.js 24.2 or newer and optionally MySQL 8.4.

## 1. Create a small dataset

Open the [offline demo](../public/index.html) from a downloaded repository, or `npm ci` and `npm start` from a terminal for a persistent SQLite database. Follow the [setup instructions](../README.md#run-it).

For a fresh empty local server, create a post as Mira ("Study group Friday"), reply as Sam ("Bring an example with duplicate rows"), then reply as Lee ("Let's practice joins"). Create an unrelated post as Kim ("Weekend reading").

Search for **duplicate**. The result should show Mira's full thread, including Lee's reply, but not Kim's post. This illustrates that the matching message and returned conversation need not be the same row.

Choose **Export JSON** on Mira's post. Open the downloaded file in a text editor. Identify the root's ID and both replies' parent IDs. The export has the shape:

```json
{
  "version": 1,
  "rows": [
    {"id": 1, "parent_id": null, "author": "Mira", "body": "Study group Friday", "posted_at": "2026-01-01T00:00:00.000Z"},
    {"id": 2, "parent_id": 1, "author": "Sam", "body": "Bring an example with duplicate rows", "posted_at": "2026-01-01T00:01:00.000Z"}
  ]
}
```

IDs and timestamps are examples; actual values depend on the board. Exports include names and message contents, not passwords or database credentials. Share fictional data only.

## 2. Query the persistent data

Stop the server when inspecting SQLite using another tool. Open `board.sqlite` with a SQLite client or connect to your local MySQL database if you used that adapter. The table is named `messages`.

**Exercise A — roots and replies.** Find top-level posts:
```sql
SELECT id, author, body
FROM messages
WHERE parent_id IS NULL
ORDER BY id DESC;
```
Expected: Mira and Kim in the fresh dataset.

**Exercise B — self-join.** Match replies to the original post:
```sql
SELECT p.author AS post_author, r.author AS reply_author, r.body
FROM messages AS p
JOIN messages AS r ON r.parent_id = p.id
ORDER BY r.id;
```
Expected: two rows, one for Sam and one for Lee.

**Exercise C — grouping.** Count replies, including zero:
```sql
SELECT p.id, p.author, COUNT(r.id) AS replies
FROM messages AS p
LEFT JOIN messages AS r ON r.parent_id = p.id
WHERE p.parent_id IS NULL
GROUP BY p.id, p.author
ORDER BY p.id;
```
Expected: Mira has two, Kim has zero.

## 3. Trace the application

- Inspect [store.js](../store.js): the table has a nullable self-referencing foreign key; the adapter uses parameterized SQL.
- Inspect [server.js](../server.js): inputs are validated before new messages are stored.
- Inspect [board.test.js](../board.test.js): tests exercise nested-reply rejection, search and pagination.
- Repeat the same exercises with the other database engine. Compare results and explain why case matching may differ.

## 4. Discussion questions

1. Why is `COUNT(r.id)` better than `COUNT(*)` for the LEFT JOIN exercise?
2. Why should SQL parameters be bound rather than concatenated from user input?
3. Why does a cursor using the last observed ID keep pagination stable when new posts arrive?
4. What authentication or moderation would need to be added before deploying a real shared board?

Found a reproducible discrepancy? [Report it](https://github.com/Aditya-816/social-network/issues/new?template=bug_report.yml) with your engine, steps, expected and observed results. Do not include personal data or credentials.
