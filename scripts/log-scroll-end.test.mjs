import assert from 'node:assert/strict'
import test from 'node:test'
import { jumpToLogEnd } from '../src/features/logs/scrollEnd.ts'

test('bottom jump tracks late multiline layout and stops on user input', () => {
  let frame
  const el = {
    scrollTop: 0, scrollHeight: 2405 * 24, clientHeight: 600,
    scrollTo({ top, behavior }) {
      assert.equal(behavior, 'instant')
      this.scrollTop = top
    }
  }
  const old = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]
  globalThis.requestAnimationFrame = cb => { frame = cb; return 1 }
  globalThis.cancelAnimationFrame = () => { frame = undefined }
  try {
    let finished = false
    jumpToLogEnd(el, () => { finished = true })
    for (const delta of [0, 16000, 0, 820, 0, 0, 0]) {
      assert.equal(finished, false)
      el.scrollHeight += delta
      frame()
      assert.equal(el.scrollTop, el.scrollHeight - el.clientHeight)
    }
    assert.equal(finished, true)
    const cancel = jumpToLogEnd(el, () => assert.fail('interrupted jump'))
    cancel()
    assert.equal(frame, undefined)
  } finally {
    ;[globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = old
  }
})
