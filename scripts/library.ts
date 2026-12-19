import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Book, BookPart, Chapter, Paragraph, Source, SourceLink } from '../shared/types/library.ts'

type RecordValue = Record<string, unknown>

function invalid(file: string, field: string, message: string): never {
  throw new Error(`${file} · ${field}: ${message}`)
}

function object(value: unknown, file: string, field: string): RecordValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid(file, field, '须为对象')
  }
  return value as RecordValue
}

function text(value: unknown, file: string, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    invalid(file, field, '须为非空文本')
  }
  return value
}

function id(value: unknown, file: string, field: string): string {
  const result = text(value, file, field)
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result)) {
    invalid(file, field, '须使用小写字母、数字与单个连字符分词')
  }
  return result
}

function integer(value: unknown, file: string, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    invalid(file, field, '须为正整数')
  }
  return value
}

function url(value: unknown, file: string, field: string): string {
  const result = text(value, file, field)
  const parsed = URL.parse(result)
  if (!parsed || !['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    invalid(file, field, '须为 HTTP 或 HTTPS 地址')
  }
  return result
}

function sourceLink(value: unknown, file: string, field: string): SourceLink {
  const data = object(value, file, field)
  return {
    label: text(data.label, file, `${field}.label`),
    url: url(data.url, file, `${field}.url`),
  }
}

function source(value: unknown, file: string, field: string): Source {
  const data = object(value, file, field)
  const result: Source = { citation: text(data.citation, file, `${field}.citation`) }
  if (data.url !== undefined) result.url = url(data.url, file, `${field}.url`)
  if (data.transcription !== undefined) {
    result.transcription = sourceLink(data.transcription, file, `${field}.transcription`)
  }
  if (data.note !== undefined) result.note = text(data.note, file, `${field}.note`)
  return result
}

function readJson(file: string) {
  let data: unknown
  try {
    const input = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file))
    data = JSON.parse(input)
  } catch (error) {
    invalid(file, 'JSON', error instanceof Error ? error.message : String(error))
  }
  return object(data, file, 'JSON')
}

function unique<T>(seen: Set<T>, value: T, file: string, field: string) {
  if (seen.has(value)) invalid(file, field, `值重复：${value}`)
  seen.add(value)
}

function readBook(file: string, directoryName: string): Book {
  const data = readJson(file)
  const book: Book = {
    id: id(data.id, file, 'id'),
    title: text(data.title, file, 'title'),
    summary: text(data.summary, file, 'summary'),
    order: integer(data.order, file, 'order'),
    source: source(data.source, file, 'source'),
  }
  if (book.id !== directoryName) invalid(file, 'id', `须与目录名 ${directoryName} 一致`)
  if (data.author !== undefined) book.author = text(data.author, file, 'author')
  if (data.era !== undefined) book.era = text(data.era, file, 'era')
  if (data.parts !== undefined) {
    if (!Array.isArray(data.parts) || !data.parts.length) invalid(file, 'parts', '须为非空数组')
    const ids = new Set<string>()
    book.parts = data.parts.map((value: unknown, index: number) => {
      const field = `parts[${index}]`
      const part = object(value, file, field)
      const partId = id(part.id, file, `${field}.id`)
      unique(ids, partId, file, `${field}.id`)
      const result: BookPart = {
        id: partId,
        title: text(part.title, file, `${field}.title`),
        source: source(part.source, file, `${field}.source`),
      }
      if (part.expectedChapters !== undefined) {
        result.expectedChapters = integer(part.expectedChapters, file, `${field}.expectedChapters`)
      }
      if (part.originalSha256 !== undefined) {
        const digest = text(part.originalSha256, file, `${field}.originalSha256`)
        if (!/^[0-9a-f]{64}$/.test(digest)) invalid(file, `${field}.originalSha256`, '须为小写 SHA-256')
        result.originalSha256 = digest
      }
      return result
    })
  }
  return book
}

