import { readFileSync } from 'node:fs'

export function parseServerConfig(input: unknown): string {
  if (!input || typeof input !== 'object' || !('url' in input) || typeof input.url !== 'string') {
    throw new Error('Cấu hình cần có trường url dạng chuỗi.')
  }
  if (!input.url.trim()) return ''
  const url = new URL(input.url.trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('URL server phải là HTTP/HTTPS, không chứa tài khoản, query hoặc fragment.')
  }
  return url.href.endsWith('/') ? url.href : `${url.href}/`
}

export function readServerConfig(file: string): string {
  return parseServerConfig(JSON.parse(readFileSync(file, 'utf8')))
}
