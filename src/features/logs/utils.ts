import type { LogKind, LogSourceFilter, RuntimeLog } from './types'

export const kindOptions: Array<{ label: string; value: 'ALL' | LogKind }> = [
  { label: '全部', value: 'ALL' },
  { label: '消息', value: 'message' },
  { label: '插件', value: 'plugin' },
  { label: '系统', value: 'system' }
]

export function kindLabel(kind: LogKind) {
  return {
    message: '消息',
    plugin: '插件',
    system: '系统'
  }[kind]
}

export function lastOutput(logs: RuntimeLog[], source: string) {
  for (let index = logs.length - 1; index >= 0; index -= 1) {
    const log = logs[index]
    if (log.source === source) return log.message
  }
  return '暂无输出'
}

const MESSAGE_ACTION_RE = /^(?<lead>(?:收到|发送)(?:群消息编辑|私聊消息编辑|群消息|私聊消息|消息)[^\r\n]*?)(?<sep>编辑消息:|发送:)(?<body>[\s\S]*)$/
const MESSAGE_COLON_RE = /^(?<lead>(?:收到|发送)(?:群消息|私聊消息|消息)[^\r\n]*?)(?<sep>[:：])(?<body>[\s\S]*)$/
const PLATFORM_EVENT_CHANNEL_RE = /^(?<lead>收到[^\r\n]*?\s+\[[^\]\r\n]+\]\s+@)(?<name>[^\r\n]+?)\((?<id>[A-Za-z0-9._:@%+-]+)\)$/

/**
 * Toggle display of recorded `(id)` suffixes in channel/sender headers.
 * Leaves message bodies, non-message logs, and bare IDs (when no display name exists) intact.
 */
export function formatLogMessage(message: string, showIds: boolean): string {
  if (showIds || !message) return message

  const platformMatch = PLATFORM_EVENT_CHANNEL_RE.exec(message)
  if (platformMatch?.groups) {
    return `${platformMatch.groups.lead}${platformMatch.groups.name}`
  }

  const match = MESSAGE_ACTION_RE.exec(message) ?? MESSAGE_COLON_RE.exec(message)
  if (!match?.groups) return message

  const { lead, sep, body } = match.groups
  const cleanedLead = lead.replace(/(?<=\S)\([A-Za-z0-9._:@%+-]+\)(?=\s|$)/g, '')
  return `${cleanedLead}${sep}${body}`
}

export interface TextHighlightPart {
  text: string
  hit: boolean
  active?: boolean
}

export interface FindQueryOptions {
  caseSensitive?: boolean
  regex?: boolean
}

/**
 * Compile a Kitty-style quick-find matcher safely (returns null for empty query,
 * and `invalid: true` for malformed regex without throwing).
 */
export function compileFindPattern(
  query: string,
  options: FindQueryOptions = {}
): { regex: RegExp | null; invalid: boolean } {
  if (!query) return { regex: null, invalid: false }
  const flags = options.caseSensitive ? 'g' : 'gi'
  if (options.regex) {
    try {
      return { regex: new RegExp(query, flags), invalid: false }
    } catch {
      return { regex: null, invalid: true }
    }
  }
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return { regex: new RegExp(escaped, flags), invalid: false }
}

/**
 * Split a log line into highlighted parts for a compiled pattern.
 * When `active` is true, match spans are flagged for bright active styling.
 */
