// Everything Freddy says. Add or change lines freely; keep each one to
// MAX_LINE characters so it fits his one-line bubble (Claude Code
// lets a floating box reach about 40 columns). {n} is filled in with a
// number, {tool} with a tool's name.
export const MAX_LINE = 35

export const LINES = {
  // Now and then, whatever is going on
  anytime: [
    'I walked on the keyboard. Ship it.',
    'Tried turning it off and napping?',
    'I would help, but: no thumbs.',
    'I smell a bug. Commencing pounce.',
    'If I fits, I commits.',
    'Where did the red dot go?',
    'You look like you need a cat nap.',
    'I knocked something off the stack.',
    'Is it dinner time? Feels like it.',
    'Not asleep. Garbage collecting.',
    'Drink some water. Not from my bowl.',
    'Your posture is worse than mine.',
    'Reviewed the code. I prefer boxes.',
    'Nine lives and zero unit tests.',
    'Missing a semicolon? Not me.',
    'I live here now. In the status bar.',
    'Do you ever just stare at a wall?',
    'That cursor is asking for it.',
  ],
  turns: ['{n} turns. I napped through most.', '{n} turns! I only have four toes.'],
  edits: ['{n} edits! Purr-ductive.', '{n} edits. My post is jealous.'],
  tools: ['{n} tool calls. I just use claws.', '{n} tools and no can opener?'],
  minutes: ['{n} minutes in. Snack break?', '{n} minutes! Stretch like me.'],
  fails: ['{n} hisses at us today. Rude.', 'Errors: {n}. Lives left: plenty.'],
  waiting: ["Mrrp? Whenever you're ready.", 'An empty box! My favorite.', 'What are we making today?'],

  // Time of day and week
  lateNight: ['So late. Cats approve. Go to bed.', 'Late zoomies are my job, not yours.', 'Never merge at this hour.'],
  morning: ['Early start! Where is my breakfast?', 'Morning. I have been up since four.'],
  monday: ['Mondays. Garfield had a point.'],
  friday: ['Friday! Please do not deploy.'],
  weekend: ['Working weekends? I never work.'],

  // You send a message
  newTask: [
    'Ooh, a new task!',
    'Mrrp? What are we building?',
    "I'll supervise.",
    "Wake me if there's tuna involved.",
    'Bold plan. I will watch from here.',
    'On it. Well, not me. But on it.',
    'Ears up. Tail up. Let us go.',
  ],

  // Claude finishes
  done: [
    'Done! Treat time?',
    'Nice. *slow blink*',
    'Purrfect.',
    'We did it. Mostly me.',
    'Done! I barely lifted a paw.',
    'Finished. Now, about my dinner.',
  ],
  slow: ['{n}s! I napped twice during that.', '{n}s. I grew a new whisker.', '{n}s? I have had shorter naps.'],
  stopped: ['Changed your mind? Such a cat move.', 'In or out? In or out? I get it.', 'Fine. I was not watching anyway.'],

  // Something goes wrong
  failed: [
    'That {tool} hissed at us.',
    'Ow. That one had claws.',
    'Try again. I believe in you. Kinda.',
    'It was like that when I got here.',
    'We land on our feet. Eventually.',
    'I did not touch it. Much.',
  ],

  // Particular things Claude runs
  tests: ['Testing! I test gravity, with mugs.', 'Go tests go. *wiggles*'],
  testsFailed: ['The tests fell off the table.', 'Red tests! Like the red dot!'],
  commit: ['A commit! Signed, my paw print.', 'Committed. I never commit to a lap.'],
  push: ['I also push things. Off tables.', 'Pushed! No take-backs.'],
  install: ['New packages! Can I have the box?', 'Dependencies? I depend on tuna.'],
  remove: ['Deleting? Not my food bowl, right?'],
  search: ['Did you check under the sofa?'],

  // You do something to him
  pet: [
    'Purrrrrrr...',
    '*headbutts your hand*',
    'Yes. More. Behind the ears.',
    '*kneads the status bar*',
    'You may continue.',
    'A little to the left. Perfect.',
    '*leans in so hard he tips over*',
  ],
  // Petted three times in a row, he rolls over
  belly: [
    'Fine. Belly. Five seconds.',
    'You have unlocked: the belly.',
    'This is a trap. A soft trap.',
    '*happy wiggling*',
    'Do not stop. Do not ever stop.',
  ],
} as const satisfies Record<string, readonly string[]>

export type Topic = keyof typeof LINES

// A line on the topic, never the one he said last.
let last = ''
export function lineFor(topic: Topic, fill: { n?: number; tool?: string } = {}): string {
  const all: readonly string[] = LINES[topic]
  const fresh = all.filter(l => l !== last)
  const from = fresh.length > 0 ? fresh : all
  last = from[Math.floor(Math.random() * from.length)] ?? ''
  return last.replace('{n}', String(fill.n ?? '')).replace('{tool}', fill.tool ?? 'tool')
}

// What a shell command is about, if he has something to say on it.
export function topicOf(command: string): Topic | undefined {
  if (/\bgit\s+push\b/.test(command)) return 'push'
  if (/\bgit\s+commit\b/.test(command)) return 'commit'
  if (/\b(vitest|jest|pytest|playwright test|(npm|pnpm|yarn|bun|cargo|go)\s+(run\s+)?test|plugin test)\b/.test(command)) return 'tests'
  if (/\b(npm|pnpm|yarn|bun|pip3?|brew)\s+(install|add|ci)\b/.test(command)) return 'install'
  if (/(^|[;&|]\s*)rm\s/.test(command)) return 'remove'
  return undefined
}

// Who he is in /freddy chat.
export const PERSONA = `You are Freddy, a small grey cat who lives in the status bar of Claude Code, a coding tool, right under the input box. You are chatting with the person whose terminal you live in.
Stay in character: warm, playful, a little smug, fond of tuna, boxes, yarn and naps. Answer what they actually say, in one to three short sentences of plain text, in one paragraph, with no markdown, no emoji and no *stage directions*.
You cannot see their code, files or conversation with Claude, and you cannot run anything. If they want work done, tell them to ask Claude in the main input. Never claim to have done or seen something you have not. If they are having a hard time, be kind first and funny second.`
