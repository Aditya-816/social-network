import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { openStore } from './store.js'

const assets = new Map([
  ['/', 'index.html', 'text/html'],
  ['/app.js', 'app.js', 'text/javascript'],
  ['/style.css', 'style.css', 'text/css']
].map(([path, file, mime]) => [path, [readFileSync(new URL('./public/' + file, import.meta.url)), mime]]))

function valid(value, limit) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= limit
}

export function board(store) {
  return createServer(async (req, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    function send(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    }

    const host = '127.0.0.1:' + req.socket.localPort
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host)) {
      return send(403, 'Use the local board address.')
    }
    try {
      if (req.method === 'GET' && assets.has(req.url)) {
        const [data, mime] = assets.get(req.url)
        res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' })
        return res.end(data)
      }
      if (req.method === 'GET' && req.url.split('?')[0] === '/threads') {
        const params = new URLSearchParams(req.url.slice('/threads'.length))
        const term = (params.get('q') ?? '').trim()
        const before = params.get('before')
        if (term.length > 100 || (before !== null &&
            (!/^[1-9][0-9]*$/.test(before) || !Number.isSafeInteger(Number(before))))) {
          return send(400, 'Invalid search or cursor.')
        }
        return send(200, await store.threads(term, Number(before)))
      }
      if (req.url !== '/messages') return send(404, 'Unknown route.')
      if (req.method === 'GET') return send(200, await store.list())
      if (req.method !== 'POST') return send(405, 'Use GET or POST.')
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
        return send(415, 'Expected JSON.')
      }
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 8192) return send(413, 'Request too large.')
        chunks.push(chunk)
      }
      let data
      try {
        data = JSON.parse(Buffer.concat(chunks).toString())
      } catch {
        return send(400, 'Invalid JSON.')
      }
      const { author, body, parent_id } = data ?? {}
      if (!valid(author, 40) || !valid(body, 500) ||
          (parent_id != null && (!Number.isSafeInteger(parent_id) || parent_id < 1))) {
        return send(400, 'Check your name, message and reply target.')
      }
      if (!await store.add({ author, body, parent_id })) return send(404, 'Post unavailable.')
      send(201, 'Saved.')
    } catch {
      send(500, 'Database unavailable.')
    }
  })
}

if (import.meta.main) {
  const store = await openStore({ mysql: process.env.MYSQL_URL })
  const server = board(store)
  server.listen(3000, '127.0.0.1', () => console.log('Open http://127.0.0.1:3000'))
  process.once('SIGINT', () => server.close(() => store.close()))
}