export function splitHighlightParts(
  text: string,
  pattern: RegExp | null,
  active = false
): TextHighlightPart[] {
  if (!pattern || !text) return [{ text, hit: false }]
  const parts: TextHighlightPart[] = []
  const matcher = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`)
  let lastIndex = 0
  let guard = 0
  for (let match = matcher.exec(text); match !== null && guard < 200; match = matcher.exec(text), guard += 1) {
    const start = match.index
    const value = match[0]
    if (value.length === 0) {
      matcher.lastIndex += 1
      continue
    }
    if (start > lastIndex) parts.push({ text: text.slice(lastIndex, start), hit: false })
    parts.push({ text: value, hit: true, active })
    lastIndex = start + value.length
  }
  if (lastIndex < text.length) parts.push({ text: text.slice(lastIndex), hit: false })
  return parts.length ? parts : [{ text, hit: false }]
}

export type JsonTokenKind = 'plain' | 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct'

export interface JsonToken {
  kind: JsonTokenKind
  text: string
  shortUrl?: string
}

export interface TextUrlSegment {
  type: 'text' | 'url'
  text: string
  label?: string
}

export interface FormattedMessageBlock {
  type: 'text' | 'json'
  text: string
}

const WINDOWS_PATH_OR_ESCAPED_NL_RE = /([A-Za-z]:\\[^\s"'<>|]+)|\\r\\n|\\n/g

/**
 * Turn literal escaped `\n` / `\r\n` sequences (e.g. forwarded QQ chat summaries,
 * security alert bodies) into real line breaks while preserving Windows paths like `C:\...\net11.0\`.
 */
export function normalizeEscapedNewlines(text: string): string {
  if (!text || (!text.includes('\\n') && !text.includes('\\r\\n'))) return text
  return text.replace(WINDOWS_PATH_OR_ESCAPED_NL_RE, (_match, winPath: string | undefined) => {
    if (winPath) return winPath
    return '\n'
  })
}

const LONG_URL_RE = /https?:\/\/[^\s\]"'<>]+/g

export function shortenUrlLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl)
    const pathPart = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : ''
    const hasQuery = Boolean(parsed.search || parsed.hash)
    const compactPath = pathPart.length > 22 ? `${pathPart.slice(0, 22)}…` : pathPart
    return `${parsed.host}${compactPath}${hasQuery ? '?…' : ''}`
  } catch {
    return `${rawUrl.slice(0, 42)}…`
  }
}

/**
 * Split plain text so long http(s) URLs (> 72 chars) can render collapsed by default
 * while preserving the exact original text for copy and search.
 */
export function splitLongUrls(text: string, threshold = 72): TextUrlSegment[] {
  if (!text || (!text.includes('http://') && !text.includes('https://'))) {
    return [{ type: 'text', text }]
  }
  const parts: TextUrlSegment[] = []
  let lastIndex = 0
  LONG_URL_RE.lastIndex = 0
  for (let match = LONG_URL_RE.exec(text); match !== null; match = LONG_URL_RE.exec(text)) {
    const raw = match[0]
    if (raw.length <= threshold) continue
    if (match.index > lastIndex) {
      parts.push({ type: 'text', text: text.slice(lastIndex, match.index) })
    }
    parts.push({ type: 'url', text: raw, label: shortenUrlLabel(raw) })
    lastIndex = match.index + raw.length
  }
  if (parts.length === 0) return [{ type: 'text', text }]
  if (lastIndex < text.length) parts.push({ type: 'text', text: text.slice(lastIndex) })
  return parts
}

/**
 * Split a log message into plain text blocks and pretty-printed JSON blocks (2-space indented,
 * with `\u0026` etc. decoded naturally by JSON.parse/stringify).
 * Fast-paths ordinary messages without `{` or `[` so large logs stay instantaneous.
 */
export function parseStructuredMessageBlocks(message: string): FormattedMessageBlock[] {
  if (!message || message.length > 65536 || (!message.includes('{') && !message.includes('['))) {
    return [{ type: 'text', text: normalizeEscapedNewlines(message) }]
  }

  // Whole-message JSON or single-line JSONL object/array.
  const trimmed = message.trim()
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    const formatted = tryFormatJson(trimmed)
    if (formatted !== null) return [{ type: 'json', text: formatted }]
  }

  // Embedded multi-line JSON block(s) inside structured logs (e.g. `msg_elements:\n[ ... ]`).
  const blocks: FormattedMessageBlock[] = []
  let cursor = 0
  while (cursor < message.length) {
    const nextStart = findNextJsonStart(message, cursor)
    if (nextStart === -1) break
    const end = findMatchingJsonEnd(message, nextStart)
    if (end === -1) {
      cursor = nextStart + 1
      continue
    }
    const candidate = message.slice(nextStart, end + 1)
    const formatted = tryFormatJson(candidate)
    if (formatted === null) {
      cursor = nextStart + 1
      continue
    }
    const before = message.slice(cursor, nextStart).replace(/\n+$/, '')
    if (before) blocks.push({ type: 'text', text: normalizeEscapedNewlines(before) })
    blocks.push({ type: 'json', text: formatted })
    cursor = end + 1
    if (message[cursor] === '\n') cursor += 1
  }

  if (blocks.length === 0) return [{ type: 'text', text: normalizeEscapedNewlines(message) }]
  const tail = message.slice(cursor).replace(/^\n+/, '')
  if (tail) blocks.push({ type: 'text', text: normalizeEscapedNewlines(tail) })
  return blocks
}

function tryFormatJson(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed === null || typeof parsed !== 'object') return null
    return JSON.stringify(parsed, null, 2)
  } catch {
    return null
  }
}

function findNextJsonStart(text: string, from: number): number {
  for (let i = from; i < text.length; i += 1) {
    const ch = text[i]
    if (ch !== '{' && ch !== '[') continue
    // Require start-of-line or preceded by whitespace / colon so `[INFO]` / `capabilities=[...]` aren't misread.
    const prev = i === 0 ? '\n' : text[i - 1]
    if (prev === '\n' || prev === '\r' || prev === ' ' || prev === ':' || prev === '\t') {
      return i
    }
  }
  return -1
}

function findMatchingJsonEnd(text: string, start: number): number {
  const open = text[start]
  const close = open === '{' ? '}' : ']'
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
    } else if (ch === open) {
      depth += 1
    } else if (ch === close) {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

const JSON_TOKEN_RE = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}\[\],:])/g

/**
 * Safely tokenize pretty-printed JSON for CSS syntax highlighting without using `v-html`.
 */
export function tokenizeJson(text: string): JsonToken[] {
  const tokens: JsonToken[] = []
  let lastIndex = 0
  JSON_TOKEN_RE.lastIndex = 0
  for (let match = JSON_TOKEN_RE.exec(text); match !== null; match = JSON_TOKEN_RE.exec(text)) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', text: text.slice(lastIndex, match.index) })
    }
    if (match[1] !== undefined) {
      if (match[2] !== undefined) {
        tokens.push({ kind: 'key', text: match[1] })
        tokens.push({ kind: 'punct', text: match[2] })
      } else {
        const inner = match[1].slice(1, -1)
        const isLongUrl = (inner.startsWith('https://') || inner.startsWith('http://')) && inner.length > 84
        tokens.push({
          kind: 'string',
          text: match[1],
          shortUrl: isLongUrl ? shortenUrlLabel(inner) : undefined
        })
      }
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'boolean', text: match[3] })
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'null', text: match[4] })
    } else if (match[5] !== undefined) {
      tokens.push({ kind: 'number', text: match[5] })
    } else if (match[6] !== undefined) {
      tokens.push({ kind: 'punct', text: match[6] })
    }
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) tokens.push({ kind: 'plain', text: text.slice(lastIndex) })
  return tokens
}

export function createSourceFilters(logs: RuntimeLog[]): LogSourceFilter[] {
  const sources = [...new Set(logs.map(log => log.source))]
  return [
    {
      key: 'ALL',
      label: '全部来源',
      short: '*',
      description: '消息、插件、系统输出',
      count: logs.length
    },
    ...sources.map(source => ({
      key: source,
      label: source,
      short: source.slice(0, 2).toUpperCase(),
      description: lastOutput(logs, source),
      count: logs.filter(log => log.source === source).length
    }))
  ]
}
