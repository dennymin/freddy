import { expect, mock, test } from 'claude-code/testing'
import type { EngineInterface } from 'claude-code'

import { FACE, scene, sprite } from './register'
import { isPlainRun, LINES, MAX_LINE, occasions, topicOf } from './lines'

const POSES = Object.keys(FACE) as (keyof typeof FACE)[]

const LINE = {
  plugin: 'freddy',
  component: 'StatusLine',
  props: { text: 'my status', isManaged: false, isWorking: false, maxRows: 5, columns: 100 },
} as const

const HINT = {
  plugin: 'freddy',
  component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint: 'auto mode on' },
} as const

const BUBBLE = {
  plugin: 'freddy',
  component: 'BesidePrompt',
  props: { maxColumns: 30, floatRows: 12, floatColumns: 100, isWorking: false, view: {} },
} as const

const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 100 } } as const

// What is drawn of him, a string a row, under a status line of `text`; null where he is not.
async function look($: EngineInterface, text = 'my status', maxRows = 5): Promise<string[] | null> {
  await (await $.ui.mount({ ...LINE, props: { ...LINE.props, text, maxRows }, surface: 'terminal' })).unmount()
  const ui = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  const isThere = await ui.find({ type: 'Client', key: 'freddy' })
  const rows = isThere === undefined ? null : ((await ui.drawn({ in: 'freddy' })) as { children?: unknown }).children
  await ui.unmount()
  const words = (node: unknown): string =>
    typeof node === 'string' ? node
    : Array.isArray(node) ? node.map(words).join('')
    : words((node as { children?: unknown } | null)?.children ?? '')
  return rows === null ? null : [rows].flat().map(row => words(row).replace(/\u00a0/g, ' '))
}

test('Freddy sits by the status line and answers /freddy', async ($, on) => {
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  mock.store(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  // He starts at random, and some poses leave his top row empty.
  await $.command.run({ ...RUN, command: 'freddy', args: 'watch' })
  expect((await look($))?.[0]).toMatch(/\/\\_\/\\/)

  await $.command.run({ ...RUN, command: 'freddy', args: 'yarn' })
  expect((await look($))?.[3]).toMatch(/@/)
  const hint = await $.ui.mount({ ...HINT, surface: 'terminal' })
  expect(await hint.find({ type: 'Text', text: /^Freddy$/ })).toBeTruthy()
  await hint.unmount()

  await $.command.run({ ...RUN, command: 'freddy', args: 'talk' })
  const bubble = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  expect(await bubble.find({ type: 'Text', text: /▼/ })).toBeTruthy()
  await bubble.unmount()

  await $.command.run({ ...RUN, command: 'freddy', args: 'hide' })
  expect(await look($)).toBe(null)
})

test('with one row to spare Freddy shrinks to his face', async ($, on) => {
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  mock.store(on)
  const face = await look($, 'my status', 1)
  expect(face?.length).toBe(1)
  expect(face?.[0]).toMatch(/=o\.o=/)
})

test('every line fits his one-line bubble', async () => {
  const long = Object.values(LINES)
    .flat()
    .filter(l => l.replace('{n}', '999').replace('{tool}', 'WebSearch').length > MAX_LINE)
  expect(long).toEqual([])
})

test('he knows what a command is about', async () => {
  expect(topicOf('cd x && git push -u origin main')).toBe('push')
  expect(topicOf('git add . && git commit -m "x"')).toBe('commit')
  expect(topicOf('npm test')).toBe('tests')
  expect(topicOf('npm run test:e2e')).toBe('tests')
  expect(topicOf('npm install left-pad')).toBe('install')
  expect(topicOf('rm -rf out')).toBe('remove')
  expect(topicOf('ls -la')).toBe(undefined)
  expect(topicOf('git checkout -b tuna')).toBe('branch')
  expect(topicOf('git switch -c tuna')).toBe('branch')
  expect(topicOf('git checkout main')).toBe(undefined)
  expect(topicOf('git merge tuna')).toBe('merge')
  expect(topicOf('gh pr merge 12 --squash')).toBe('merge')
  expect(topicOf('git merge --abort')).toBe(undefined)
  expect(topicOf('git merge-base a b')).toBe(undefined)
  expect(isPlainRun('cd x && npm test')).toBe(true)
  expect(isPlainRun('npm test | tail')).toBe(false)
})

test('he keeps at an activity, and goes back to it after speaking', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const hasYarn = async () => /@/.test((await look($))?.join('') ?? '')
  await $.command.run({ ...RUN, command: 'freddy', args: 'yarn' })
  await clock.advance(30000)
  expect(await hasYarn()).toBe(true)
  await $.command.run({ ...RUN, command: 'freddy', args: 'pet' })
  expect(await hasYarn()).toBe(false)
  await clock.advance(12000)
  expect(await hasYarn()).toBe(true)
  await clock.advance(45000)
  expect(await hasYarn()).toBe(true)
})

