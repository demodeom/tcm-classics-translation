export function chaptersPath(bookId: string) {
  return `/books/${bookId}/chapters/`
}

export function chapterPath(bookId: string, chapterId: string) {
  return `${chaptersPath(bookId)}${chapterId}/`
}
