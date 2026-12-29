import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Action, Activity, ChatLine, Freddy } from '../types'
import { PERSONA, lineFor, topicOf } from './lines'
import type { Topic } from './lines'

const FUR = '#6e6e6e' // dark grey
const YOU = '#00A2FF' // the person's name in the chat
const cat = atom(
  { plugin: 'freddy', key: 'cat' } as const,
  { action: 'observing', frame: 0, line: 'Freddy has arrived.', until: 0 },
  { shape: 'cat-1' },
)
const isHidden = atom({ plugin: 'freddy', key: 'isHidden' } as const, false)

// /freddy chat: a pane of its own, so nothing said to him reaches Claude.
const CHAT = 'freddy-chat'
const CHAT_MODEL = 'haiku' // each message is one small call on the person's plan
const CHAT_KEEP = 40
const chat = atom({ plugin: 'freddy', key: 'chat' } as const, [], { shape: 'chat-1' })
const isThinking = atom({ plugin: 'freddy', key: 'isThinking' } as const, false)

const TICK_MS = 700
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T
const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

// ── Sprites: three rows each, every row padded to the same width ──────────────
const W = 13 // his steady width; every sprite row is padded to it
const FACE_W = 9
const CAT_ROWS = 3
const NAME = 'Freddy' // beside his paws, on his bottom row
const FULL_COLUMNS = 74 // under this the full cat would cover the hint line's text
const BUBBLE_W = 39 // at most; a longer line wraps
const pad = (rows: string[]) => rows.map(r => r.padEnd(W))

export function sprite(action: Action, f: number): string[] {
  const blink = f % 9 === 0
  switch (action) {
    case 'sleeping': {
      // Curled up, his side rising and falling
      const z = ['z', ' z', '  Z', ' Zz', '  z', ''][f % 6]
      return pad([`        ${z}`, f % 6 < 3 ? '  /\\_/\\___' : '  /\\_/\\---', ' ( -.- )__)~'])
    }
    case 'dozing': {
      const z = ['z', 'zZ', 'zZz', ' Zz', '  z', ''][f % 6]
      return pad([`  /\\_/\\  ${z}`, ' ( -.- )', ' (_____)~'])
    }
    case 'stretching': {
      const at = f % 14
      if (at < 2) return pad(['  /\\_/\\', ' ( -o- )', ' (_____)~']) // a yawn
      if (at < 7) return pad([at % 2 ? '         ___~' : '         ___/', ' /\\_/\\__/   |', '( -w- )__|__|']) // front paws out
      if (at < 11) return pad(['  /\\_/\\ ___~', ' ( -.- )   \\', '   ||     ||']) // back arched
      return pad(['  /\\_/\\', ' ( ^.^ )', ' (_____)~'])
    }
    case 'pouncing': {
      const at = f % 10
      const dot = ['•', ' •'][f % 2]
      if (at < 6) return pad(['', at % 2 ? '  /\\_/\\__/' : '  /\\_/\\__\\', ` ( O.O )_) ${dot}`]) // wiggling
      if (at < 8) return pad(['   /\\_/\\__/', '  ( >w< )_)', '   //   \\\\ •']) // in the air
      return pad(['', '  /\\_/\\__~', at === 8 ? ' ( ^.^ )_)•' : ' ( o.o )_)?'])
    }
    case 'loafing': {
      const eyes = f % 8 < 5 ? '-.-' : 'o.o'
      return pad(['  /\\_/\\', ` ( ${eyes} )__`, f % 4 < 2 ? ' (________)' : ' (________)~'])
    }
    case 'boxed': {
      const at = f % 16
      if (at < 4) return pad(['', '  _/\\_/\\_', ' |_______|']) // only his ears
      const eyes = at < 6 ? 'O.O' : at % 5 === 0 ? '-.-' : at < 11 ? 'o.o' : '^.^'
      return pad(['   /\\_/\\', ` _( ${eyes} )_`, ' |_______|'])
    }
    case 'walking':
      return pad([
        f % 2 ? '  /\\_/\\    ~' : '  /\\_/\\    /',
        ' ( o.o )__/',
        f % 2 ? '  /\\   /\\' : '  ||   ||',
      ])
    case 'petted': {
      // Leaning into the hand, hearts drifting up
      const lean = f % 4 < 2 ? '' : ' '
      const eyes = f % 6 < 4 ? '^w^' : '-w-'
      const heart = f % 3
      return pad([
        `${lean}  /\\_/\\`.padEnd(10) + (heart === 2 ? '♥' : heart === 0 ? ' ♥' : ''),
        `${lean} ( ${eyes} )`.padEnd(10) + (heart === 1 ? '♥' : ''),
        ' (_____)' + (f % 2 ? '~' : ' ~') + (heart === 0 ? '♥' : ''),
      ])
    }
    case 'flopped': // melted into a puddle
      return pad([
        '  /\\_/\\'.padEnd(f % 2 ? 10 : 11) + (f % 3 === 2 ? '' : '♥'),
        (f % 4 < 3 ? ' ( ^w^ )___' : ' ( -w- )___') + (f % 3 === 2 ? ' ♥' : ''),
        ' (_________)' + (f % 2 ? '~' : '/'),
      ])
    case 'yarn': {
      const path = [9, 10, 11, 12, 11, 10]
      const at = path[f % path.length] ?? 9
      const paw = f % 2 === 0 ? ' (_____)' : ' (_____/'
      const ball = ' '.repeat(at) + '@'
      return pad(['  /\\_/\\', f % 3 === 0 ? ' ( O.O )' : ' ( ^.^ )', (paw + ball.slice(paw.length)).slice(0, W)])
    }
    case 'grooming': {
      const licking = f % 2 === 0
      return pad([
        '  /\\_/\\ ' + (f % 4 === 1 ? ' *' : ''),
        licking ? ' ( -w- )/' : ' ( ^.- )_',
        ' (_____)',
      ])
    }
    case 'commenting': {
      const talking = f % 2 === 0
      return pad(['  /\\_/\\', talking ? ' ( ^o^ )' : ' ( ^.^ )', ' (_____)~'])
    }
    case 'observing':
    default: {
      const look = blink ? '-.-' : ['o.o', 'o.o', 'o.o', '°.°', 'o.o'][f % 5]
      return pad(['  /\\_/\\', ` ( ${look} )`, f % 4 < 2 ? ' (_____)~' : ' (_____)/'])
    }
  }
}

