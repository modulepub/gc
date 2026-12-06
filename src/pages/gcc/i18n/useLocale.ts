import { ref, watch } from 'vue'
import { LOCALE_OPTIONS, LOCALE_ORDER, MESSAGES, type LocaleCode, type MessageKey } from './messages'

const STORAGE_KEY = 'gcc-locale'

function readStored(): LocaleCode {
  if (typeof localStorage === 'undefined')
    return 'zh-Hans'
  const saved = localStorage.getItem(STORAGE_KEY)
  return LOCALE_ORDER.includes(saved as LocaleCode) ? saved as LocaleCode : 'zh-Hans'
}

export const locale = ref<LocaleCode>(readStored())

function htmlLang(code: LocaleCode): string {
  if (code === 'zh-Hans')
    return 'zh-CN'
  if (code === 'zh-Hant')
    return 'zh-TW'
  return code
}

watch(locale, (code) => {
  if (typeof localStorage !== 'undefined')
    localStorage.setItem(STORAGE_KEY, code)
  if (typeof document === 'undefined')
    return
  document.documentElement.lang = htmlLang(code)
  document.title = MESSAGES[code].brand
}, { immediate: true })

export function translate(key: MessageKey, vars?: Record<string, string | number>): string {
  const pack = MESSAGES[locale.value] || MESSAGES['zh-Hans']
  let text = pack[key] || MESSAGES['zh-Hans'][key] || key
  if (vars) {
    for (const [name, value] of Object.entries(vars))
      text = text.split(`{${name}}`).join(String(value))
  }
  return text
}

export function useLocale() {
  function setLocale(code: LocaleCode): void {
    locale.value = code
  }

  return {
    locale,
    locales: LOCALE_OPTIONS,
    setLocale,
    t: translate,
  }
}

export type ProjectCopy = { name: string, summary: string, industry: string, body?: string }

export function localizeProject(
  project: { name: string, summary: string, industry: string, locales?: ProjectCopy[] },
  code: LocaleCode = locale.value,
): ProjectCopy {
  const index = LOCALE_ORDER.indexOf(code)
  const copies = project.locales || []
  const preferred = index >= 0 ? copies[index] : undefined
  const simplified = copies[LOCALE_ORDER.indexOf('zh-Hans')]
  const picked = [preferred, simplified, ...copies].find(item => item && item.name.trim())
  if (picked && picked.name.trim())
    return picked
  return { name: project.name, summary: project.summary, industry: project.industry, body: '' }
}
