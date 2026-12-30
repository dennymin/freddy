import { expect, mock, test } from 'claude-code/testing'

import { FACE, scene, sprite } from './register'
import { LINES, MAX_LINE, topicOf } from './lines'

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

test('Freddy sits in the status line and answers /freddy', async ($, on) => {
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  mock.store(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  // He starts at random, and some poses leave his top row empty.
  await $.command.run({ ...RUN, command: 'freddy', args: 'watch' })
  let ui = await $.ui.mount({ ...LINE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /\/\\_\/\\/ })).toBeTruthy()
  await ui.unmount()

  await $.command.run({ ...RUN, command: 'freddy', args: 'yarn' })
  ui = await $.ui.mount({ ...LINE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /\/\\_\/\\/ })).toBeTruthy()
  await ui.unmount()
  const paws = await $.ui.mount({ ...HINT, surface: 'terminal' })
  expect(await paws.find({ type: 'Text', text: /@/ })).toBeTruthy()
  expect(await paws.find({ type: 'Text', text: /^Freddy$/ })).toBeTruthy()
  await paws.unmount()

  await $.command.run({ ...RUN, command: 'freddy', args: 'talk' })
  const bubble = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  expect(await bubble.find({ type: 'Text', text: /▼/ })).toBeTruthy()
  await bubble.unmount()

  await $.command.run({ ...RUN, command: 'freddy', args: 'hide' })
  ui = await $.ui.mount({ ...LINE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /\/\\_\/\\/ })).toBeFalsy()
  await ui.unmount()
})

test('with one row to spare Freddy shrinks to his face', async ($, on) => {
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  mock.store(on)
  const ui = await $.ui.mount({ ...LINE, props: { ...LINE.props, maxRows: 1 }, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /=o\.o=/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /\/\\_\/\\/ })).toBeFalsy()
  await ui.unmount()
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
})

test('he keeps at an activity, and goes back to it after speaking', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'freddy' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  // The hint draws his lower part only once the status line has been drawn.
  await (await $.ui.mount({ ...LINE, surface: 'terminal' })).unmount()
  const hasYarn = async () => {
    const paws = await $.ui.mount({ ...HINT, surface: 'terminal' })
    const found = await paws.find({ type: 'Text', text: /@/ })
    await paws.unmount()
    return Boolean(found)
  }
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

test('a click pets him, and three in a row melt him', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const isDrawn = async (text: RegExp) => {
    const line = await $.ui.mount({ ...LINE, props: { ...LINE.props, text: 'one\ntwo\nthree\nfour' }, surface: 'terminal' })
    const found = await line.find({ type: 'Text', text })
    await line.unmount()
    return Boolean(found)
  }
  expect(await isDrawn(/\^w\^/)).toBe(false)
  await (await $.ui.mount({ ...LINE, surface: 'terminal' })).unmount()
  const ui = await $.ui.mount({ ...HINT, surface: 'terminal' })
  await ui.press({ key: 'pet-0' })
  expect(await ui.find({ type: 'Text', text: /\^w\^/ })).toBeTruthy()
  const bubble = await $.ui.mount({ ...BUBBLE, surface: 'terminal' })
  expect(await bubble.find({ type: 'Text', text: /▼/ })).toBeTruthy()
  await bubble.unmount()
  await ui.press({ key: 'pet-1' })
  await ui.press({ key: 'pet-0' })
  expect(await ui.find({ type: 'Text', text: /\(_________\)/ })).toBeTruthy()
  await ui.unmount()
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
  // How many status lines there are, and whether his face is drawn beside the hint.
  for (const [text, isFaceLow] of [['one', true], ['one\ntwo\nthree\nfour', false]] as const) {
    const line = await $.ui.mount({ ...LINE, props: { ...LINE.props, text }, surface: 'terminal' })
    expect(await line.find({ type: 'Text', text: /\/\\_\/\\/ })).toBeTruthy()
    expect(Boolean(await line.find({ type: 'Text', text: /\( ... \)/ }))).toBe(!isFaceLow)
    await line.unmount()
    const hint = await $.ui.mount({ ...HINT, surface: 'terminal' })
    expect(Boolean(await hint.find({ type: 'Text', text: /\( ... \)/ }))).toBe(isFaceLow)
    expect(await hint.find({ type: 'Text', text: /\(_______\)/ })).toBeTruthy()
    await hint.unmount()
  }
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
  const sees = async (text: RegExp) => {
    await (await $.ui.mount({ ...LINE, surface: 'terminal' })).unmount()
    const hint = await $.ui.mount({ ...HINT, surface: 'terminal' })
    const found = await hint.find({ type: 'Text', text })
    await hint.unmount()
    return Boolean(found)
  }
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
  const line = await $.ui.mount({ ...LINE, surface: 'terminal' })
  expect(await line.find({ type: 'Text', text: /\/\\_\/\\/ })).toBeTruthy()
  await line.unmount()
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
