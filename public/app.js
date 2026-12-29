const $ = selector => document.querySelector(selector)
let parent = null
let revision = 0
const drafts = new Map()
const draftKey = target => target === null ? 'new' : 'reply-' + target

function compose(post) {
  const draft = $('#body').value
  if (draft.trim()) drafts.set(draftKey(parent), draft)
  else drafts.delete(draftKey(parent))
  parent = post?.id ?? null
  $('#body').value = drafts.get(draftKey(parent)) ?? ''
  $('#prompt').textContent = post ? 'Reply to ' + post.author : 'New post'
  $('#submit').textContent = post ? 'Send reply' : 'Post'
  $('#cancel').hidden = !post
  $('#body').focus()
}

function exportThread(root, replies) {
  const rows = [root, ...replies].map(({ id, parent_id, author, body, posted_at }) =>
    ({ id, parent_id, author, body, posted_at }))
  const blob = new Blob([JSON.stringify({ version: 1, rows }, null, 2) + '\n'],
    { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'common-room-thread-' + root.id + '.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function message(post, replies = []) {
  const item = document.createElement('article')
  item.id = 'message-' + post.id
  const name = document.createElement('strong')
  const date = document.createElement('small')
  const body = document.createElement('p')
  name.textContent = post.author
  date.textContent = new Date(post.posted_at).toLocaleString()
  body.textContent = post.body
  item.append(name, date, body)
  if (post.parent_id === null) {
    const reply = document.createElement('button')
    reply.textContent = 'Reply'
    reply.setAttribute('aria-label', 'Reply to ' + post.author)
    reply.onclick = () => compose(post)
    const actions = document.createElement('div')
    actions.className = 'thread-actions'
    const download = document.createElement('button')
    download.textContent = 'Export JSON'
    download.setAttribute('aria-label', 'Export conversation by ' + post.author + ' as JSON')
    download.title = 'Download this post and its replies, including names and messages'
    download.onclick = () => exportThread(post, replies)
    actions.append(reply, download)
    item.append(actions)
  }
  return item
}

const demo = location.protocol === 'file:' || document.documentElement.hasAttribute('data-demo')
const samples = []
let next = null
if (demo) {
  $('header small').textContent = 'Sample data · resets on reload'
  $('#intro').textContent = 'Try a post or reply with a made-up name. Messages stay in this tab and disappear on reload.'
  function sample(author, body, minutes, parent_id = null) {
    samples.unshift({ id: samples.length + 1, author, body, parent_id,
      posted_at: new Date(Date.now() - minutes * 60000).toISOString() })
  }
  sample('Lee', 'I made a small dataset for SQL practice. Which joins should we cover first?', 90)
  sample('Mira', 'Anyone up for a database study group on Friday? Bring a query you want to debug.', 35)
  sample('Sam', 'Count me in! I can bring an example with duplicate rows.', 12, 2)
}

async function load(term, cursor) {
  if (!demo) {
    const params = new URLSearchParams({ q: term })
    if (cursor) params.set('before', cursor)
    const response = await fetch('/threads?' + params)
    if (!response.ok) throw new Error()
    return response.json()
  }
  const matches = new Set(samples.filter(row =>
    [row.author, row.body].some(value => value.toLowerCase().includes(term.toLowerCase()))
  ).map(row => row.parent_id ?? row.id))
  const roots = samples.filter(row => !row.parent_id && matches.has(row.id) && (!cursor || row.id < cursor))
  const ids = new Set(roots.slice(0, 10).map(row => row.id))
  return { rows: samples.filter(row => ids.has(row.parent_id ?? row.id)),
    next: roots.length > 10 ? roots[9].id : null }
}

async function refresh(cursor = null) {
  const request = ++revision
  const term = $('#search').value.trim()
  $('#more').disabled = true
  try {
    const { rows, next: following } = await load(term, cursor)
    if (request !== revision) return
    next = following
    $('#more').hidden = next === null
    const posts = new Map()
    const replies = new Map()
    for (const row of [...rows].reverse()) {
      if (row.parent_id === null) continue
      if (!replies.has(row.parent_id)) replies.set(row.parent_id, [])
      replies.get(row.parent_id).push(row)
    }
    for (const row of rows) {
      if (row.parent_id !== null) continue
      const children = replies.get(row.id) ?? []
      const article = message(row, children)
      article.append(...children.map(child => message(child)))
      posts.set(row.id, article)
    }
    if (!cursor) $('section').replaceChildren()
    $('section').append(...posts.values())
    $('[role=status]').textContent = posts.size ? '' : term ? 'No matching conversations.' : 'No posts yet. Start the conversation above.'
  } catch {
    if (request === revision) $('[role=status]').textContent = 'Could not load posts. Try Refresh.'
  } finally {
    if (request === revision) $('#more').disabled = false
  }
}

$('form').onsubmit = async event => {
  event.preventDefault()
  const data = { author: $('#author').value, body: $('#body').value, parent_id: parent }
  $('main').inert = true
  try {
    if (demo) {
      if (!data.author.trim() || !data.body.trim()) {
        $('[role=status]').textContent = 'Enter a name and a message.'
        return
      }
      samples.unshift({ ...data, id: samples.length + 1, posted_at: new Date().toISOString() })
    } else {
      const response = await fetch('/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      })
      if (!response.ok) {
        $('[role=status]').textContent = await response.json()
        return
      }
    }
    $('#search').value = ''
    $('#body').value = ''
    compose(null)
    await refresh()
    if (data.parent_id && !$('#message-' + data.parent_id) && !$('[role=status]').textContent) {
      $('[role=status]').textContent = 'Reply saved. Load older posts to see the conversation.'
    }
  } catch {
    $('[role=status]').textContent = 'Save unconfirmed. Refresh before trying again.'
  } finally {
    $('main').inert = false
    $('#body').focus()
  }
}

$('#cancel').onclick = () => compose(null)
$('#refresh').onclick = () => refresh()
$('#more').onclick = () => refresh(next)
$('#search').oninput = () => refresh()
refresh()
