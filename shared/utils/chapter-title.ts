const numberedTitle = /^(.+?)\s*篇?\s*(第[〇零一二三四五六七八九十百千廿卅卌\d]+)$/u

/** Move a trailing chapter ordinal in front, e.g. 「上古天真论篇第一」→「第一篇 · 上古天真论」. */
export function formatChapterTitle(title: string) {
  const matched = title.match(numberedTitle)
  if (!matched) return title
  const [, name, ordinal] = matched
  return `${ordinal}篇 · ${name}`
}