// His fur is one color; what he plays with, and his hearts, are not.
const PROPS: Record<string, string> = { '♥': '#FF5C8A', '•': '#FF1744', '@': '#FFB74D' }
const pieces = (row: string) => row.split(/([♥•@])/).filter(t => t !== '')

// ── What he says when nothing in particular is happening ─────────────────────
const isReacting = (a: Action): a is 'commenting' | 'petted' | 'flopped' =>
  a === 'commenting' || a === 'petted' || a === 'flopped'
const IDLE: Record<Exclude<Action, 'commenting' | 'petted' | 'flopped'>, readonly string[]> = {
  dozing: ['Freddy is resting his eyes.'],
  stretching: ['Freddy stretches. All of him.'],
  pouncing: ['Freddy has found the red dot.'],
  loafing: ['Freddy is a loaf.'],
  boxed: ['Freddy fits. Freddy sits.'],
  walking: ['Freddy is on patrol.'],
  sleeping: [
    'Freddy is napping. Dreaming of tuna.',
    'Freddy is curled up on the warm laptop vent.',
    'Freddy is asleep. Do not compile loudly.',
    'Freddy twitches a whisker in his sleep.',
  ],
  yarn: [
    'Freddy is batting at a ball of yarn.',
    'Freddy has the yarn. The yarn has Freddy.',
    'Freddy pounces on the yarn. Victory!',
    'Freddy is untangling... no, tangling the yarn.',
  ],
  grooming: [
    'Freddy is grooming his paw.',
    'Freddy is licking behind his ears. Very thorough.',
    'Freddy is fixing a rogue tuft of fur.',
    'Freddy is grooming. Clean code, clean coat.',
  ],
  observing: [
    'Freddy is watching you work.',
    'Freddy is tracking your cursor intently.',
    'Freddy is staring at nothing. Or something.',
    'Freddy sits very still, judging the indentation.',
  ],
}

