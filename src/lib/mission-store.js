// Only public mission text and exact mutation intents enter this journal.
// Identity credentials are owned by the in-memory auth client.
export const MISSION_META = 'os3-concierge.missions.identity.v1'
export const MISSION_PREFIX = 'os3-concierge.missions.v1.'
export const MISSION_STATES = ['queued', 'dialing', 'speaking', 'waiting', 'needs_input', 'completed', 'failed', 'canceling', 'canceled']
export const terminalMission = (m) => ['completed', 'failed', 'canceled'].includes(m.state)
const object = (x) => x && typeof x === 'object' && !Array.isArray(x)
const clone = (x) => JSON.parse(JSON.stringify(x))
const sameRequest = (a, b, ignoreRequestedAt = false) => {
  const stable = (value) => {
    const copy = clone(value)
    if (ignoreRequestedAt && object(copy.context)) delete copy.context.requestedAt
    return JSON.stringify(copy)
  }
  return stable(a) === stable(b)
}
const empty = () => ({ v: 1, draft: '', context: {}, contextAt: 0, pending: [], missions: [], replies: {} })
const identifier = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(s)
export const missionKey = (account) => {
  if (!identifier(account)) throw new Error('Sign in to the account for this request.')
  return MISSION_PREFIX + account
}

function read(storage, key, fallback) {
  try { return storage.getItem(key) ? JSON.parse(storage.getItem(key)) : fallback() }
  catch { throw new Error('Saved Concierge data could not be read. It has been preserved.') }
}
function write(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)) }
  catch { throw new Error('Could not save on this device. No new request was sent; earlier requests remain saved.') }
}
async function locked(key, action) {
  if (!globalThis.navigator?.locks?.request) throw new Error('This browser cannot safely save requests across tabs. Open Concierge over HTTPS; saved results remain readable.')
  return navigator.locks.request(key, { mode: 'exclusive' }, async () => action())
}
export function readIdentity(storage) {
  const value = read(storage, MISSION_META, () => ({ accountId: null, label: '', draft: '' }))
  if (!object(value) || (value.accountId !== null && !identifier(value.accountId)) || typeof value.draft !== 'string') throw new Error('Saved account information could not be read. It has been preserved.')
  return value
}
export function readJournal(storage, account) {
  const value = read(storage, missionKey(account), empty)
  if (value.v !== 1 || typeof value.draft !== 'string' || !object(value.context) || !object(value.replies) || !Array.isArray(value.pending) || !Array.isArray(value.missions)) throw new Error('Saved Concierge requests could not be read. They have been preserved.')
  return value
}
export async function changeJournal(storage, account, change) {
  const key = missionKey(account)
  return locked(key, () => {
    const journal = readJournal(storage, account)
    const result = change(journal)
    write(storage, key, journal)
    return result
  })
}
export async function rememberIdentity(storage, identity) {
  missionKey(identity.accountId)
  return locked(MISSION_META, () => {
    const old = readIdentity(storage)
    // The anonymous draft belongs to first sign-in only; never move an
    // existing account's request to a newly selected Google account.
    const firstDraft = old.accountId === null ? old.draft : ''
    const submission = old.submission || null
    if (submission && !submission.accountId) submission.accountId = identity.accountId
    write(storage, MISSION_META, { accountId: identity.accountId, label: String(identity.email || identity.displayName || 'OS3 account'), draft: '', submission })
    return { draft: firstDraft, submission: submission?.accountId === identity.accountId ? submission : null }
  })
}
export async function stageSignInSubmission(storage, request, expectedAccount = readIdentity(storage).accountId) {
  return locked(MISSION_META, () => {
    const old = readIdentity(storage)
    if (old.accountId !== expectedAccount) throw new Error('The selected account changed before saving. Review the prompt in the account you want to use.')
    if (old.submission) {
      if (!sameRequest(old.submission.request, request, true)) throw new Error('The earlier submitted request is still saved. Finish signing in for it first.')
      return old.submission
    }
    const submission = { key: crypto.randomUUID(), request: clone(request), accountId: old.accountId }
    write(storage, MISSION_META, { ...old, submission })
    return submission
  })
}
export async function clearSignInSubmission(storage, account, key) {
  return locked(MISSION_META, () => {
    const old = readIdentity(storage)
    if (old.submission?.accountId === account && old.submission.key === key) write(storage, MISSION_META, { ...old, submission: null })
  })
}
export async function saveMissionDraft(storage, account, draft) {
  if (typeof draft !== 'string' || draft.length > 4000) throw new Error('Keep the request within 4,000 characters.')
  if (account) return changeJournal(storage, account, (j) => { j.draft = draft })
  return locked(MISSION_META, () => {
    const old = readIdentity(storage)
    if (old.accountId !== null) throw new Error('The selected account changed. Your text is still in the prompt.')
    write(storage, MISSION_META, { ...old, draft })
  })
}