test('a click anywhere on him pets him, and three in a row melt him', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  for (const text of ['one', 'one\ntwo\nthree\nfour']) {
    for (let y = 0; y < 4; y++) {
      await clock.advance(60000) // so that each is a first pet
      expect((await look($, text))?.join('')).not.toMatch(/\^w\^/)
      const ui = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
      await ui.pointer({ type: 'down', x: 6, y, button: 'left' })
      expect(await ui.find({ type: 'Text', text: /▼/ })).toBeTruthy()
      await ui.unmount()
      expect((await look($, text))?.join('')).toMatch(/\^w\^/)
      await $.command.run({ ...RUN, command: 'freddy', args: 'loaf' })
    }
  }
  await clock.advance(60000)
  const ui = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  for (let n = 0; n < 3; n++) await ui.pointer({ type: 'down', x: 3, y: 1, button: 'left' })
  await ui.unmount()
  expect((await look($, 'one'))?.join('')).toMatch(/\(_\)_____\(_\)/)
})

test('his blank cells take clicks, and the air over him does not', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  await $.command.run({ ...RUN, command: 'freddy', args: 'walk' })
  await (await $.ui.mount({ ...LINE, props: { ...LINE.props, text: 'a\nb\nc\nd\ne' }, surface: 'terminal' })).unmount()
  const ui = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  const rows = [((await ui.drawn({ in: 'freddy' })) as { children?: unknown }).children].flat().map(r => JSON.stringify(r))
  await ui.unmount()
  const him = rows.slice(-4).join('')
  expect(him).toMatch(/\u00a0/)
  expect(him).not.toMatch(/ [^"]* "|"[^"]* [^"]*"/)
  expect(rows.slice(0, -4).join('')).not.toMatch(/\u00a0/)
})

test('every pose keeps his width', async () => {
  for (const pose of POSES) {
    for (let f = 0; f < 90; f++) {
      const rows = sprite(pose, f)
      expect(rows.length).toBe(4)
      for (const row of rows) expect(`${pose} ${f}: ${[...row].length}`).toBe(`${pose} ${f}: 13`)
    }
  }
})

