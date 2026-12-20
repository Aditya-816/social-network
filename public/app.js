const $ = selector => document.querySelector(selector)
let parent = null
let revision = 0

function compose(post) {
  parent = post?.id ?? null
  $('#prompt').textContent = post ? 'Reply to ' + post.author : 'New post'
  $('#submit').textContent = post ? 'Send reply' : 'Post'
  $('#cancel').hidden = !post
  $('#body').focus()
}

function message(post) {
  const item = document.createElement('article')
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
    reply.onclick = () => compose(post)
    item.append(reply)
  }
  return item
}

async function refresh() {
  const request = ++revision
  try {
    const response = await fetch('/messages')
    if (!response.ok) throw new Error()
    const rows = await response.json()
    if (request !== revision) return
    const posts = new Map()
    for (const row of rows) {
      if (row.parent_id === null) posts.set(row.id, message(row))
    }
    for (const row of rows.reverse()) {
      if (row.parent_id !== null) posts.get(row.parent_id)?.append(message(row))
    }
    $('section').replaceChildren(...posts.values())
    $('[role=status]').textContent = posts.size ? '' : 'No posts yet. Start the conversation above.'
  } catch {
    if (request === revision) $('[role=status]').textContent = 'Could not load posts. Try Refresh.'
  }
}

$('form').onsubmit = async event => {
  event.preventDefault()
  const data = { author: $('#author').value, body: $('#body').value, parent_id: parent }
  $('main').inert = true
  try {
    const response = await fetch('/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    })
    if (!response.ok) {
      $('[role=status]').textContent = await response.json()
      return
    }
    $('#body').value = ''
    compose(null)
    await refresh()
  } catch {
    $('[role=status]').textContent = 'Save unconfirmed. Refresh before trying again.'
  } finally {
    $('main').inert = false
  }
}

$('#cancel').onclick = () => compose(null)
$('#refresh').onclick = refresh
refresh()