function readChapter(file: string, fileId: string, book: Book): Chapter {
  const data = readJson(file)
  const chapterId = id(data.id, file, 'id')
  if (chapterId !== fileId) invalid(file, 'id', `须与文件名 ${fileId}.json 一致`)
  if (!Array.isArray(data.paragraphs) || !data.paragraphs.length) {
    invalid(file, 'paragraphs', '须为非空数组')
  }
  const ids = new Set<string>()
  const chapter: Chapter = {
    id: chapterId,
    title: text(data.title, file, 'title'),
    order: integer(data.order, file, 'order'),
    paragraphs: data.paragraphs.map((value: unknown, index: number) => {
      const field = `paragraphs[${index}]`
      const paragraph = object(value, file, field)
      const paragraphId = id(paragraph.id, file, `${field}.id`)
      unique(ids, paragraphId, file, `${field}.id`)
      const result: Paragraph = {
        id: paragraphId,
        ...(paragraph.heading === undefined ? {} : { heading: text(paragraph.heading, file, `${field}.heading`) }),
        original: text(paragraph.original, file, `${field}.original`),
        translation: paragraph.translation === null ? null : text(paragraph.translation, file, `${field}.translation`),
      }
      if (paragraph.modernExplanation !== undefined) {
        result.modernExplanation = text(paragraph.modernExplanation, file, `${field}.modernExplanation`)
      }
      if (paragraph.annotations !== undefined) {
        if (!Array.isArray(paragraph.annotations)) invalid(file, `${field}.annotations`, '须为数组')
        const quotes = new Set<string>()
        result.annotations = paragraph.annotations.map((value: unknown, annotationIndex: number) => {
          const annotationField = `${field}.annotations[${annotationIndex}]`
          const annotation = object(value, file, annotationField)
          const quote = text(annotation.quote, file, `${annotationField}.quote`)
          if (!result.original.includes(quote)) invalid(file, `${annotationField}.quote`, '原文段落中找不到对应词句')
          unique(quotes, quote, file, `${annotationField}.quote`)
          return { quote, explanation: text(annotation.explanation, file, `${annotationField}.explanation`) }
        })
      }
      return result
    }),
  }
  if (book.parts || data.partId !== undefined) {
    chapter.partId = id(data.partId, file, 'partId')
    if (!book.parts?.some(part => part.id === chapter.partId)) invalid(file, 'partId', '未在书籍元数据中定义')
  }
  if (data.locator !== undefined) chapter.locator = text(data.locator, file, 'locator')
  if (data.source !== undefined) chapter.source = source(data.source, file, 'source')
  if (data.reference !== undefined) chapter.reference = sourceLink(data.reference, file, 'reference')
  if (data.introduction !== undefined) chapter.introduction = text(data.introduction, file, 'introduction')
  if (data.summary !== undefined) chapter.summary = text(data.summary, file, 'summary')
  if (data.sections !== undefined) {
    if (!Array.isArray(data.sections)) invalid(file, 'sections', '须为数组')
    const paragraphPositions = new Map(chapter.paragraphs.map((paragraph, index) => [paragraph.id, index]))
    let previousPosition = -1
    chapter.sections = data.sections.map((value: unknown, index: number) => {
      const field = `sections[${index}]`
      const section = object(value, file, field)
      const startParagraphId = id(section.startParagraphId, file, `${field}.startParagraphId`)
      const position = paragraphPositions.get(startParagraphId)
      if (position === undefined) invalid(file, `${field}.startParagraphId`, '须指向本章已有段落')
      if (position <= previousPosition) invalid(file, `${field}.startParagraphId`, '须按原文段落次序排列且不得重复')
      previousPosition = position
      return { startParagraphId, title: text(section.title, file, `${field}.title`) }
    })
  }
  if (data.supplement !== undefined) {
    if (data.supplement !== true || !chapter.source) invalid(file, 'supplement', '遗篇须为 true 并明确提供本篇 source')
    chapter.supplement = true
  }
  if (data.figures !== undefined) {
    if (!Array.isArray(data.figures) || !data.figures.length) invalid(file, 'figures', '须为非空数组')
    chapter.figures = data.figures.map((value: unknown, index: number) => {
      const field = `figures[${index}]`
      const figure = object(value, file, field)
      if (!Array.isArray(figure.links) || !figure.links.length) invalid(file, `${field}.links`, '须为非空数组')
      return {
        caption: text(figure.caption, file, `${field}.caption`),
        links: figure.links.map((link: unknown, i: number) => sourceLink(link, file, `${field}.links[${i}]`)),
      }
    })
  }
  return chapter
}

function originalDigest(chapters: Chapter[]): string {
  const original = chapters.map(chapter => [chapter.id, chapter.title, chapter.paragraphs.map(paragraph => [
    paragraph.id, paragraph.heading ?? null, paragraph.original,
  ])])
  return createHash('sha256').update(JSON.stringify(original), 'utf8').digest('hex')
}

export function readLibrary(root: string) {
  if (!existsSync(root)) return []

  const bookOrders = new Set<number>()
  return readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => {
      const bookFile = join(root, entry.name, 'book.json')
      const book = readBook(bookFile, entry.name)
      unique(bookOrders, book.order, bookFile, 'order')

      const chapterDir = join(root, entry.name, 'chapters')
      const chapterOrders = new Set<number>()
      const chapters = (existsSync(chapterDir) ? readdirSync(chapterDir) : [])
        .filter(name => name.endsWith('.json'))
        .map(name => {
          const file = join(chapterDir, name)
          const chapter = readChapter(file, name.slice(0, -5), book)
          unique(chapterOrders, chapter.order, file, 'order')
          return chapter
        })
        .sort((a, b) => a.order - b.order)

      let lastChapterOrder = 0
      for (const part of book.parts ?? []) {
        const partChapters = chapters.filter(chapter => chapter.partId === part.id)
        if (part.expectedChapters !== undefined && partChapters.length !== part.expectedChapters) {
          invalid(bookFile, `parts.${part.id}`, `应有 ${part.expectedChapters} 篇，实际 ${partChapters.length} 篇`)
        }
        if (part.originalSha256 && originalDigest(partChapters) !== part.originalSha256) {
          invalid(bookFile, `parts.${part.id}.originalSha256`, '篇名、段落 ID、小节标题或原文与收录时的校验值不符')
        }
        for (const chapter of partChapters) {
          if (chapter.order <= lastChapterOrder) {
            invalid(join(chapterDir, `${chapter.id}.json`), 'order', '章节顺序须与 parts 中各部顺序一致')
          }
          lastChapterOrder = chapter.order
        }
      }

      return { book, chapters }
    })
    .sort((a, b) => a.book.order - b.book.order)
}
