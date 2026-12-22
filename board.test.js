import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { openStore } from './store.js'
import { board } from './server.js'

async function setup(t, mysql) {
  const store = await openStore({ file: ':memory:', mysql })
  const server = board(store).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await store.close()
  })
  const base = 'http://127.0.0.1:' + server.address().port
  return {
    get: (path = '/messages') => fetch(base + path),
    post: (data, headers = {}) => fetch(base + '/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data)
    })
  }
}

const first = { author: '  Sam  ', body: "What's new? 🌱" }

async function conversation(t, mysql) {
  const { get, post } = await setup(t, mysql)
  assert.equal((await post(first)).status, 201)
  const [root] = await (await get()).json()
  assert.equal(root.author, 'Sam')
  assert.equal(root.body, first.body)
  assert.equal((await post({ ...first, parent_id: root.id })).status, 201)
  const [reply] = await (await get()).json()
  assert.equal(reply.parent_id, root.id)
  assert.equal((await post({ ...first, parent_id: reply.id })).status, 404)
}

test('posts and one level of replies', t => conversation(t))
if (process.env.TEST_MYSQL_URL) {
  test('MySQL conversation', t => conversation(t, process.env.TEST_MYSQL_URL))
}

test('invalid posts leave the board empty', async t => {
  const { get, post } = await setup(t)
  for (const data of [null, {}, { ...first, author: ' ' }, { ...first, body: 'x'.repeat(501) },
    { ...first, parent_id: '1' }]) {
    assert.equal((await post(data)).status, 400)
  }
  assert.equal((await post({ ...first, parent_id: 99 })).status, 404)
  assert.equal((await post({ ...first, body: 'x'.repeat(9000) })).status, 413)
  assert.deepEqual(await (await get()).json(), [])
})

test('only local JSON writes and explicit web assets are allowed', async t => {
  const { get, post } = await setup(t)
  assert.equal((await post(first, { Origin: 'https://example.org' })).status, 403)
  assert.equal((await post(first, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await get('/board.sqlite')).status, 404)
  assert.match(await (await get('/')).text(), /Community board/)
})

async function pages(t, mysql) {
  const { get, post } = await setup(t, mysql)
  const token = 'page-' + Date.now()
  for (let i = 0; i < 11; i++) {
    assert.equal((await post({ author: token, body: 'Note ' + i })).status, 201)
  }
  const path = '/threads?q=' + token
  const page = await (await get(path)).json()
  assert.equal(page.rows.length, 10)
  const target = page.rows[0].id
  await post({ author: 'Lee', body: token + '%match', parent_id: target })
  const result = await (await get(path + '%25MATCH')).json()
  assert.deepEqual(result.rows.map(row => row.parent_id), [target, null])
  await post({ author: token, body: 'New arrival' })
  const end = await (await get(path + '&before=' + page.next)).json()
  assert.deepEqual(end.rows.map(row => row.body), ['Note 0'])
  assert.equal(end.next, null)
  assert.equal((await get('/threads?before=-1')).status, 400)
  assert.equal((await get('/threads?q=' + 'x'.repeat(101))).status, 400)

  // Only the two replies match this search; the root uses a different term and
  // is brought back exactly once as the replies' parent.
  const rootBody = token + ' root'
  const echo = token + ' echo'
  const echoPath = '/threads?q=' + encodeURIComponent(echo)
  await post({ author: 'Kim', body: rootBody })
  const [echoRoot] = (await (await get('/threads?q=' + encodeURIComponent(rootBody))).json()).rows
  await post({ author: 'Kim', body: echo, parent_id: echoRoot.id })
  await post({ author: 'Kim', body: echo, parent_id: echoRoot.id })
  const duplicates = await (await get(echoPath)).json()
  assert.equal(duplicates.rows.length, 3)
  assert.equal(new Set(duplicates.rows.map(row => row.id)).size, 3)
  assert.deepEqual(duplicates.rows.filter(row => row.parent_id === null).map(row => row.id), [echoRoot.id])
  assert.deepEqual(duplicates.rows.filter(row => row.parent_id === echoRoot.id).map(row => row.body), [echo, echo])
  assert.equal(duplicates.rows.filter(row => row.body === rootBody).length, 1)
  assert.equal(duplicates.rows.filter(row => row.body.includes('echo')).length, 2)
}

test('search keeps threads together and pagination survives new posts', t => pages(t))
if (process.env.TEST_MYSQL_URL) {
  test('MySQL thread search and pagination', t => pages(t, process.env.TEST_MYSQL_URL))
}
