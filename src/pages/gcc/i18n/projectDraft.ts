import { LOCALE_ORDER, type LocaleCode } from './messages'

export type LocaleDraft = { name: string, industry: string, summary: string, body: string }

export type ProjectDraft = {
  code: string
  docs: Record<LocaleCode, LocaleDraft>
}

const STORAGE_KEY = 'gcc-project-create-draft'

export function emptyDraft(): ProjectDraft {
  const docs = {} as Record<LocaleCode, LocaleDraft>
  for (const code of LOCALE_ORDER)
    docs[code] = { name: '', industry: '', summary: '', body: '' }
  return { code: '', docs }
}

export function localeFilled(doc: LocaleDraft): boolean {
  return !!doc.name.trim() && !!doc.industry.trim() && !!doc.summary.trim() && !!doc.body.trim()
}

export function loadProjectDraft(): ProjectDraft {
  const blank = emptyDraft()
  if (typeof localStorage === 'undefined')
    return blank
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '')
    if (!raw || typeof raw !== 'object')
      return blank
    const docs = { ...blank.docs }
    for (const code of LOCALE_ORDER) {
      const item = raw.docs?.[code]
      if (!item)
        continue
      docs[code] = {
        name: String(item.name || ''),
        industry: String(item.industry || ''),
        summary: String(item.summary || ''),
        body: String(item.body || ''),
      }
    }
    return { code: String(raw.code || ''), docs }
  }
  catch {
    return blank
  }
}

export function saveProjectDraft(draft: ProjectDraft): void {
  if (typeof localStorage === 'undefined')
    return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
}

export function clearProjectDraft(): void {
  if (typeof localStorage === 'undefined')
    return
  localStorage.removeItem(STORAGE_KEY)
}
