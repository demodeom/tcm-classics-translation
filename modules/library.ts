import { resolve } from 'node:path'
import { addTemplate, defineNuxtModule } from 'nuxt/kit'
import { readLibrary } from '../scripts/library.ts'
import { annotatedReadingText, modernText, readingText, simplifyText } from '../scripts/reading-text.ts'
import type { CatalogBook, ReadingChapter } from '../shared/types/library.ts'
import { chapterPath, chaptersPath } from '../shared/utils/library-paths.ts'

export default defineNuxtModule({
  meta: { name: 'classics-library' },
  setup(_options, nuxt) {
    const root = resolve(nuxt.options.rootDir, 'content/books')
    const library = readLibrary(root)
    const catalog: CatalogBook[] = library.map(({ book, chapters }) => ({
      id: book.id,
      title: modernText(book.title),
      author: book.author === undefined ? undefined : modernText(book.author),
      era: book.era === undefined ? undefined : modernText(book.era),
      summary: modernText(book.summary),
      parts: book.parts?.map(({ id, title }) => ({ id, title: modernText(title) })),
      chapters: chapters.map(({ id, title, partId, supplement }) => ({ id, title: readingText(title), partId, supplement })),
    }))
    addTemplate({
      filename: 'library-catalog.ts',
      write: true,
      getContents: () => `import type { CatalogBook } from '#shared/types/library'
const catalog: CatalogBook[] = ${JSON.stringify(catalog)}
export default catalog
`,
    })

    const chapterLoaders: string[] = []
    for (const { book, chapters } of library) {
      for (const chapter of chapters) {
        const key = `${book.id}/${chapter.id}`
        const file = `library-reading/${key}.json`
        const data: ReadingChapter = {
          introduction: chapter.introduction === undefined ? undefined : simplifyText(chapter.introduction),
          sections: chapter.sections?.map(({ startParagraphId, title }) => ({ startParagraphId, title: simplifyText(title) })),
          paragraphs: chapter.paragraphs.map(paragraph => ({
            id: paragraph.id,
            heading: paragraph.heading ? readingText(paragraph.heading) : undefined,
            original: annotatedReadingText(paragraph.original, paragraph.annotations),
            translation: paragraph.translation === null ? null : simplifyText(paragraph.translation),
            modernExplanation: paragraph.modernExplanation === undefined ? undefined : simplifyText(paragraph.modernExplanation),
          })),
          summary: chapter.summary === undefined ? undefined : simplifyText(chapter.summary),
          figures: chapter.figures?.map(figure => ({
            caption: readingText(figure.caption),
            links: figure.links.map(link => ({ ...link, label: modernText(link.label) })),
          })),
        }
        addTemplate({ filename: file, write: true, getContents: () => JSON.stringify(data) })
        chapterLoaders.push(`  ${JSON.stringify(key)}: () => import('./${file}').then(module => module.default),`)
      }
    }
    addTemplate({
      filename: 'library-reading.ts',
      write: true,
      getContents: () => `import type { ReadingChapter } from '#shared/types/library'
const chapters: Record<string, () => Promise<ReadingChapter>> = {
${chapterLoaders.join('\n')}
}
export default chapters
`,
    })

    nuxt.hook('nitro:config', (config) => {
      config.prerender ??= {}
      config.prerender.failOnError = true
      config.prerender.routes = [...new Set([
        ...(config.prerender.routes ?? []),
        '/',
        ...library.flatMap(({ book, chapters }) => [
          chaptersPath(book.id),
          ...chapters.map(chapter => chapterPath(book.id, chapter.id)),
        ]),
      ])]
    })
  },
})