// ── Session stats, for his commentary (reset on reload, which is fine) ───────
const stats = { turns: 0, tools: 0, edits: 0, fails: 0, startedAt: 0, lastActive: 0 }
let lastRemarkAt = 0

function sessionRemark(now: number): string {
  if (stats.turns === 0) return lineFor('waiting')
  const mins = Math.round((now - stats.startedAt) / 60000)
  const at = new Date(now)
  const hour = at.getHours()
  const day = at.getDay()
  const about: [Topic, number?][] = [['anytime'], ['anytime'], ['anytime']] // more often than any one fact
  if (stats.turns > 1) about.push(['turns', stats.turns])
  if (stats.edits > 1) about.push(['edits', stats.edits])
  if (stats.tools > 1) about.push(['tools', stats.tools])
  if (mins > 10) about.push(['minutes', mins])
  if (stats.fails > 1) about.push(['fails', stats.fails])
  if (hour >= 23 || hour < 5) about.push(['lateNight'])
  if (hour >= 5 && hour < 9) about.push(['morning'])
  if (day === 1) about.push(['monday'])
  if (day === 5) about.push(['friday'])
  if (day === 0 || day === 6) about.push(['weekend'])
  const [topic, n] = pick(about)
  return lineFor(topic, { n })
}

let isWorking = false

// What the status line last drew, so the hint line draws the rest of him.
let lineRows = 1
let isFull = false
// The status line's first line, "<model> | <rest>", while the button shows it.
// Whether the input holds text, so his bubble keeps off it.
let isDraft = false

// He is one cat in every window: what he is doing is kept in the plugin's store,
// which all sessions share, and each window draws it from there. Only what he
// says about a session ('commenting') stays in that session's window.
const ACTIVITY = 'activity'
const LAST_ACTIVE = 'lastActive'
const LONGEST = 600000 // anything further off than this was not written by us
let known: Activity | undefined // what this window last saw, should the store fail

const asActivity = (value: unknown, now: number): Activity | undefined => {
  const a = value as Activity | undefined
  const isOurs = typeof a?.since === 'number' && typeof a.until === 'number' && a.action in FACE && a.until < now + LONGEST
  return isOurs ? a : undefined
}

async function draw($: EngineInterface, a: Activity, now: number) {
  known = a
  const frame = Math.max(0, Math.floor((now - a.since) / TICK_MS))
  await update($, cat, (): Freddy => ({ action: a.action, line: a.line, frame, until: a.until }))
}

// Sets what he does in every window.
async function act($: EngineInterface, a: Activity, now: number) {
  await $.store.set(ACTIVITY, a).catch(() => undefined)
  await draw($, a, now)
}

async function follow($: EngineInterface) {
  const now = await $.clock.now()
  const c = await read($, cat)
  if (c.action === 'commenting' && now < c.until) {
    await update($, cat, x => ({ ...x, frame: x.frame + 1 }))
    return
  }
  const seen = asActivity(await $.store.get(ACTIVITY).catch(() => known), now)
  if (seen !== undefined && now < seen.until) return draw($, seen, now)

  // It is over. The first window to say so picks what is next; the rest follow.
  const held = await $.store.get(ACTIVITY, { isVersioned: true }).catch(() => undefined)
  const last = asActivity(held === undefined ? known : held.value, now)
  if (last !== undefined && now < last.until) return draw($, last, now)
  const next = await nextActivity($, last, now)
  if (next === undefined) return
  const isSet = held === undefined || (await $.store.set(ACTIVITY, next, { ifVersion: held.version }).catch(() => ({ isSet: true }))).isSet
  if (isSet) await draw($, next, now)
}

