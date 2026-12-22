import { createAtom } from './atom'

interface Message {
  text: string
  undo?: () => void
}

const message = createAtom<Message | null>(null)

export const useMessage = message.use
export const clearMessage = () => message.set(null)

/** Says what just happened. Pass `undo` when it can be taken back. */
export function toast(text: string, undo?: () => void) {
  message.set({ text, undo })
}