export function cleanContext(value = {}) {
  const out = {}
  for (const name of ['timezone', 'locale', 'partySize', 'location', 'preferences', 'customer', 'restaurants', 'savedPlaces', 'requestedAt']) {
    if (value[name] !== undefined) out[name] = clone(value[name])
  }
  if (JSON.stringify(out).length > 16000) throw new Error('There is too much saved context for one request. Choose a city or a smaller set of places.')
  return out
}
export function missionRequest(prompt, context = {}, requestedAt = Math.floor(Date.now() / 1000)) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) throw new Error('Enter a request of up to 4,000 characters.')
  if (!Number.isFinite(requestedAt) || requestedAt <= 0) throw new Error('The request time could not be saved.')
  return { prompt: prompt.trim(), context: cleanContext({ ...context, requestedAt }) }
}
export async function queueIntent(storage, account, { path, body, kind, subject = 'new', key = crypto.randomUUID() }) {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(key) || !['create', 'answer', 'cancel'].includes(kind)) throw new Error('Could not create a safe request.')
  const copy = clone(body)
  return changeJournal(storage, account, (j) => {
    const existing = j.pending.find((p) => p.kind === kind && p.subject === subject && !p.rejected)
    if (existing) {
      if (!sameRequest(existing.body, copy, kind === 'create')) throw new Error('An earlier request is still awaiting confirmation. It has been kept with its original instructions.')
      return clone(existing)
    }
    const intent = { key, path, body: copy, kind, subject, attempted: false, createdAt: Date.now() }
    j.pending.push(intent)
    if (kind === 'create' && j.draft.trim() === copy.prompt) j.draft = ''
    return clone(intent)
  })
}
export async function markAttempted(storage, account, key) {
  return changeJournal(storage, account, (j) => {
    const item = j.pending.find((p) => p.key === key)
    if (!item) return null
    item.attempted = true
    return clone(item)
  })
}

const pick = (value, fields) => Object.fromEntries(fields.filter((k) => value?.[k] !== undefined).map((k) => [k, clone(value[k])]))
export function publicMission(value) {
  if (!object(value) || !identifier(value.id) || !Number.isInteger(value.revision) || value.revision < 1 || !MISSION_STATES.includes(value.state) || typeof value.prompt !== 'string' || !Array.isArray(value.destinations) || !Array.isArray(value.needs)) throw new Error('OS3 returned an unreadable mission. The last saved result is kept.')
  const m = pick(value, ['id', 'revision', 'state', 'prompt', 'createdAt', 'updatedAt', 'error', 'discoveryNote', 'authority', 'limits'])
  m.context = cleanContext(value.context)
  m.needs = value.needs.map((n) => pick(n, ['id', 'field', 'question']))
  m.answers = (value.answers || []).map((a) => pick(a, ['questionId', 'answer']))
  const quotes = (entries = []) => entries.map((q) => pick(q, ['role', 't', 'text']))
  const evidence = (entries = []) => entries.map((e) => ({ ...pick(e, ['restaurant', 'source', 'callId', 'updatedAt', 'state', 'merchant']), quotes: quotes(e.quotes) }))
  m.answer = value.answer ? { ...pick(value.answer, ['text', 'generatedAt', 'uncertainty']), evidence: evidence(value.answer.evidence) } : null
  m.destinations = value.destinations.map((p) => ({
    ...pick(p, ['id', 'name', 'phone', 'locale', 'source', 'status']),
    attempts: (p.attempts || []).map((a) => ({ ...pick(a, ['createdAt']), call: a.call ? {
      ...pick(a.call, ['callId', 'state', 'merchant', 'summary', 'failure', 'updatedAt', 'reconciling']), evidence: quotes(a.call.evidence),
    } : null })),
  }))
  return m
}
function mergeSnapshot(j, value) {
  const m = publicMission(value)
  const old = j.missions.find((x) => x.id === m.id)
  if (old && old.revision >= m.revision) return
  const history = old?.history || []
  // Retain prior evidence, questions and outcomes instead of silently
  // replacing them when a later revision has less information.
  if (old) {
    const previous = { ...old }; delete previous.history
    history.push(previous)
  }
  const saved = { ...m, history }
  if (old) j.missions[j.missions.indexOf(old)] = saved
  else j.missions.push(saved)
  if (m.createdAt >= j.contextAt && Object.keys(m.context).length) {
    j.context = m.context
    j.contextAt = m.createdAt
  }
}
export async function saveSnapshots(storage, account, snapshots) {
  return changeJournal(storage, account, (j) => { snapshots.forEach((m) => mergeSnapshot(j, m)) })
}
export async function settleIntent(storage, account, key, snapshot) {
  return changeJournal(storage, account, (j) => {
    mergeSnapshot(j, snapshot)
    j.pending = j.pending.filter((p) => p.key !== key)
  })
}