async function nextActivity($: EngineInterface, last: Activity | undefined, now: number): Promise<Activity | undefined> {
  // After petting he goes back to what he was at.
  if (last?.back !== undefined && last.back.left > 5000) {
    return { action: last.back.action, line: last.back.line, since: now, until: now + last.back.left }
  }
  const active = Number((await $.store.get(LAST_ACTIVE).catch(() => 0)) ?? 0)
  const action = last !== undefined && isNap(last.action) ? 'stretching' : choose(now, Math.max(active, stats.lastActive))
  if (action === 'commenting') {
    lastRemarkAt = now
    await update($, cat, (): Freddy => ({ action, line: sessionRemark(now), frame: 0, until: now + 10000 }))
    return undefined
  }
  const span = isNap(action) ? between(120000, 240000) : action === 'stretching' ? 19600 : between(60000, 120000)
  return { action, line: pick(IDLE[action as keyof typeof IDLE]), since: now, until: now + span }
}

async function noteActive($: EngineInterface) {
  stats.lastActive = await $.clock.now()
  await $.store.set(LAST_ACTIVE, stats.lastActive).catch(() => undefined)
}

async function say($: EngineInterface, line: string) {
  const now = await $.clock.now()
  if (now - lastRemarkAt < 20000) return
  lastRemarkAt = now
  await update($, cat, (c): Freddy => ({ ...c, action: 'commenting', line, frame: 0, until: now + 12000 }))
}

const NAPS = ['sleeping', 'dozing'] as const // either one, each time he naps
const isNap = (a: Action) => a === 'sleeping' || a === 'dozing'

function choose(now: number, lastActive: number): Action {
  const idleMin = (now - lastActive) / 60000
  const weights: [Action, number][] = [
    [pick(NAPS), idleMin > 3 ? 5 : isWorking ? 0.5 : 2],
    ['yarn', isWorking ? 1 : 2],
    ['grooming', 1.5],
    ['observing', isWorking ? 4 : 1.5],
    ['loafing', isWorking ? 2 : 1.5],
    ['boxed', 1.5],
    ['pouncing', isWorking ? 1 : 1.5],
    ['walking', 1],
    ['stretching', 0.7],
    ['commenting', 1],
  ]
  let roll = Math.random() * weights.reduce((s, [, w]) => s + w, 0)
  for (const [a, w] of weights) if ((roll -= w) <= 0) return a
  return 'observing'
}

async function chatWith($: EngineInterface, said: string): Promise<string | undefined> {
  const text = said.trim()
  if (text === '' || (await read($, isThinking))) return undefined
  const add = (line: ChatLine) => update($, chat, list => [...list, line].slice(-CHAT_KEEP))
  await update($, isThinking, () => true)
  let reply = 'Mrrp? I lost my train of thought. Try me again?'
  try {
    await add({ who: 'you', text })
    // The first message has to be the person's.
    const said = await read($, chat)
    const recent = said.slice(-20)
    const from = recent.findIndex(l => l.who === 'you')
    const c = await read($, cat)
    const doing = isReacting(c.action) ? (known?.back?.action ?? 'observing') : c.action
    const r = await $.model.complete({
      model: CHAT_MODEL,
      system:
        `${PERSONA}\nRight now you are ${doing}. Claude is ${isWorking ? 'busy working' : 'waiting for the person'}. ` +
        `This session so far: ${stats.turns} turns, ${stats.edits} file edits, ${stats.fails} failed tool calls.`,
      prompt: recent.slice(from).map(l => ({
        role: l.who === 'you' ? ('user' as const) : ('assistant' as const),
        content: [{ type: 'text' as const, text: l.text }],
      })),
      maxTokens: 300,
      timeoutMs: 30000,
    })
    if (r.isAnswered && r.text.trim() !== '') reply = r.text.trim().replace(/\s*\n\s*/g, ' ')
  } finally {
    await add({ who: 'freddy', text: reply })
    await update($, isThinking, () => false)
  }
  return reply
}

