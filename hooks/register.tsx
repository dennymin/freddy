import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Action, Activity, Freddy } from '../types'
import { isPlainRun, lineFor, occasions, topicOf, type Topic } from './lines'

const FUR = '#6e6e6e' // dark grey
const cat = atom(
  { plugin: 'freddy', key: 'cat' } as const,
  { action: 'observing', frame: 0, line: 'Freddy has arrived.', until: 0 },
  { shape: 'cat-1' },
)
const isHidden = atom({ plugin: 'freddy', key: 'isHidden' } as const, false)

const TICK_MS = 700
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T
const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

// ── Sprites: four rows each, every row padded to the same width ──────────────
const W = 13 // his steady width; every sprite row is padded to it
const FACE_W = 9
const CAT_ROWS = 4
const MIN_ROWS = 3 // with fewer to spare for the status line, he is just his face
const NAME = 'Freddy' // beside his paws, on his bottom row
const EDGE = 2 // the footer's own margin, at the right
const FULL_COLUMNS = 74 // under this the full cat would cover the hint line's text
const BUBBLE_W = 39 // at most; a longer line wraps
// The box is seen from its front left: he stands in its open top, the side to the right.
const BOX_FLOOR = ' └───────┘╱'
const BOX_FRONT = ' ┌───────┐ │'
const pad = (rows: string[]) => rows.map(r => r.padEnd(W))

// Sitting up, as in most poses: his face, what is beside his chest, his feet.
const sitting = (face: string, { ears = '', cheek = '', side = '', feet = '(_u___u_)~' } = {}) =>
  pad([`  /\\_/\\${ears}`, ` ( ${face} )${cheek}`, ` /|   |\\${side}`, feet])

