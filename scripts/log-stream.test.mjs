import assert from 'node:assert/strict'
import test from 'node:test'
import { createLogBuffer } from '../src/features/logs/buffer.ts'
import {
  compileFindPattern,
  formatLogMessage,
  normalizeEscapedNewlines,
  parseStructuredMessageBlocks,
  splitHighlightParts,
  splitLongUrls,
  tokenizeJson
} from '../src/features/logs/utils.ts'
import { openLogEventStream } from '../src/api/logs/stream.ts'

test('bursts are coalesced in order with a bounded backlog and clear cancels pending output', () => {
  const frames = []
  const buffer = createLogBuffer(entries => frames.push(entries), 1000)
  for (let i = 0; i < 2000; i++) buffer.enqueue([i])
  assert.equal(frames.length, 0)
  buffer.flush()
  assert.deepEqual(frames, [Array.from({ length: 1000 }, (_, i) => i + 1000)])
  buffer.enqueue([2000])
  buffer.clear()
  buffer.flush()
  assert.equal(frames.length, 1)
})

test('a lone log is delivered without waiting for another message', async () => {
  const entries = await new Promise(resolve => {
    const buffer = createLogBuffer(resolve)
    buffer.enqueue(['single'])
  })
  assert.deepEqual(entries, ['single'])
})

test('SSE supports history, reconnect errors, malformed data and explicit shutdown', t => {
  let instance
  const previous = globalThis.EventSource
  globalThis.EventSource = class {
    constructor(url) { this.url = url; instance = this }
    close() { this.closed = true }
  }
  t.after(() => { globalThis.EventSource = previous })
  const messages = []
  let opened = 0, errors = 0, invalid = 0
  const stop = openLogEventStream('https://host/api/v1/logs/stream?token=test', {
    message: message => messages.push(message),
    open: () => opened++, error: () => errors++, invalid: () => invalid++
  })
  instance.onopen()
  instance.onmessage({ data: JSON.stringify({ type: 'history', data: ['old'] }) })
  instance.onerror()
  instance.onopen()
  instance.onmessage({ data: JSON.stringify({ type: 'history', data: ['reconnected'] }) })
  instance.onmessage({ data: JSON.stringify({ type: 'logs', data: ['live'] }) })
  instance.onmessage({ data: 'bad json' })
  instance.onmessage({ data: JSON.stringify({ type: 'logs' }) })
  assert.equal(opened, 2)
  assert.equal(errors, 1)
  assert.equal(invalid, 2)
  assert.deepEqual(messages.map(message => message.data), [['old'], ['reconnected'], ['live']])
  stop()
  assert.equal(instance.closed, true)
  assert.equal(instance.onmessage, null)
  assert.equal(instance.onerror, null)
})

test('formatLogMessage hides recorded group and user IDs in headers without touching bodies or bare IDs', () => {
  assert.equal(
    formatLogMessage('收到群消息 测试群(123) 群名片(456)发送: 你好(789)', false),
    '收到群消息 测试群 群名片发送: 你好(789)'
  )
  assert.equal(
    formatLogMessage('收到群消息 测试群(123) 群名片(456)发送: 你好(789)', true),
    '收到群消息 测试群(123) 群名片(456)发送: 你好(789)'
  )
  assert.equal(
    formatLogMessage('收到群消息 测试群(摸鱼)(123456) 群名片(vip)(789012)发送: hi', false),
    '收到群消息 测试群(摸鱼) 群名片(vip)发送: hi'
  )
  assert.equal(
    formatLogMessage('收到私聊消息 用户名(456)发送: hello (123)', false),
    '收到私聊消息 用户名发送: hello (123)'
  )
  assert.equal(
    formatLogMessage('收到群消息 123 456发送: hello', false),
    '收到群消息 123 456发送: hello'
  )
  assert.equal(
    formatLogMessage('收到群消息编辑 测试群(123) 群名片(456)编辑消息: test(1)', false),
    '收到群消息编辑 测试群 群名片编辑消息: test(1)'
  )
  assert.equal(
    formatLogMessage('收到事件 [qq:notice] @测试群(123)', false),
    '收到事件 [qq:notice] @测试群'
  )
  assert.equal(
    formatLogMessage('发送群消息 示例群聊(100000001): 你好呀～', false),
    '发送群消息 示例群聊: 你好呀～'
  )
  assert.equal(
    formatLogMessage('收到群消息 A:B(123) 小明(456)发送: ok', false),
    '收到群消息 A:B 小明发送: ok'
  )
  assert.equal(
    formatLogMessage('插件加载完成 (12ms)', false),
    '插件加载完成 (12ms)'
  )
})

