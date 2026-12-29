
export type Action =
  | 'sleeping' // curled up
  | 'dozing' // sitting up
  | 'commenting'
  | 'yarn'
  | 'grooming'
  | 'observing'
  | 'stretching'
  | 'pouncing'
  | 'loafing'
  | 'boxed'
  | 'walking'
  | 'petted'
  | 'flopped'

export type Freddy = {
  action: Action
  frame: number
  line: string
  until: number
}

export type ChatLine = { who: 'you' | 'freddy'; text: string }

declare module 'claude-code' {
  interface PluginState {
    freddy: {
      cat: Shaped<Freddy>
      isHidden: boolean
      chat: Shaped<readonly ChatLine[]>
      isThinking: boolean
    }
  }
}
