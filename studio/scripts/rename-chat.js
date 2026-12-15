#!/usr/bin/env node
/**
 * studio/scripts/rename-chat.js
 * Renames the active (or specified) Antigravity conversation via local ConversationService.
 * Usage:
 *   node studio/scripts/rename-chat.js "S14 EP04 — Matrix & Vision Gate"
 *   node studio/scripts/rename-chat.js "S14 EP04 — Matrix & Vision Gate" --tags s14,act2 --pin
 */

const args = process.argv.slice(2)

function parseArgs(argv) {
  const titleParts = []
  let tags = []
  let pinned = null
  let conversationId = process.env.ANTIGRAVITY_CONVERSATION_ID || ''

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--tags' && argv[i + 1]) {
      tags = argv[++i].split(',').map(t => t.trim()).filter(Boolean)
    } else if (arg === '--pin') {
      pinned = true
    } else if (arg === '--unpin') {
      pinned = false
    } else if (arg === '--id' && argv[i + 1]) {
      conversationId = argv[++i].trim()
    } else {
      titleParts.push(arg)
    }
  }

  return {
    title: titleParts.join(' ').trim(),
    tags,
    pinned,
    conversationId
  }
}

async function main() {
  const { title, tags, pinned, conversationId } = parseArgs(args)
  const lsAddress = process.env.ANTIGRAVITY_LS_ADDRESS || ''
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || ''

  if (!title) {
    console.error('Usage: node studio/scripts/rename-chat.js "<Title>" [--tags a,b] [--pin] [--id <convId>]')
    process.exit(1)
  }

  if (!lsAddress || !csrfToken || !conversationId) {
    console.error('[ERROR] Missing Antigravity env vars (ANTIGRAVITY_LS_ADDRESS / ANTIGRAVITY_CSRF_TOKEN / ANTIGRAVITY_CONVERSATION_ID)')
    process.exit(1)
  }

  const annotations = { title }
  if (tags.length > 0) annotations.tags = tags
  if (pinned !== null) annotations.pinned = pinned

  const url = `http://${lsAddress}/product.v1.ConversationService/UpdateConversation`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': csrfToken
    },
    body: JSON.stringify({ conversationId, annotations })
  })

  if (!res.ok) {
    const body = await res.text()
    console.error(`[ERROR] HTTP ${res.status} from ConversationService: ${body}`)
    process.exit(1)
  }

  const data = await res.json()
  const updatedTitle = data?.annotations?.title || data?.conversation?.annotations?.title || title
  console.log(`[RENAMED] "${updatedTitle}" (${conversationId})`)
}

main().catch(err => {
  console.error(`[ERROR] ${err.message}`)
  process.exit(1)
})