export function sprite(action: Action, f: number, night = false): string[] {
  switch (action) {
    case 'sleeping': {
      // Curled up with his head on the ground and his back behind it. He keeps
      // still: a row is too much for a breath. Only his tail twitches, rarely.
      const z = ['z', ' z', 'Z', 'zZ', ' z', ''][f % 6]
      return pad([`           ${z}`, '  /\\_/\\.--.', ' ( -.- )   )', `  (_)_____/${f % 16 === 15 ? '-' : '~'}`])
    }
    case 'dozing':
      return sitting('-.-', { ears: `  ${['z', 'zZ', 'zZz', ' Zz', '  z', ''][f % 6]}` })
    case 'stretching': {
      const at = f % 14
      if (at < 2) return sitting('-o-') // a yawn
      if (at < 7) return pad([at % 2 ? '          __~' : '          __/', '  /\\_/\\__/  \\', ' ( -w- )    |', '  \\_\\_____|_|']) // front paws out
      if (at < 11) return pad(['        ___ ~', '  /\\_/\\/   \\/', ' ( -.- )    |', '    (_)___(_)']) // back arched
      return sitting('^.^')
    }
    case 'pouncing': {
      const at = f % 10
      // His tail is on the right, so the dot is on the left, before his face.
      const dot = ['•', ' •'][f % 2]?.padEnd(4)
      if (at < 6) {
        const [tail, paws] = at % 2 ? ['/', '\\_)__(_/'] : ['~', '(_)__(_)'] // sturdy, treading
        return pad([`     /\\_/\\  ${tail}`, `${dot}( O.O )_/`, '    (      )', `    ${paws}`]) // wiggling
      }
      if (at < 8) return pad(['   /\\_/\\  ~', '  ( >w< )_/', '  (      )', '• (_/  \\_)']) // in the air
      // Landed on all fours, side on as when he walks, his tail up behind him
      return pad(['  /\\_/\\     ~', at === 8 ? '•( ^.^ )____/' : '?( o.o )____/', '  |         |', '  (_)_____(_)'])
    }
    case 'loafing': // low enough to leave a row for the table he is on
      return pad(['  /\\_/\\', ` ( ${f % 8 < 5 ? '-.-' : 'o.o'} )__`, f % 4 < 2 ? ' (________)' : ' (________)~', ' ┬─────────┬'])
    case 'boxed': {
      const at = f % 16
      if (at < 4) return pad(['', '  ╱─/\\_/\\─╱│', BOX_FRONT, BOX_FLOOR]) // only his ears
      const eyes = at < 6 ? 'O.O' : at % 5 === 0 ? '-.-' : at < 11 ? 'o.o' : '^.^'
      return pad(['    /\\_/\\', `  ╱( ${eyes} )╱│`, BOX_FRONT, BOX_FLOOR])
    }
    case 'eating': {
      // A fish in his bowl, gone in three bites
      const at = f % 20
      const fish = ['><>', ' <>', '  >', '']
      const feet = '(_u___u_)╰──╯'
      if (at < 2) return sitting('O.O', { side: ` ${fish[0]}`, feet })
      if (at >= 14) return sitting(at % 3 === 0 ? '^u^' : '^.^', { feet })
      const bite = Math.floor((at - 2) / 4)
      const chew = (at - 2) % 4
      if (chew === 0) return pad(['   /\\_/\\', `  ( >o< )${fish[bite]}`, ' /|   |\\', feet])
      return sitting(chew === 2 ? '-~-' : '-w-', { side: ` ${fish[bite + 1]}`, feet })
    }
    case 'gazing': {
      // On the sill, before the window: a bird by day, the moon and stars by night
      const at = f % 24
      const bird = at >= 6 && at < 14 ? 11 - Math.floor((at - 6) / 2) : 0 // its column, coming nearer
      const upper = night ? '  ☾  ' : '   ☼ '
      const lower = night
        ? [' ✦ ·', ' · ✦', ' ✦ ✦'][Math.floor(f / 3) % 3]
        : bird === 0 ? '    ' : (' '.repeat(bird - 8) + (f % 2 ? 'v' : '-')).padEnd(4)
      const eyes = bird > 9 ? '°.°' : bird > 0 ? 'O.O' : f % 9 === 0 ? '-.-' : at >= 14 && at < 17 && !night ? '^.^' : 'o.o'
      return [
        '┌───────────┐',
        `│ /\\_/\\${upper}│`,
        `│( ${eyes} )${lower}│`,
        `└(_____)${f % 8 < 4 ? '~' : '-'}───┘`,
      ]
    }
    case 'walking':
      return pad([
        f % 2 ? ' /\\_/\\      ~' : ' /\\_/\\      /',
        '( o.o )____/',
        ' |         |',
        f % 2 ? ' (_)_____(_)' : '  (_)___(_)', // paws apart, then together
      ])
    case 'petted': {
      // Leaning into the hand, hearts drifting up
      const lean = f % 4 < 2 ? '' : ' '
      const heart = f % 4
      return pad([
        `${lean}  /\\_/\\`.padEnd(10) + (heart === 3 ? '♥' : heart === 0 ? ' ♥' : ''),
        `${lean} ( ${f % 6 < 4 ? '^w^' : '-w-'} )`.padEnd(10) + (heart === 2 ? '♥' : ''),
        ' /|   |\\'.padEnd(10) + (heart === 1 ? ' ♥' : ''),
        `(_u___u_)${f % 2 ? '~' : '/'}${heart === 0 ? ' ♥' : ''}`,
      ])
    }
    case 'flopped': // melted into a puddle
      return pad([
        f % 3 === 2 ? ' '.repeat(10) + '♥' : '',
        '  /\\_/\\'.padEnd(f % 2 ? 10 : 11) + (f % 3 === 2 ? '' : '♥'),
        (f % 4 < 3 ? ' ( ^w^ )___' : ' ( -w- )___') + (f % 3 === 2 ? ' ♥' : ''),
        ' (_)_____(_)' + (f % 2 ? '~' : '/'),
      ])
    case 'yarn': {
      const at = [10, 11, 12, 12, 11, 10][f % 6] ?? 10
      return sitting(f % 3 === 0 ? 'O.O' : '^.^', { feet: (f % 2 === 0 ? '(_u___u_)' : '(_u___u/').padEnd(at) + '@' })
    }
    case 'grooming':
      return f % 2 === 0
        ? pad(['  /\\_/\\', ' ( -w- )/', ' /|    /', '(_u_____)'])
        : sitting('^.-', { ears: f % 4 === 1 ? '  *' : '', cheek: '_', feet: '(_u___u_)' })
    case 'commenting':
      return sitting(f % 2 === 0 ? '^o^' : '^.^')
    case 'observing':
    default: {
      const look = f % 9 === 0 ? '-.-' : ['o.o', 'o.o', 'o.o', '°.°', 'o.o'][f % 5]
      return sitting(look ?? 'o.o', { feet: f % 4 < 2 ? '(_u___u_)~' : '(_u___u_)/' })
    }
  }
}

// Whether it is dark out, by this computer's clock, for the window.
let isNight = false

