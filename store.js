export async function openStore({ mysql, file = 'board.sqlite' } = {}) {
  let query, close
  if (mysql) {
    const { createPool } = await import('mysql2/promise')
    const options = { uri: mysql }
    if (process.env.MYSQL_PUBLIC_KEY_FILE) {
      const { readFileSync } = await import('node:fs')
      options.serverPublicKey = readFileSync(process.env.MYSQL_PUBLIC_KEY_FILE, 'utf8')
    }
    const pool = createPool(options)
    query = async (sql, args = []) => (await pool.execute(sql, args))[0]
    close = () => pool.end()
  } else {
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(file)
    query = (sql, args = []) => db.prepare(sql).all(...args)
    close = () => db.close()
  }

  const key = mysql ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY'
  try {
    await query(`CREATE TABLE IF NOT EXISTS messages (
      id ${key}, parent_id INT, author VARCHAR(40) NOT NULL,
      body VARCHAR(500) NOT NULL, posted_at VARCHAR(24) NOT NULL,
      FOREIGN KEY (parent_id) REFERENCES messages(id)
    )${mysql ? ' CHARACTER SET utf8mb4' : ''}`)
  } catch (error) {
    await close()
    throw error
  }

  return {
    close,
    list: () => query('SELECT * FROM messages ORDER BY id DESC'),
    async threads(term, before) {
      const filters = ['parent_id IS NULL']
      const args = []
      if (before) {
        filters.push('id < ?')
        args.push(before)
      }
      if (term) {
        filters.push(`id IN (
          SELECT COALESCE(parent_id, id) FROM messages
          WHERE INSTR(LOWER(author), LOWER(?)) > 0 OR INSTR(LOWER(body), LOWER(?)) > 0
        )`)
        args.push(term, term)
      }
      const roots = await query(`SELECT id FROM messages WHERE ${filters.join(' AND ')}
        ORDER BY id DESC LIMIT 11`, args)
      if (!roots.length) return { rows: [], next: null }
      const ids = roots.slice(0, 10).map(row => row.id)
      const slots = ids.map(() => '?').join(',')
      const rows = await query(`SELECT * FROM messages
        WHERE id IN (${slots}) OR parent_id IN (${slots}) ORDER BY id DESC`, [...ids, ...ids])
      return { rows, next: roots.length > 10 ? ids.at(-1) : null }
    },
    async add({ author, body, parent_id = null }) {
      if (parent_id !== null) {
        const rows = await query('SELECT id FROM messages WHERE id = ? AND parent_id IS NULL', [parent_id])
        if (!rows.length) return false
      }
      await query('INSERT INTO messages (author, body, parent_id, posted_at) VALUES (?, ?, ?, ?)',
        [author.trim(), body.trim(), parent_id, new Date().toISOString()])
      return true
    }
  }
}
