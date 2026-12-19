import { fileURLToPath } from 'node:url'
import { readLibrary } from './library.ts'

try {
  const books = readLibrary(fileURLToPath(new URL('../content/books/', import.meta.url)))
  for (const { book, chapters } of books) {
    const paragraphs = chapters.reduce((total, chapter) => total + chapter.paragraphs.length, 0)
    console.log(`《${book.title}》：${chapters.length} 篇，${paragraphs} 段`)
  }
  console.log(`内容校验通过：${books.length} 种典籍`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
