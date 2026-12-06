import { marked } from 'marked'

marked.setOptions({ gfm: true, breaks: true })

export function renderMarkdown(source: string): string {
  const safe = String(source || '').replace(/[&<>]/g, (char) => {
    if (char === '&')
      return '&amp;'
    if (char === '<')
      return '&lt;'
    return '&gt;'
  })
  return marked.parse(safe, { async: false }) as string
}
