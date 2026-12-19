import type { ReadingLanguage, ReadingText } from '#shared/types/library'

export const readingLanguages = [
  { value: 'simplified', label: '简体中文' },
  { value: 'original', label: '原文' },
] as const

const storageKey = 'classics-reading-language'

export function useReadingLanguage() {
  const language = useState<ReadingLanguage>('reading-language', () => 'simplified')
  const textLang = computed(() => language.value === 'simplified' ? 'zh-Hans' : 'zh-Hant')

  function setLanguage(value: unknown) {
    const option = readingLanguages.find(option => option.value === value)
    if (!option) return
    language.value = option.value
    try {
      localStorage.setItem(storageKey, option.value)
    } catch {
      // The selection still works for the current visit if storage is blocked.
    }
  }

  function restoreLanguage() {
    try {
      const saved = localStorage.getItem(storageKey)
      const option = readingLanguages.find(option => option.value === saved)
      if (option) language.value = option.value
    } catch {
      // Use the default when browser storage is unavailable.
    }
  }

  function text(value: ReadingText) {
    return value[language.value]
  }

  return { language, textLang, text, setLanguage, restoreLanguage }
}
