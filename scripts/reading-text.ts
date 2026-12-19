import { Converter } from 'opencc-js'
import type { ParagraphAnnotation, ReadingLanguage, ReadingSegment } from '../shared/types/library.ts'

export const simplifyText = Converter({ from: 't', to: 'cn' })

// Normalize only known glyph variants in the historical text; retain other rare characters.
const classicalVariants: Record<string, string> = {
  隂: '陰', 眞: '真', 𫝆: '今', 丗: '世', 廼: '乃', 髙: '高',
  乆: '久', 歩: '步', 竒: '奇', 旣: '既', 衞: '衛', 𠕋: '冊',
  𫝹: '念', 𣳘: '泄', 𤷒: '痹',
}

export function readingText(original: string) {
  const normalized = Array.from(original.normalize('NFC'), character => classicalVariants[character] ?? character).join('')
  return {
    original,
    simplified: simplifyText(normalized),
  }
}

export function modernText(original: string) {
  return { original, simplified: simplifyText(original) }
}

function splitAnnotations(text: string, annotations: ParagraphAnnotation[]): ReadingSegment[] {
  const ranges: { start: number; end: number; explanation: string }[] = []
  for (const { quote, explanation } of annotations) {
    if (!quote) continue
    for (let start = text.indexOf(quote); start !== -1; start = text.indexOf(quote, start + quote.length)) {
      ranges.push({ start, end: start + quote.length, explanation })
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end)

  const segments: ReadingSegment[] = []
  let offset = 0
  for (const { start, end, explanation } of ranges) {
    if (start < offset) continue
    if (start > offset) segments.push({ text: text.slice(offset, start) })
    segments.push({ text: text.slice(start, end), explanation })
    offset = end
  }
  if (offset < text.length) segments.push({ text: text.slice(offset) })
  return segments
}

export function annotatedReadingText(original: string, annotations: ParagraphAnnotation[] = []): Record<ReadingLanguage, ReadingSegment[]> {
  const { simplified } = readingText(original)
  if (!annotations.length) return { original: [{ text: original }], simplified: [{ text: simplified }] }

  const notes = annotations.map(note => ({ ...note, explanation: simplifyText(note.explanation) }))
  const originalSegments = splitAnnotations(original, notes)
  const lengths = originalSegments.map(segment => Array.from(segment.text).length)
  const characters = Array.from(simplified)

  // Keep OpenCC's whole-paragraph conversion and move the annotation boundaries with it.
  if (lengths.reduce((total, length) => total + length, 0) === characters.length) {
    let offset = 0
    const simplifiedSegments = originalSegments.map((segment, index) => {
      const end = offset + lengths[index]!
      const text = characters.slice(offset, end).join('')
      offset = end
      return { ...segment, text }
    })
    return { original: originalSegments, simplified: simplifiedSegments }
  }

  return {
    original: originalSegments,
    simplified: splitAnnotations(simplified, notes.map(note => ({ ...note, quote: readingText(note.quote).simplified }))),
  }
}
