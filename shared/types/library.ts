export interface SourceLink {
  label: string
  url: string
}

export interface Source {
  citation: string
  url?: string
  transcription?: SourceLink
  note?: string
}

export interface BookPart {
  id: string
  title: string
  source: Source
  expectedChapters?: number
  originalSha256?: string
}

export interface Book {
  id: string
  title: string
  author?: string
  era?: string
  summary: string
  order: number
  source: Source
  parts?: BookPart[]
}

export interface Paragraph {
  id: string
  heading?: string
  original: string
  translation: string | null
  modernExplanation?: string
  annotations?: ParagraphAnnotation[]
}

export interface ParagraphAnnotation {
  quote: string
  explanation: string
}

export interface ReadingSegment {
  text: string
  explanation?: string
}

export interface ChapterSummary {
  id: string
  title: string
  partId?: string
  supplement?: true
}

export interface Chapter extends ChapterSummary {
  order: number
  locator?: string
  source?: Source
  reference?: SourceLink
  introduction?: string
  sections?: ChapterSection[]
  paragraphs: Paragraph[]
  summary?: string
  figures?: ChapterFigure[]
}

export interface ChapterSection {
  startParagraphId: string
  title: string
}

export interface ChapterFigure {
  caption: string
  links: SourceLink[]
}

export type ReadingLanguage = 'simplified' | 'original'
export type ReadingText = Record<ReadingLanguage, string>

export interface ReadingChapter {
  introduction?: string
  sections?: ChapterSection[]
  paragraphs: {
    id: string
    heading?: ReadingText
    original: Record<ReadingLanguage, ReadingSegment[]>
    translation: string | null
    modernExplanation?: string
  }[]
  summary?: string
  figures?: { caption: ReadingText; links: { label: ReadingText; url: string }[] }[]
}

export interface CatalogBook {
  id: string
  title: ReadingText
  author?: ReadingText
  era?: ReadingText
  summary: ReadingText
  parts?: { id: string; title: ReadingText }[]
  chapters: (Omit<ChapterSummary, 'title'> & { title: ReadingText })[]
}