// The whole of him with `air` spare rows over his head, for a status line of
// several lines. He stays on the ground, at the bottom, and plays in the air.
export function scene(action: Action, f: number, air: number, night = isNight): string[] {
  const him = sprite(action, f, night)
  if (air < 1) return him
  const sky = Array.from({ length: air }, () => ' '.repeat(W))
  // `up` counts from the row right over his head.
  const put = (up: number, at: number, what: string) => {
    const row = sky[air - up]
    if (row !== undefined) sky[air - up] = (row.slice(0, at) + what + row.slice(at + what.length)).slice(0, W)
  }
  const lifted = (by: number, under: string[]) => [...sky.slice(by), ...him, ...pad(under)]
  switch (action) {
    case 'sleeping':
    case 'dozing': {
      const up = f % (air + 2) // a z drifts off
      put(up, 9 + (up % 2), up > 1 ? 'Z' : 'z')
      break
    }
    case 'petted':
    case 'flopped':
      put(1 + (f % air), 9 + (f % 2), '♥')
      break
    case 'yarn': {
      const toss = [1, 2, 2, 1][(f % 14) - 10] // now and then the ball goes up
      if (toss === undefined) break
      put(Math.min(toss, air), 10, '@')
      return [...sky, ...him.map(row => row.replace('@', ' '))]
    }
    case 'pouncing': {
      const by = f % 10 === 6 ? 1 : f % 10 === 7 ? Math.min(air, 2) : 0
      return lifted(by, Array.from({ length: by }, () => ''))
    }
    case 'eating':
      if (f % 20 >= 14) put(1 + (f % air), 9 + (f % 2), '♥') // it was good
      break
    case 'observing': {
      const at = f % 24 // a fly goes by
      if (at < 12) put(1 + (at % Math.min(air, 2)), at, '·')
      break
    }
  }
  // What he says is in a bubble over the status line; this leads down to him.
  if (isReacting(action)) for (let up = 1; up <= air; up++) put(up, 4, '╎')
  return [...sky, ...him]
}

// His fur is one color; what he plays with, his hearts and his box are not.
const PROPS: Record<string, string> = { '♥': '#FF5C8A', '•': '#FF1744', '@': '#FFB74D', '☼': '#FFD54F', '☾': '#FFD54F', '✦': '#FFF59D' }
const CARDBOARD = '#C68642' // and the wood of the window and the table
const pieces = (row: string) => row.split(/([♥•@☼☾✦]|╰─+╯|[┌┐└┘─│╱┬]+|[<>]+(?= *$))/).filter(t => t !== '')
const colorOf = (piece: string) => {
  if (piece.startsWith('╰')) return '#4FC3F7' // his bowl
  if (/^[<>]+$/.test(piece)) return '#FF8A65' // the fish
  return PROPS[piece] ?? (/^[┌┐└┘─│╱┬]/.test(piece) ? CARDBOARD : undefined)
}

// ── What he says when nothing in particular is happening ─────────────────────
const isReacting = (a: Action): a is 'commenting' | 'petted' | 'flopped' =>
  a === 'commenting' || a === 'petted' || a === 'flopped'