const URL_TOKEN_RE = /https?:\/\/\S+/gi
const VENUE_SUFFIX_RE = /\b(?:bar|bars|bistro|bakery|bakehouse|brewery|brasserie|burger|burgers|cafe|café|canteen|club|coffee|deli|delicatessen|diner|eatery|exchange|gallery|garden|gardens|grill|hostel|hotel|house|inn|institute|joint|kitchen|lab|library|lounge|market|museum|park|pizzeria|place|pub|ramen|restaurant|roasters|roastery|room|saloon|shop|shoppe|soup|spot|steakhouse|store|studio|sushi|tacos|taqueria|tavern|tea|teahouse|theater|theatre|wine|winery)$/i
const REQUEST_DETAIL_RE = /\b(?:for\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|us|me|dinner|lunch|brunch|breakfast|tonight|tomorrow|today|this\s+(?:evening|weekend|week)|next\s+\w+|monday|tuesday|wednesday|thursday|friday|saturday|sunday|a\s+table|tables?|seats?|reservations?)|a\s+table|tables?|reservations?|availab(?:le|ility)|sold\s+out|near\s+me|tonight|tomorrow|walk[- ]?ins?|vegetarian|vegan|gluten[- ]?free|allerg(?:y|ies)|report\s+back|and\s+(?:ask|check|book|reserve|report|see|tell)|if\s+they|whether\s+they|are\s+open|is\s+open|open\s+(?:now|tonight|tomorrow|late|today))\b/i