test('with a taller status line he stands at the bottom and uses the rest', async () => {
  for (const pose of POSES) {
    for (const air of [0, 1, 2, 4]) {
      for (let f = 0; f < 90; f++) {
        const rows = scene(pose, f, air)
        expect(rows.length).toBe(4 + air)
        for (const row of rows) expect(`${pose} ${f}: ${[...row].length}`).toBe(`${pose} ${f}: 13`)
        if (pose !== 'pouncing' && pose !== 'yarn') expect(rows.slice(air)).toEqual(sprite(pose, f))
        expect(rows.join('\n')).not.toMatch(/\^ <|> <|>  <|"/)
      }
    }
  }
})

test('he is four rows tall under a status line of any height', async ($, on) => {
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  mock.store(on)
  expect((await look($, 'one'))?.length).toBe(4)
  const rows = await look($, 'one\ntwo\nthree\nfour\nfive')
  expect((rows?.length ?? 0) >= 6).toBe(true)
  expect(rows?.at(-1)).toMatch(/\(_u___u_\)/)
  expect(rows?.at(-4)).toMatch(/\/\\_\/\\/)
})

test('the red dot is before his face, not behind his tail', async () => {
  for (let f = 0; f < 90; f++) {
    for (const row of sprite('pouncing', f)) if (row.includes('•')) expect(row).toMatch(/^ ?• *(\(|\/\/)/)
  }
})

test('his box has one floor at any height', async () => {
  for (const air of [0, 1, 2, 3]) {
    for (let f = 0; f < 32; f++) expect(scene('boxed', f, air).filter(r => /└─+┘/.test(r)).length).toBe(1)
  }
})

test('no pose is drawn with the paws people misread', async () => {
  for (const pose of POSES) for (let f = 0; f < 90; f++) expect(sprite(pose, f).join('\n')).not.toMatch(/\^ <|> <|>  <|"/)
})

test('a window joins what he is already doing, and shares what it starts', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const boxed = { action: 'boxed', line: 'x', since: 990_000, until: 1_060_000 }
  const shared = new Map<string, unknown>([['activity-2', boxed]])
  on('store.get', (_, e) => ({ value: shared.get(e.key) }))
  on('store.set', (_, e) => {
    shared.set(e.key, e.value)
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const sees = async (text: RegExp) => text.test((await look($))?.join('') ?? '')
  expect(await sees(/└─+┘/)).toBe(true)
  expect(shared.get('activity-2')).toEqual(boxed)
  await clock.advance(30000)
  expect(await sees(/└─+┘/)).toBe(true)
  await $.command.run({ ...RUN, command: 'freddy', args: 'loaf' })
  expect(JSON.stringify(shared.get('activity-2'))).toMatch(/loafing/)
  expect(await sees(/\(________\)/)).toBe(true)
})

test('an activity only a newer window knows is left alone', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const newer = { action: 'surfing', line: 'x', since: 990_000, until: 1_060_000 }
  const shared = new Map<string, unknown>([['activity-2', newer]])
  on('store.get', (_, e) => ({ value: shared.get(e.key) }))
  on('store.set', (_, e) => {
    shared.set(e.key, e.value)
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(30000)
  expect(shared.get('activity-2')).toEqual(newer)
  expect((await look($))?.[0]).toMatch(/\/\\_\/\\/)
})

test('he eats the fish in three bites, and the bowl stays', async () => {
  const fish = (f: number) => (/[<>]+(?= *$)/.exec(sprite('eating', f)[2] ?? '') ?? [''])[0]
  expect([0, 3, 7, 11, 15].map(fish)).toEqual(['><>', '<>', '>', '', ''])
  for (let f = 0; f < 40; f++) expect(sprite('eating', f)[3]).toMatch(/╰──╯/)
})

test('a tick under way does not cut off what he starts to say', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const shared = new Map<string, unknown>([['activity-2', { action: 'loafing', line: 'x', since: 990_000, until: 1_060_000 }]])
  let speak: (() => Promise<unknown>) | undefined
  on('store.get', async (_, e) => {
    const go = speak
    speak = undefined
    await go?.() // he is told to talk while the tick reads the store
    return { value: shared.get(e.key) }
  })
  on('store.set', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await look($)
  speak = () => $.command.run({ ...RUN, command: 'freddy', args: 'talk' })
  await clock.advance(700)
  const bubble = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  expect(await bubble.find({ type: 'Text', text: /▼/ })).toBeTruthy()
  await bubble.unmount()
})

test('his back keeps still while he sleeps', async () => {
  const backs = new Set(Array.from({ length: 48 }, (_, f) => sprite('sleeping', f).slice(1, 3).join('|')))
  expect(backs.size).toBe(1)
})

test('the window has birds by day and the moon by night, and keeps its width', async () => {
  const all = (night: boolean) => Array.from({ length: 72 }, (_, f) => sprite('gazing', f, night))
  for (const rows of [...all(false), ...all(true)]) expect(rows.map(r => [...r].length)).toEqual([13, 13, 13, 13])
  const [day, night] = [all(false).flat().join(''), all(true).flat().join('')]
  expect([/☼/, /v/, /☾/].map(x => x.test(day))).toEqual([true, true, false])
  expect([/☼/, /v/, /☾/].map(x => x.test(night))).toEqual([false, false, true])
})

test('he loafs on a table', async () => {
  for (let f = 0; f < 16; f++) expect(sprite('loafing', f)[3]).toMatch(/^ ┬─+┬ $/)
})

test('he has a belly in every part of a stretch', async () => {
  for (let f = 2; f < 11; f++) expect(sprite('stretching', f)[3]).toMatch(/___/)
})

test('he knows lunch and the holidays', async () => {
  expect(occasions(new Date(2027, 0, 1, 10))).toContain('newYear')
  expect(occasions(new Date(2027, 0, 2, 10))).not.toContain('newYear')
  expect(occasions(new Date(2027, 9, 31, 10))).toContain('halloween')
  expect(occasions(new Date(2027, 11, 25, 10))).toContain('tree')
  expect(occasions(new Date(2027, 11, 26, 10))).not.toContain('tree')
  expect(occasions(new Date(2027, 5, 2, 12))).toEqual(['lunch'])
  expect(occasions(new Date(2027, 5, 2, 13))).toEqual([])
})

test('he welcomes you back after half an hour, and not before', async ($, on) => {
  const clock = mock.clock(on, { now: 100_000_000 })
  const shared = new Map<string, unknown>([
    ['lastActive', 100_000_000 - 40 * 60000],
    // Busy, so that he makes no remark of his own meanwhile
    ['activity-2', { action: 'loafing', line: 'x', since: 99_990_000, until: 100_110_000 }],
  ])
  on('store.get', (_, e) => ({ value: shared.get(e.key) }))
  on('store.set', (_, e) => {
    shared.set(e.key, e.value)
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const bubble = async () => {
    const ui = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
    const said = await ui.find({ type: 'Text', text: /You came back|Quiet in here/ })
    await ui.unmount()
    return said
  }
  await look($)
  await $.prompt.submit({ text: 'hi' })
  expect(await bubble()).toBeTruthy()
  await clock.advance(60000)
  await $.prompt.submit({ text: 'again' })
  expect(await bubble()).toBeFalsy()
})