test('compileFindPattern and splitHighlightParts handle plain text, case sensitivity and regex safely', () => {
  const plain = compileFindPattern('err')
  assert.equal(plain.invalid, false)
  assert.deepEqual(splitHighlightParts('Error and err', plain.regex, true), [
    { text: 'Err', hit: true, active: true },
    { text: 'or and ', hit: false },
    { text: 'err', hit: true, active: true }
  ])

  const sensitive = compileFindPattern('err', { caseSensitive: true })
  assert.deepEqual(splitHighlightParts('Error and err', sensitive.regex), [
    { text: 'Error and ', hit: false },
    { text: 'err', hit: true, active: false }
  ])

  const regex = compileFindPattern('\\d+ms', { regex: true })
  assert.equal(regex.invalid, false)
  assert.deepEqual(splitHighlightParts('done in 42ms!', regex.regex), [
    { text: 'done in ', hit: false },
    { text: '42ms', hit: true, active: false },
    { text: '!', hit: false }
  ])

  const invalid = compileFindPattern('[unclosed', { regex: true })
  assert.equal(invalid.invalid, true)
  assert.equal(invalid.regex, null)
})

test('parseStructuredMessageBlocks and tokenizeJson beautify embedded JSON and leave plain text alone', () => {
  const plain = parseStructuredMessageBlocks('QQ Official gateway connected.')
  assert.deepEqual(plain, [{ type: 'text', text: 'QQ Official gateway connected.' }])

  const structured = parseStructuredMessageBlocks(
    'QQ Official structured message:\nmsg_elements:\n[{"url":"https://a.test?x=1\\u0026y=2","size":42,"ok":true}]'
  )
  assert.equal(structured.length, 2)
  assert.equal(structured[0].type, 'text')
  assert.equal(structured[1].type, 'json')
  assert.ok(structured[1].text.includes('"url": "https://a.test?x=1&y=2"'))

  const tokens = tokenizeJson('{"k": "v", "n": 42, "b": true, "z": null}')
  assert.ok(tokens.some(t => t.kind === 'key' && t.text === '"k"'))
  assert.ok(tokens.some(t => t.kind === 'string' && t.text === '"v"'))
  assert.ok(tokens.some(t => t.kind === 'number' && t.text === '42'))
  assert.ok(tokens.some(t => t.kind === 'boolean' && t.text === 'true'))
  assert.ok(tokens.some(t => t.kind === 'null' && t.text === 'null'))
})

test('normalizeEscapedNewlines decodes literal newlines without corrupting Windows paths', () => {
  assert.equal(
    normalizeEscapedNewlines('[群聊的聊天记录]\\n=== 消息 1 ===\\n内容'),
    '[群聊的聊天记录]\n=== 消息 1 ===\n内容'
  )
  const winPath = '插件加载成功: MyParser (C:\\Users\\JustMe\\Shirobot\\Core\\bin\\Debug\\net11.0\\plugins\\MyParser.dll)'
  assert.equal(normalizeEscapedNewlines(winPath), winPath)
})

test('splitLongUrls folds long media URLs cleanly and preserves short URLs', () => {
  const short = splitLongUrls('open https://shiroka.org now')
  assert.deepEqual(short, [{ type: 'text', text: 'open https://shiroka.org now' }])

  const longUrl = 'https://multimedia.nt.qq.com.cn/download?appid=1407&fileid=EhQN-J6b5jH_SsMvvLAqO7I&rkey=CAESMC8RyE2Y&spec=0'
  const folded = splitLongUrls(`[图片: ${longUrl}]`)
  assert.equal(folded.length, 3)
  assert.equal(folded[1].type, 'url')
  assert.equal(folded[1].text, longUrl)
  assert.equal(folded[1].label, 'multimedia.nt.qq.com.cn/download?…')
})