const IDLE: Record<Exclude<Action, 'commenting' | 'petted' | 'flopped'>, readonly string[]> = {
  dozing: ['Freddy is resting his eyes.'],
  stretching: ['Freddy stretches. All of him.'],
  pouncing: ['Freddy has found the red dot.'],
  loafing: ['Freddy is a loaf.'],
  eating: ['Freddy is having his fish.'],
  gazing: ['Freddy is watching the world go by.'],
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

// What he has to say on what he is doing.
const poseTopic = (a: Action | undefined): Topic | undefined =>
  a === 'gazing' ? (isNight ? 'moonWatching' : 'birdWatching') : a === 'eating' || a === 'boxed' ? a : undefined

function sessionRemark(now: number, doing?: Action): string {
  const pose = poseTopic(doing)
  if (pose !== undefined && Math.random() < 0.5) return lineFor(pose)
  if (stats.turns === 0) return lineFor('waiting')
  const mins = Math.round((now - stats.startedAt) / 60000)
  const about: [Topic, number?][] = [['anytime'], ['anytime'], ['anytime']] // more often than any one fact
  if (stats.turns > 1) about.push(['turns', stats.turns])
  if (stats.edits > 1) about.push(['edits', stats.edits])
  if (stats.tools > 1) about.push(['tools', stats.tools])
  if (mins > 10) about.push(['minutes', mins])
  if (stats.fails > 1) about.push(['fails', stats.fails])
  for (const topic of occasions(new Date(now))) about.push([topic])
  const [topic, n] = pick(about)
  return lineFor(topic, { n })
}

let isWorking = false

// Where the status line last left room for him; he floats over it (cat.tsx).
let lineRows = 1
let isFull = false
let hasRoom = false
// How many of his rows are beside and under the hint line; the rest are beside the
// status line. A short status line leaves more, which stretches the footer.
let lowRows = 2
// The status line's first line, "<model> | <rest>", while the button shows it.
// Whether the input holds text, so his bubble keeps off it.
let isDraft = false

// He is one cat in every window: what he is doing is kept in the plugin's store,
// which all sessions share, and each window draws it from there. Only what he
// says about a session ('commenting') stays in that session's window.
// Not 'activity': windows still on 0.6.3 or older write over a pose they do not know there.
const ACTIVITY = 'activity-2'
const LAST_ACTIVE = 'lastActive'
const AWAY_MS = 30 * 60000 // long enough away to be welcomed back
const LONGEST = 600000 // anything further off than this was not written by us
let known: Activity | undefined // what this window last saw, should the store fail

const asActivity = (value: unknown, now: number): Activity | undefined => {
  const a = value as Activity | undefined
  const isOurs = typeof a?.since === 'number' && typeof a.until === 'number' && a.until < now + LONGEST
  if (a === undefined || !isOurs) return undefined
  // A window with a newer Freddy may have him at something this one cannot draw:
  // let it be, and sit, as writing over it would end it in every window.
  return a.action in FACE ? a : { ...a, action: 'observing' }
}

// A tick may be under way as he starts to speak, so what it draws gives way to that.
async function draw($: EngineInterface, a: Activity, now: number, isTick = false) {
  known = a
  const hour = new Date(now).getHours()
  isNight = hour >= 19 || hour < 6
  const frame = Math.max(0, Math.floor((now - a.since) / TICK_MS))
  await update($, cat, (c): Freddy =>
    isTick && c.action === 'commenting' && now < c.until ? c : { action: a.action, line: a.line, frame, until: a.until },
  )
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
  if (seen !== undefined && now < seen.until) return draw($, seen, now, true)

  // It is over. The first window to say so picks what is next; the rest follow.
  const held = await $.store.get(ACTIVITY, { isVersioned: true }).catch(() => undefined)
  const last = asActivity(held === undefined ? known : held.value, now)
  if (last !== undefined && now < last.until) return draw($, last, now, true)
  const next = await nextActivity($, last, now)
  if (next === undefined) return
  const isSet = held === undefined || (await $.store.set(ACTIVITY, next, { ifVersion: held.version }).catch(() => ({ isSet: true }))).isSet
  if (isSet) await draw($, next, now, true)
}

async function nextActivity($: EngineInterface, last: Activity | undefined, now: number): Promise<Activity | undefined> {
  // After petting he goes back to what he was at.
  if (last?.back !== undefined && last.back.left > 5000) {
    return { action: last.back.action, line: last.back.line, since: now, until: now + last.back.left }
  }
  const active = Number((await $.store.get(LAST_ACTIVE).catch(() => 0)) ?? 0)
  const pose = last !== undefined && now - last.until < 5000 ? poseTopic(last.action) : undefined
  if (pose !== undefined && Math.random() < 0.3) {
    // Fresh from the window, his bowl or his box, he may have a word on it.
    lastRemarkAt = now
    await update($, cat, (): Freddy => ({ action: 'commenting', line: lineFor(pose), frame: 0, until: now + 10000 }))
    return undefined
  }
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
    ['gazing', 1.5],
    ['eating', 1.5],
    ['pouncing', isWorking ? 1 : 1.5],
    ['walking', 1],
    ['stretching', 0.7],
    ['commenting', 1],
  ]
  let roll = Math.random() * weights.reduce((s, [, w]) => s + w, 0)
  for (const [a, w] of weights) if ((roll -= w) <= 0) return a
  return 'observing'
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
    await $.command.register({
      name: 'freddy',
      description: 'Freddy the cat: pet | sleep | yarn | groom | watch | stretch | pounce | loaf | box | eat | window | walk | talk | hide | show',
      immediate: true, // so he answers while Claude works
    })
    await follow($)
    $.clock.every(TICK_MS, () => follow($))

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // The last time any window was used; none on record is no absence.
    const before = Number((await $.store.get(LAST_ACTIVE).catch(() => 0)) ?? 0)
    await noteActive($)
    const isBack = !isWorking && before > 0 && stats.lastActive - before > AWAY_MS
    isWorking = true
    if (isBack) await say($, lineFor('back'))
    else if (Math.random() < 0.4) {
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
      const isGreen = topic === 'tests' && e.tool === 'Bash' && e.run_in_background !== true && isPlainRun(e.command)
      await say($, lineFor(isGreen && Math.random() < 0.6 ? 'testsPassed' : topic))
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
      case 'eat':
      case 'feed':
        await set('eating', pick(IDLE.eating), 90000)
        return { text: 'You put down a fish. Freddy comes running.' }
      case 'window':
      case 'gaze':
        await set('gazing', pick(IDLE.gazing), 90000)
        return { text: 'Freddy hops up on the windowsill.' }
      case 'walk':
        await set('walking', pick(IDLE.walking), 90000)
        return { text: 'Freddy goes on patrol.' }
      case 'talk':
      case 'comment':
        lastRemarkAt = now
        await update($, cat, (): Freddy => ({ action: 'commenting', line: sessionRemark(now, known?.action), frame: 0, until: now + 12000 }))
        return { text: 'Freddy has thoughts.' }
      default: {
        const hidden = await read($, isHidden)
        return {
          text:
            `Freddy is ${hidden ? 'off wandering' : 'here'}. This session: ${stats.turns} turns, ${stats.tools} tool calls, ${stats.edits} edits.\n` +
            'Try /freddy pet | sleep | yarn | groom | watch | stretch | pounce | loaf | box | eat | window | walk | talk | hide | show',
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
    lineRows = Math.max(1, Math.min(lines.length, maxRows))
    const line = await next({ ...e, props })
    hasRoom = maxRows > 0 && columns >= FACE_W * 2
    // Too short or narrow for the full cat: just his face.
    isFull = maxRows >= MIN_ROWS && columns >= FULL_COLUMNS && e.viewport?.isFullscreen !== false
    lowRows = Math.max(2, CAT_ROWS - lineRows)
    if (!hasRoom || (await read($, isHidden))) return line

    // Nothing floats outside the fullscreen layout, so there his face is drawn here.
    const { Box, Text } = $.ui.resolve(e)
    const c = await read($, cat)
    return (
      <Box flexDirection="row">
        {line}
        <Box flexGrow={1} />
        <Box width={isFull ? W : FACE_W} flexShrink={0} marginLeft={1} flexDirection="column" justifyContent="flex-end">
          {e.viewport?.isFullscreen === false ? (
            <Text color={FUR}>{pieces(FACE[c.action].padEnd(FACE_W)).map(t => <Text color={colorOf(t) ?? FUR}>{t}</Text>)}</Text>
          ) : null}
        </Box>
      </Box>
    )
  })

  // Under the hint line: the rows he needs, and his name beside his feet.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const line = await next(e)
    if (e.surface !== 'terminal') return line
    isDraft = e.props.isDraft
    const isHere = isFull && !(await read($, isHidden))
    if (!isHere) return line
    let below = isHere ? lowRows - 1 : 1 // rows under the engine's line
    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {line}
        <Box flexDirection="row" height={below}>
          <Box flexGrow={1} />
          {isHere ? (
            <Box width={NAME.length} marginRight={W + 1} marginTop={lowRows - 2} flexShrink={0}>
              <Text dimColor>{NAME}</Text>
            </Box>
          ) : null}
        </Box>
      </Box>
    )
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'freddy' && e.data === 'pet') await petHim($)
    return next(e)
  })

  // He and his speech bubble float from a cell of width 0, which takes no columns from
  // the input. The bubble stands right on his head, over the input's empty right end;
  // with text in the input, or a line too long for one row, it goes above it.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { floatRows, floatColumns } = e.props
    const c = await read($, cat)
    const words = c.line.replace(/^"|"$/g, '')
    const width = Math.min(words.length + 4, BUBBLE_W, floatColumns - 1)
    if (e.surface !== 'terminal' || !hasRoom || floatColumns < W + EDGE || (await read($, isHidden))) return next(e)

    const { Box, Client, Text } = $.ui.resolve(e)
    let below = isFull ? lowRows - 1 : 0 // rows under the hint line
    const air = isFull ? lineRows + lowRows - CAT_ROWS : 0
    const rows = isFull ? scene(c.action, c.frame, air) : [FACE[c.action].padEnd(FACE_W)]
    const him = (
      <Box position="absolute" bottom={isFull ? below + 1 - lowRows : below + 1} right={EDGE} width={isFull ? W : FACE_W} height={rows.length}>
        <Client
          key="freddy"
          module="./cat.tsx"
          props={{ rows: rows.map(row => pieces(row).map(t => [t, colorOf(t) ?? FUR])), solidFrom: air }}
          width={isFull ? W : FACE_W}
          height={rows.length}
        />
      </Box>
    )

    const isClose = !isDraft && words.length + 4 <= width
    if (!isReacting(c.action) || width < 14 || (!isClose && floatRows < 3)) return <Box width={0}>{him}</Box>
    // Rows from the foot of the footer up to the top of the status line.
    const footer = lineRows + 1 + below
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
        {him}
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
  eating: '=^w^= ><>',
  gazing: '=o.o= │☼│',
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
