import { expect, mock, test } from 'claude-code/testing'

import { FACE, sprite } from './register'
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

test('/freddy chat opens his pane, and he answers there', async ($, on) => {
  const asked: string[] = []
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('model.complete', (_, e) => {
    asked.push(e.prompt)
    return { value: { isAnswered: true, text: 'Tuna, please.', usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }
  })
  const done = await $.command.run({ ...RUN, command: 'freddy', args: 'chat What Would You Like?' })
  expect(done.isTextDisplayOnly).toBe(true)
  expect(asked.length).toBe(1)
  expect(asked[0]).toMatch(/What Would You Like\?/)
  const ui = await $.ui.mount({
    plugin: 'freddy',
    component: 'Pane',
    requestId: 'freddy-chat',
    props: { title: 'Freddy', isFocused: true, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
    surface: 'terminal',
  })
  expect(await ui.find({ type: 'Text', text: /Tuna, please/ })).toBeTruthy()
  await ui.input({ key: 'say-1', text: 'And for dessert?' })
  expect(asked.length).toBe(2)
  await ui.unmount()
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
      expect(rows.length).toBe(3)
      for (const row of rows) expect(`${pose} ${f}: ${[...row].length}`).toBe(`${pose} ${f}: 13`)
    }
  }
})

test('no pose is drawn with the paws people misread', async () => {
  for (const pose of POSES) for (let f = 0; f < 90; f++) expect(sprite(pose, f).join('\n')).not.toMatch(/\^ <|> <|>  <|"/)
})

test('a window joins what he is already doing, and shares what it starts', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const boxed = { action: 'boxed', line: 'x', since: 990_000, until: 1_060_000 }
  const shared = new Map<string, unknown>([['activity', boxed]])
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
  expect(await sees(/\|_______\|/)).toBe(true)
  expect(shared.get('activity')).toEqual(boxed)
  await clock.advance(30000)
  expect(await sees(/\|_______\|/)).toBe(true)
  await $.command.run({ ...RUN, command: 'freddy', args: 'loaf' })
  expect(JSON.stringify(shared.get('activity'))).toMatch(/loafing/)
  expect(await sees(/\(________\)/)).toBe(true)
})
