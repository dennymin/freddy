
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
  | 'eating'
  | 'gazing' // out of the window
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

// What he is doing in every window, as the store keeps it
export type Activity = {
  action: Action
  line: string
  since: number
  until: number
  back?: { action: Action; line: string; left: number } // what petting broke off
}

declare module 'claude-code' {
  interface PluginState {
    freddy: {
      cat: Shaped<Freddy>
      isHidden: boolean
    }
  }
}