export function isMissionPrompt(text) {
  if (typeof text !== 'string') return false
  const trimmed = text.trim()
  if (!trimmed || /^https?:\/\/\S+$/i.test(trimmed)) return false

  // Multi-line place lists (bullets, URL stacks, short names) stay on bulk capture.
  const lines = trimmed.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length > 1) {
    const looksLikeList = lines.every((line) =>
      /^[-*•·▪◦‣~»>]+\s+|^\d+\s*[.)]\s+|^https?:\/\/\S+$/i.test(line)
      || (line.length <= 60 && !/[?？]/.test(line.replace(URL_TOKEN_RE, '')) && !REQUEST_DETAIL_RE.test(line))
    )
    if (looksLikeList) return false
  }

  // Strip URLs so query strings (?q=...) or path segments never trigger Concierge routing.
  const plain = trimmed.replace(URL_TOKEN_RE, ' ').replace(/\s+/g, ' ').trim()
  if (!plain) return false
  if (/[?？]/.test(plain)) return true

  // Explicit conversational/modal request openers.
  if (/^(?:can|could|would|will)\s+you\s+(?:call|phone|ring|telephone|book|reserve|find|ask|check|research|recommend|get|see|help)\b/i.test(plain)) return true
  if (/^(?:help\s+me|i\s+need(?:\s+you)?\s+to|i(?:'d|\s+would)\s+like(?:\s+you)?\s+to)\s+(?:call|phone|ring|telephone|book|reserve|find|ask|check|research|recommend)\b/i.test(plain)) return true
  if (/^(?:i\s+need|i\s+want|looking\s+for)\s+(?:a\s+|an\s+|some\s+)?(?:table|tables|reservation|reservations|dinner|lunch|brunch|breakfast|restaurant|restaurants|place\s+to\s+eat|places\s+to\s+eat|food|somewhere)\b/i.test(plain)) return true

  const body = plain.replace(/^(?:please|pls)[,\s]+/i, '')

  // Booking / reserving: require clear booking phrasing, not place names like "Book Club Bar" or "Reserve Wine Bar".
  if (/^(?:book|reserve)\b/i.test(body)) {
    if (/^(?:book|reserve)\s+(?:(?:a|an|the|my|our|one|\d+)\s+(?:table|seat|spot|room|reservation)|tables|seats|spots|rooms|reservations|dinner|lunch|brunch|breakfast|somewhere|for\b|at\b|us\b|me\b)/i.test(body)) return true
    return REQUEST_DETAIL_RE.test(body)
  }

  // Finding: require request object/qualifier, not place names like "Find Me Coffee".
  if (/^find\b/i.test(body)) {
    if (/^find\s+out\b/i.test(body)) return true
    if (/^find\s+(?:(?:me|us)\s+)?(?:a|an|the|some|good|great|best|cheap|quiet|nearby|open|available|vegetarian|vegan|gluten[- ]?free|halal|kosher|\d+|one|two|three|four|five|dinner|lunch|brunch|breakfast|food|restaurants?|places?\s+to|spots?\s+to|somewhere|tables?|reservations?)\b/i.test(body)) return true
    return REQUEST_DETAIL_RE.test(body)
  }

  // Checking: require question/availability phrasing, not place names like "Check In Cafe" or "Check Point Charlie".
  if (/^check\b/i.test(body)) {
    if (/^check\s+(?:if|whether|for|with|on|availability|available|hours|opening|open|tables?|seats?|reservations?|wait|menu|options|dietary|vegetarian|vegan|gluten|allerg|sold\s+out|prices?|cost|out\s+if|out\s+whether)\b/i.test(body)) return true
    return REQUEST_DETAIL_RE.test(body)
  }

  // Asking: require question/request phrasing, not place names like "Ask Italian" or "Ask for Luigi".
  if (/^ask\b/i.test(body)) {
    if (/^ask\s+(?:if|whether|about|the\s+restaurant|restaurants?|them|concierge|for\s+(?:a\s+table|tables|seats?|reservations?|availability))\b/i.test(body)) return true
    return REQUEST_DETAIL_RE.test(body) || /\b(?:if|whether|about)\b/i.test(body)
  }

  // Calling / phoning: route real call directives ("Call the restaurants", "Ring BAR DESY"),
  // while preserving venue names like "Call Your Mother Deli", "Ring Road Cafe", "Telephone Bar".
  if (/^(?:call|phone|ring|telephone)\b/i.test(body)) {
    const words = body.split(/\s+/)
    if (words.length < 2) return false
    if (REQUEST_DETAIL_RE.test(body)) return true
    if (/^(?:call|phone|ring|telephone)\s+(?:the\s+restaurants?|a\s+restaurant|restaurants?|\d+|two|three|four|five|about|for|to)\b/i.test(body)) return true
    if (words.length <= 5 && VENUE_SUFFIX_RE.test(body)) return false
    if (/^(?:call|phone|ring|telephone)\s+(?:me|your|my|it|back|out|in|up|off|box|center|centre|road|street|way|lane)\b/i.test(body)) return false
    return true
  }

  if (/^(?:recommend|research)\b/i.test(body)) {
    const words = body.split(/\s+/)
    if (words.length < 2) return false
    if (words.length <= 4 && VENUE_SUFFIX_RE.test(body) && !REQUEST_DETAIL_RE.test(body)) return false
    return true
  }

  // Direct non-verb dining request phrasing without a question mark.
  if (/^(?:a\s+)?(?:table|tables|reservation|reservations|dinner|lunch|brunch)\s+for\s+(?:\d+|one|two|three|four|five|six|seven|eight|tonight|tomorrow|today)\b/i.test(body)) return true
  if (/\bnear\s+me\b/i.test(body) && /\b(?:food|dinner|lunch|brunch|breakfast|restaurants?|eat|dining|vegetarian|vegan|open|available|tables?|tonight|tomorrow|coffee|sushi|ramen|pizza|burger|burgers|bars?|cafes?)\b/i.test(body)) return true
  return false
}
export function buildKnownContext({ previous = {}, items = [], city, geo, timezone } = {}) {
  const context = cleanContext(previous)
  if (timezone && !context.timezone) context.timezone = timezone
  if (city && city !== 'all') context.location = { city }
  else if (Number.isFinite(geo?.lat) && Number.isFinite(geo?.lng) && Date.now() - geo.observedAt < 600000) context.location = { latitude: geo.lat, longitude: geo.lng }
  // A saved place's city is a destination, not proof of the user's location.
  // Names and links remain references for server discovery, not dial targets.
  const selected = items.filter((p) => (!city || city === 'all' || p.city === city) && (p.category === 'eat' || ['food', 'beverage', 'wine'].includes(p.domain)))
  context.savedPlaces = selected.slice(0, 20).map((p) => ({ id: p.id, name: p.title, city: p.city, sourceUrls: [...new Set([p.website, p.url, p.mapsUrl].filter((url) => /^https?:\/\//i.test(url || '')))], notes: p.notes || '' }))
  return cleanContext(context)
}

export function canCallYourself(mission) {
  if (!['completed', 'canceled'].includes(mission.state)) return false
  return mission.destinations.every((p) => (p.attempts || []).every((a) => a.call && ['completed', 'failed', 'canceled'].includes(a.call.state)))
}