// Petting, by a click on him or /freddy pet. Keep at it and he melts.
let pets = 0
let lastPetAt = 0
async function petHim($: EngineInterface) {
  const now = await $.clock.now()
  pets = now - lastPetAt < 8000 ? pets + 1 : 1
  lastPetAt = now
  const isFlop = pets % 6 >= 3
  const action: Action = isFlop ? 'flopped' : 'petted'
  const was = asActivity(await $.store.get(ACTIVITY).catch(() => known), now)
  const isMore = was?.action === action && now < was.until
  const back =
    was === undefined || isReacting(was.action)
      ? was?.back
      : { action: was.action, line: was.line, left: was.until - now }
  await act(
    $,
    {
      action,
      // Through a string of pets the hearts keep rising and the words stay.
      line: isMore && now < was.until - 5000 ? was.line : lineFor(isFlop ? 'puddle' : 'pet'),
      since: isMore ? was.since : now,
      until: now + 9000,
      ...(back === undefined ? {} : { back }),
    },
    now,
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const now = await $.clock.now()
    stats.startedAt = now
    stats.lastActive = now
    await update($, isThinking, () => false)
    await $.command.register({
      name: 'freddy',
      description: 'Freddy the cat: pet | sleep | yarn | groom | watch | stretch | pounce | loaf | box | walk | talk | chat | hide | show',
      argumentHint: 'chat [message]',
      immediate: true, // so he can be talked to while Claude works
    })
    await follow($)
    $.clock.every(TICK_MS, () => follow($))

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    await noteActive($)
    isWorking = true
    if (Math.random() < 0.4) {
      await say($, lineFor('newTask'))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    stats.tools += 1
    const ran = await next(e)
    const topic = e.tool === 'Bash' ? topicOf(e.command) : e.tool === 'WebSearch' ? 'search' : undefined
    const failed = ran.deny === undefined && ran.isError === true
    if (failed) {
      stats.fails += 1
      await say($, topic === 'tests' ? lineFor('testsFailed') : lineFor('failed', { tool: e.tool }))
    } else if (e.tool === 'Edit' || e.tool === 'Write') {
      stats.edits += 1
      if (stats.edits % 10 === 0) await say($, lineFor('edits', { n: stats.edits }))
    } else if (topic !== undefined && ran.deny === undefined && Math.random() < 0.5) {
      await say($, lineFor(topic))
    }
    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      stats.turns += 1
      isWorking = false
      await noteActive($)
      const secs = Math.round(e.durationMs / 1000)
      if (e.isAborted) await say($, lineFor('stopped'))
      else if (secs > 120) await say($, lineFor('slow', { n: secs }))
      else if (Math.random() < 0.25) await say($, lineFor('done'))
    }
    return next(e)
  })

  on('command.run', { command: 'freddy' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const now = await $.clock.now()
    const set = (action: Action, line: string, ms: number) =>
      act($, { action, line, since: now, until: now + ms }, now)

    if (/^chat(\s|$)/.test(arg)) {
      const said = e.args.trim().slice(4).trim()
      const { isPlaced } = await $.ui.open({ id: CHAT, title: 'Freddy', focus: true, closeOnEscape: true, rows: 14 })
      if (isPlaced) {
        if (said !== '') await chatWith($, said)
        return { text: 'Chatting with Freddy. Esc closes it.', isTextDisplayOnly: true }
      }
      if (said === '') return { text: 'No room for a chat window here. Try /freddy chat <message>.' }
      return { text: `Freddy: ${(await chatWith($, said)) ?? 'One thing at a time, please.'}`, isTextDisplayOnly: true }
    }

    switch (arg) {
      case 'hide':
        await update($, isHidden, () => true)
        return { text: 'Freddy wanders off. (/freddy show to call him back)' }
      case 'show':
        await update($, isHidden, () => false)
        return { text: 'Freddy is back.' }
      case 'pet':
        await petHim($)
        return { text: 'You pet Freddy. He purrs.' }
      case 'sleep':
        await set(pick(NAPS), pick(IDLE.sleeping), 180000)
        return { text: 'Freddy curls up for a nap.' }
      case 'yarn':
      case 'play':
        await set('yarn', pick(IDLE.yarn), 90000)
        return { text: 'You toss Freddy a ball of yarn.' }
      case 'groom':
        await set('grooming', pick(IDLE.grooming), 90000)
        return { text: 'Freddy starts grooming.' }
      case 'watch':
      case 'observe':
        await set('observing', pick(IDLE.observing), 90000)
        return { text: 'Freddy sits up and watches.' }
      case 'stretch':
        await set('stretching', pick(IDLE.stretching), 19600)
        return { text: 'Freddy has a good long stretch.' }
      case 'pounce':
        await set('pouncing', pick(IDLE.pouncing), 90000)
        return { text: 'Freddy spots the red dot.' }
      case 'loaf':
        await set('loafing', pick(IDLE.loafing), 90000)
        return { text: 'Freddy tucks in his paws.' }
      case 'box':
        await set('boxed', pick(IDLE.boxed), 90000)
        return { text: 'Freddy climbs into a box.' }
      case 'walk':
        await set('walking', pick(IDLE.walking), 90000)
        return { text: 'Freddy goes on patrol.' }
      case 'talk':
      case 'comment':
        lastRemarkAt = now
        await update($, cat, (): Freddy => ({ action: 'commenting', line: sessionRemark(now), frame: 0, until: now + 12000 }))
        return { text: 'Freddy has thoughts.' }
      default: {
        const hidden = await read($, isHidden)
        return {
          text:
            `Freddy is ${hidden ? 'off wandering' : 'here'}. This session: ${stats.turns} turns, ${stats.tools} tool calls, ${stats.edits} edits.\n` +
            'Try /freddy pet | sleep | yarn | groom | watch | stretch | pounce | loaf | box | walk | talk | chat | hide | show',
        }
      }
    }
  })

  // Freddy sits at the right end of the status line, under the prompt, so the
  // input keeps its full width. The person's own status line stays on the left.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const { columns, maxRows } = e.props
    const lines = (e.props.text ?? '').trimEnd().split('\n')
    let props = e.props
    lineRows = lines.length
    const line = await next({ ...e, props })
    if (maxRows < 1 || columns < FACE_W * 2 || (await read($, isHidden))) return line

    const { Box, Text } = $.ui.resolve(e)
    const c = await read($, cat)
    // Too short or narrow for the full cat, or no fullscreen layout, which cuts
    // his middle row: just his face.
    const isSmall = maxRows < CAT_ROWS || columns < FULL_COLUMNS || e.viewport?.isFullscreen === false
    const rows = isSmall ? [FACE[c.action].padEnd(FACE_W)] : sprite(c.action, c.frame)
    const width = isSmall ? FACE_W : W

    isFull = !isSmall

    // Each slot clips to its own rows, so the full cat is drawn in slices: these
    // rows of him here, the rest beside and under the hint line.
    return (
      <Box flexDirection="row">
        {line}
        <Box flexGrow={1} />
        <Box width={width} flexShrink={0} marginLeft={1} flexDirection="column">
          {rows.slice(0, lineRows).map(r => (
            <Text color={FUR}>{pieces(r).map(t => (PROPS[t] === undefined ? t : <Text color={PROPS[t]}>{t}</Text>))}</Text>
          ))}
          {isFull && lineRows >= CAT_ROWS ? (
            <Box position="absolute" top={CAT_ROWS - 1} left={-NAME.length - 1} width={NAME.length}>
              <Text dimColor>{NAME}</Text>
            </Box>
          ) : null}
        </Box>
      </Box>
    )
  })

  // Beside and under the hint line: the rest of the full cat, so the person's
  // lines stay together right under the input.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const line = await next(e)
    if (e.surface !== 'terminal') return line
    isDraft = e.props.isDraft
    const c = await read($, cat)
    const rest = isFull && !(await read($, isHidden)) ? sprite(c.action, c.frame).slice(lineRows) : []
    if (rest.length === 0) return line
    const { Box, Button, Text } = $.ui.resolve(e)
    // The engine's line takes a full row, so he is pulled up one row to sit
    // beside it. The row he hangs from needs a height, or he is not drawn.
    return (
      <Box flexDirection="column">
        {line}
        <Box flexDirection="row" height={Math.max(1, rest.length - 1)}>
          <Box flexGrow={1} />
          {rest.length === 0 ? null : (
            <Box width={W} flexShrink={0}>
              <Box position="absolute" top={-1} left={0} width={W} flexDirection="column">
                {/* The rows of him that take clicks: the status line has no buttons. */}
                {rest.map((r, n) => (
                  <Button key={`pet-${n}`} plain onPress={() => petHim($)}>
                    <Text color={FUR}>{pieces(r).map(t => (PROPS[t] === undefined ? t : <Text color={PROPS[t]}>{t}</Text>))}</Text>
                  </Button>
                ))}
              </Box>
              <Box position="absolute" top={rest.length - 2} left={-NAME.length - 1} width={NAME.length}>
                <Text dimColor>{NAME}</Text>
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: CHAT }, async ($, e) => {
    const { Box, Text, Input } = $.ui.resolve(e)
    const list = await read($, chat)
    const thinking = await read($, isThinking)
    const { bodyColumns, scroll } = e.props
    // The newest lines that fit, leaving room for the field and the wait.
    let room = Math.max(3, scroll.bodyRows - 4)
    const shown: ChatLine[] = []
    for (const l of [...list].reverse()) {
      const rows = l.text.split('\n').reduce((n, t) => n + Math.ceil((t.length + 10) / Math.max(10, bodyColumns - 2)), 0)
      if (shown.length > 0 && rows > room) break
      room -= rows
      shown.unshift(l)
    }
    return (
      <Box flexDirection="column">
        {shown.length === 0 && <Text dimColor>=^.^= Freddy is listening. Say hi!</Text>}
        {shown.map(l => (
          <Text>
            <Text bold color={l.who === 'you' ? YOU : '#FFB74D'}>{l.who === 'you' ? 'You: ' : 'Freddy: '}</Text>
            {l.text}
          </Text>
        ))}
        {thinking && <Text dimColor>Freddy is thinking...</Text>}
        <Box marginTop={1}>
          <Input
            key={`say-${list.filter(l => l.who === 'you').length}`}
            label="You"
            placeholder="Talk to Freddy"
            submitLabel="send"
            autoFocus
            onSubmit={async value => {
              await chatWith($, value)
            }}
          />
        </Box>
      </Box>
    )
  })

  // His speech bubble floats from a cell of width 0, which takes no columns from
  // the input. It stands right on his head, over the input's empty right end;
  // with text in the input, or a line too long for one row, it goes above it.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { floatRows, floatColumns } = e.props
    const c = await read($, cat)
    const words = c.line.replace(/^"|"$/g, '')
    const width = Math.min(words.length + 4, BUBBLE_W, floatColumns - 1)
    if (e.surface !== 'terminal' || (await read($, isHidden))) return next(e)

    const isClose = !isDraft && words.length + 4 <= width
    if (!isReacting(c.action) || width < 14 || (!isClose && floatRows < 3)) return next(e)
    // Rows from the foot of the footer up to the top of his head.
    let footer = lineRows + 1
    if (isFull && lineRows < CAT_ROWS) footer += Math.max(1, CAT_ROWS - lineRows - 1)
    const { Box, Text } = $.ui.resolve(e)
    const bubble = [
      <Box width={width} borderStyle="round" borderColor={FUR} paddingX={1}>
        <Text italic>{words}</Text>
      </Box>,
      // The pointer, in the bubble's lower edge, over the middle of his head.
      <Box position="absolute" bottom={0} right={isFull ? 9 : 7} width={3}>
        <Text color={FUR}>╮▼╭</Text>
      </Box>,
    ]
    return (
      <Box width={0}>
        {isClose ? (
          <Box position="absolute" bottom={footer} right={0} width={width} flexDirection="column">
            {bubble}
          </Box>
        ) : (
          <Box position="absolute" anchor="above" right={0} width={width} flexDirection="column">
            {bubble}
          </Box>
        )}
      </Box>
    )
  })
}

export const FACE: Record<Action, string> = {
  dozing: '=-.-= zZ',
  stretching: '=-O-=',
  pouncing: '=O.O= •',
  loafing: '=-.-=',
  boxed: '[=o.o=]',
  walking: '=o.o= ~',
  petted: '=^w^= ♥',
  flopped: '=>w<= ♥',
  sleeping: '=-.-= zZ',
  commenting: '=^o^=',
  yarn: '=^.^= @',
  grooming: '=-w-=',
  observing: '=o.o=',
}
