<script setup lang="ts">
import type { ReadingChapter, ReadingSegment } from '#shared/types/library'

const props = defineProps<Pick<ReadingChapter, 'paragraphs' | 'sections'>>()
const { language, text, textLang } = useReadingLanguage()
const hasNotes = computed(() => props.paragraphs.some(paragraph => paragraph.original.original.some(segment => segment.explanation)))
const hasDetails = computed(() => hasNotes.value || props.paragraphs.some(paragraph => paragraph.translation !== null || paragraph.modernExplanation))
const paragraphGroups = computed(() => {
  const titles = new Map<string, string>(props.sections?.map(section => [section.startParagraphId, section.title]))
  const groups: { start: number; title?: string; sectionIndex: number; paragraphs: ReadingChapter['paragraphs'] }[] = []
  let sectionIndex = 0
  for (const [index, paragraph] of props.paragraphs.entries()) {
    const title = titles.get(paragraph.id)
    let group = groups.at(-1)
    if (!group || title !== undefined) {
      group = { start: index, title, sectionIndex, paragraphs: [] }
      groups.push(group)
      if (title !== undefined) sectionIndex++
    }
    group.paragraphs.push(paragraph)
  }
  return groups
})
const collapsedSections = ref(new Set<number>())
const expandedTranslations = ref(new Set<string>())
const activeParagraphId = ref<string>()
const activeParagraph = computed(() => {
  const openGroups = paragraphGroups.value.filter(group => !collapsedSections.value.has(group.start))
  return openGroups.flatMap(group => group.paragraphs).find(paragraph => paragraph.id === activeParagraphId.value)
    ?? openGroups[0]?.paragraphs[0]
})
const activeAnnotations = computed(() => activeParagraph.value?.original[language.value].flatMap((segment, index) =>
  segment.explanation ? [{ segment, index }] : [],
) ?? [])
const isWideScreen = ref(false)
const showSidebar = computed(() => hasDetails.value && isWideScreen.value)
const originalColumn = ref<HTMLElement | null>(null)
const sidebarContent = ref<HTMLElement | null>(null)
const sidebarId = useId()
const selectedAnnotation = shallowRef<ReadingSegment | null>(null)
let sidebarMedia: MediaQueryList | undefined
let scrollFrame: number | undefined

const noteId = useId()
const notePopup = ref<HTMLElement | null>(null)
const activeNote = shallowRef<{ anchor: HTMLElement; segment: ReadingSegment; pinned: boolean } | null>(null)
let closeTimer: ReturnType<typeof setTimeout> | undefined

function toggleTranslation(id: string) {
  if (!expandedTranslations.value.delete(id)) expandedTranslations.value.add(id)
}

function toggleSection(start: number) {
  closeNote()
  selectedAnnotation.value = null
  if (!collapsedSections.value.delete(start)) collapsedSections.value.add(start)
  scheduleParagraphSync()
}

function setActiveParagraph(id: string) {
  if (activeParagraph.value?.id !== id) selectedAnnotation.value = null
  activeParagraphId.value = id
}

function selectParagraph(id: string) {
  // An explicit selection takes precedence over a pending scroll update.
  cancelParagraphSync()
  closeNote()
  setActiveParagraph(id)
}

function selectFromOriginal(id: string) {
  if (showSidebar.value && window.getSelection()?.type !== 'Range') selectParagraph(id)
}

async function openSidebar(event: MouseEvent, id: string) {
  selectParagraph(id)
  if (event.detail === 0) {
    await nextTick()
    sidebarContent.value?.focus({ preventScroll: true })
  }
}

function cancelParagraphSync() {
  if (scrollFrame === undefined) return
  cancelAnimationFrame(scrollFrame)
  scrollFrame = undefined
}

function syncParagraphFromScroll() {
  scrollFrame = undefined
  const { clientHeight: viewportHeight, scrollHeight } = document.documentElement
  const scrollTop = window.scrollY
  const remainingScroll = Math.max(0, scrollHeight - scrollTop - viewportHeight)
  // Move the reading line down near the end so it can reach the final paragraph.
  const readingLine = scrollTop <= 0 ? 0 : Math.max(viewportHeight * 0.3, viewportHeight - remainingScroll)
  let closest: HTMLElement | undefined
  let closestDistance = Infinity
  for (const paragraph of originalColumn.value?.querySelectorAll<HTMLElement>('.reading-paragraph') ?? []) {
    const { top, bottom } = paragraph.getBoundingClientRect()
    if (bottom <= top) continue
    const distance = Math.max(top - readingLine, readingLine - bottom, 0)
    if (distance < closestDistance) {
      closest = paragraph
      closestDistance = distance
    }
    if (distance === 0) break
  }
  if (closest) setActiveParagraph(closest.id)
}

function scheduleParagraphSync() {
  if (showSidebar.value && scrollFrame === undefined) scrollFrame = requestAnimationFrame(syncParagraphFromScroll)
}

function updateSidebarMode() {
  isWideScreen.value = sidebarMedia?.matches ?? false
  closeNote()
  selectedAnnotation.value = null
  cancelParagraphSync()
  scheduleParagraphSync()
}

function onViewportChange() {
  positionNote()
  scheduleParagraphSync()
}

async function activateAnnotation(event: Event, id: string, segment: ReadingSegment, index: number) {
  if (!showSidebar.value) {
    showNote(event, segment, true)
    return
  }
  selectParagraph(id)
  selectedAnnotation.value = segment
  await nextTick()
  const content = sidebarContent.value
  const note = document.getElementById(`${sidebarId}-note-${index}`)
  if (!content || !note || selectedAnnotation.value !== segment) return
  // Scroll within the notes only, without moving the original paragraph.
  content.scrollTop += note.getBoundingClientRect().top - content.getBoundingClientRect().top - 12
}

function cancelClose() {
  clearTimeout(closeTimer)
}

function closeNote() {
  cancelClose()
  activeNote.value = null
}

function scheduleClose() {
  cancelClose()
  if (activeNote.value && !activeNote.value.pinned) closeTimer = setTimeout(closeNote, 180)
}

function showNote(event: Event, segment: ReadingSegment, pin: boolean) {
  cancelClose()
  const anchor = event.currentTarget
  if (!(anchor instanceof HTMLElement)) return
  const current = activeNote.value
  if (current?.pinned && !pin) return
  if (current?.pinned && current.anchor === anchor) closeNote()
  else activeNote.value = { anchor, segment, pinned: pin }
}

function previewNote(event: PointerEvent, segment: ReadingSegment) {
  if (event.pointerType === 'mouse') showNote(event, segment, false)
}

function positionNote() {
  const current = activeNote.value
  const popup = notePopup.value
  if (!current || !popup) return

  const margin = 12
  const gap = 6
  const { clientWidth, clientHeight } = document.documentElement
  const anchor = current.anchor.getBoundingClientRect()
  if (anchor.bottom < 0 || anchor.top > clientHeight) {
    closeNote()
    return
  }
  const { width, height } = popup.getBoundingClientRect()
  const below = anchor.bottom + gap
  const above = anchor.top - height - gap
  const top = below + height <= clientHeight - margin || above < margin ? below : above
  popup.style.left = `${Math.max(margin, Math.min(anchor.left, clientWidth - width - margin))}px`
  popup.style.top = `${Math.max(margin, Math.min(top, clientHeight - height - margin))}px`
}

function dismissOutside(event: PointerEvent) {
  const current = activeNote.value
  const target = event.target
  if (current && target instanceof Node && !current.anchor.contains(target) && !notePopup.value?.contains(target)) closeNote()
}

function dismissOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && activeNote.value) closeNote()
}

watch(activeNote, positionNote, { flush: 'post' })
watch(activeParagraph, () => {
  if (sidebarContent.value) sidebarContent.value.scrollTop = 0
}, { flush: 'post' })
watch(language, () => {
  closeNote()
  selectedAnnotation.value = null
  scheduleParagraphSync()
})
onMounted(() => {
  // Match the desktop reading layout media query below.
  sidebarMedia = window.matchMedia('(min-width: 64rem)')
  updateSidebarMode()
  sidebarMedia.addEventListener('change', updateSidebarMode)
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('keydown', dismissOnEscape)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, { passive: true })
})
onBeforeUnmount(() => {
  cancelClose()
  cancelParagraphSync()
  sidebarMedia?.removeEventListener('change', updateSidebarMode)
  document.removeEventListener('pointerdown', dismissOutside)
  document.removeEventListener('keydown', dismissOnEscape)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange)
})
</script>

<template>
  <div class="reading-layout" :class="{ 'has-sidebar': hasDetails }">
    <div class="reading-column">
      <slot name="before" />
      <section ref="originalColumn" aria-labelledby="reading-title">
        <div class="reading-label">
          <h2 id="reading-title">{{ language === 'simplified' ? '原文（简体）' : '原文' }}</h2>
          <span class="badge">{{ paragraphs.length }} 段</span>
        </div>
        <p v-if="hasNotes" class="reading-hint inline-hint">悬停或点击高亮词句，即可查看解释。</p>
        <p v-if="hasDetails" class="reading-hint sidebar-hint">点击段落查看右侧译注，滚动时自动切换。</p>

        <div v-for="group in paragraphGroups" :key="group.start" class="paragraph-group" :class="{ 'reading-section': group.title }">
          <h3 v-if="group.title" class="section-heading">
            <button
              class="section-toggle"
              type="button"
              :aria-expanded="!collapsedSections.has(group.start)"
              :aria-controls="`section:${group.start}`"
              @click="toggleSection(group.start)"
            >
              <span class="section-index" aria-hidden="true">{{ String(group.sectionIndex + 1).padStart(2, '0') }}</span>
              <span class="section-title">{{ group.title }}</span>
              <span class="section-arrow" aria-hidden="true"></span>
            </button>
          </h3>
          <ol
            v-show="!collapsedSections.has(group.start)"
            :id="group.title ? `section:${group.start}` : undefined"
            class="paragraph-list"
            role="list"
            :start="group.start + 1"
          >
            <li
              v-for="paragraph in group.paragraphs"
              :id="paragraph.id"
              :key="paragraph.id"
              class="reading-paragraph"
              :class="{ 'is-current': hasDetails && activeParagraph?.id === paragraph.id }"
              @click="selectFromOriginal(paragraph.id)"
            >
              <component v-if="paragraph.heading" :is="group.title ? 'h4' : 'h3'" class="paragraph-heading" :lang="textLang">
                {{ text(paragraph.heading) }}
              </component>

              <p class="paragraph-original" :lang="textLang"><template v-for="(segment, segmentIndex) in paragraph.original[language]" :key="segmentIndex"><span
                v-if="segment.explanation"
                class="annotated-phrase"
                :class="{ 'note-open': activeNote?.segment === segment || selectedAnnotation === segment }"
                :aria-describedby="activeNote?.segment === segment ? noteId : selectedAnnotation === segment ? `${sidebarId}-note-${segmentIndex}` : undefined"
                role="button"
                tabindex="0"
                @pointerenter="previewNote($event, segment)"
                @pointerleave="scheduleClose"
                @click.stop="activateAnnotation($event, paragraph.id, segment, segmentIndex)"
                @keydown.enter.prevent="activateAnnotation($event, paragraph.id, segment, segmentIndex)"
                @keydown.space.prevent="activateAnnotation($event, paragraph.id, segment, segmentIndex)"
              >{{ segment.text }}</span><template v-else>{{ segment.text }}</template></template></p>

              <div class="paragraph-actions">
                <button
                  v-if="paragraph.translation !== null || paragraph.modernExplanation"
                  class="button translation-toggle inline-toggle"
                  type="button"
                  :aria-expanded="expandedTranslations.has(paragraph.id)"
                  :aria-controls="`${paragraph.id}:translation`"
                  @click.stop="toggleTranslation(paragraph.id)"
                >
                  {{ expandedTranslations.has(paragraph.id) ? '收起译文' : '查看译文' }}
                  <span aria-hidden="true">{{ expandedTranslations.has(paragraph.id) ? '−' : '+' }}</span>
                </button>
                <span v-else class="badge">待翻译</span>
                <button
                  v-if="hasDetails"
                  class="button translation-toggle sidebar-toggle"
                  type="button"
                  :aria-controls="sidebarId"
                  :aria-current="activeParagraph?.id === paragraph.id ? 'true' : undefined"
                  @click.stop="openSidebar($event, paragraph.id)"
                >
                  查看译注 <span aria-hidden="true">→</span>
                </button>
              </div>
              <ParagraphTranslation
                v-if="paragraph.translation !== null || paragraph.modernExplanation"
                v-show="expandedTranslations.has(paragraph.id)"
                :id="`${paragraph.id}:translation`"
                class="paragraph-translation"
                :translation="paragraph.translation"
                :modern-explanation="paragraph.modernExplanation"
              />
            </li>
          </ol>
        </div>
      </section>
      <slot name="after" />
    </div>

    <aside v-if="hasDetails" :id="sidebarId" class="panel reading-sidebar" :aria-labelledby="`${sidebarId}-title`">
      <header class="sidebar-heading">
        <h2 :id="`${sidebarId}-title`">段落译注</h2>
      </header>
      <div ref="sidebarContent" class="sidebar-content" tabindex="0" role="group" :aria-labelledby="`${sidebarId}-title`">
        <template v-if="activeParagraph">
          <div v-if="activeAnnotations.length" class="sidebar-annotations">
            <h3>词句解释</h3>
            <dl>
              <div
                v-for="{ segment, index } in activeAnnotations"
                :id="`${sidebarId}-note-${index}`"
                :key="index"
                :class="{ 'selected-annotation': selectedAnnotation === segment }"
              >
                <dt :lang="textLang">{{ segment.text }}</dt>
                <dd>{{ segment.explanation }}</dd>
              </div>
            </dl>
          </div>
          <ParagraphTranslation
            v-if="activeParagraph.translation !== null || activeParagraph.modernExplanation"
            :translation="activeParagraph.translation"
            :modern-explanation="activeParagraph.modernExplanation"
          />
          <p v-else class="muted">本段待翻译。</p>
        </template>
        <p v-else class="muted">展开小节后即可查看译注。</p>
      </div>
    </aside>

    <Teleport v-if="activeNote" to="body">
      <div
        :id="noteId"
        ref="notePopup"
        class="annotation-popup"
        role="tooltip"
        @pointerenter="cancelClose"
        @pointerleave="scheduleClose"
      >
        <strong :lang="textLang">{{ activeNote.segment.text }}</strong>
        <p>{{ activeNote.segment.explanation }}</p>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.reading-layout { max-width: 49.5rem; margin-inline: auto; }
.reading-column { min-width: 0; }
.reading-label { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.6rem; }
.reading-label h2 { font-size: 1.5rem; }
.reading-hint { margin-bottom: 1rem; color: var(--muted); font-size: 0.85rem; }
.reading-sidebar, .sidebar-toggle, .sidebar-hint { display: none; }
.paragraph-group + .paragraph-group { margin-top: 1.1rem; }
.reading-section { overflow: hidden; border: 1px solid var(--line); border-radius: 0.9rem; background: var(--card); box-shadow: 0 6px 24px #49392408; }
.section-heading { margin: 0; }
.section-toggle { display: flex; width: 100%; min-height: 4rem; align-items: center; gap: 0.85rem; padding: 0.75rem 1.15rem; border: 0; background: transparent; color: var(--ink); text-align: start; cursor: pointer; }
.section-toggle:hover { background: linear-gradient(90deg, var(--accent-soft), transparent 80%); }
.section-toggle:focus-visible { outline: 2px solid var(--accent-dark); outline-offset: -2px; }
.section-index { display: grid; flex: none; width: 2rem; height: 2rem; place-items: center; border: 1px solid var(--line); border-radius: 50%; background: var(--accent-soft); color: var(--accent-dark); font: 600 0.8rem var(--sans); }
.section-title { flex: 1; min-width: 0; font: 600 1.1rem / 1.4 var(--serif); overflow-wrap: anywhere; }
.section-arrow { flex: none; width: 0.65rem; height: 0.65rem; margin-inline-end: 0.25rem; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(45deg); }
.section-toggle[aria-expanded="false"] .section-arrow { transform: rotate(-45deg); }
@media (prefers-reduced-motion: no-preference) {
  .section-arrow { transition: transform 0.22s ease; }
}
.paragraph-list { display: grid; gap: 1rem; margin: 0; padding: 0; list-style: none; }
.reading-section > .paragraph-list { padding: clamp(0.7rem, 2.5vw, 1.2rem); border-block-start: 1px solid var(--line); }
.reading-paragraph { --paragraph-padding: clamp(0.9rem, 3vw, 1.4rem); border: 1px solid var(--line); border-radius: 0.85rem; background: var(--card); }
.reading-paragraph:target { border-color: var(--accent); }
.paragraph-heading { margin: 0; padding: var(--paragraph-padding) var(--paragraph-padding) 0; font: 600 1rem / 1.5 var(--serif); overflow-wrap: anywhere; }
.paragraph-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; padding: 0 var(--paragraph-padding) 0.9rem; }
.translation-toggle { min-height: 2rem; padding: 0.22rem 0.65rem; color: var(--accent-dark); font-size: 0.82rem; white-space: nowrap; cursor: pointer; }
.translation-toggle[aria-expanded="true"], .translation-toggle[aria-current="true"] { border-color: var(--accent); background: var(--accent-soft); }
.paragraph-original, .paragraph-translation { padding: var(--paragraph-padding); overflow-wrap: anywhere; }
.paragraph-original { font: 400 1.15rem / 2.05 var(--serif); white-space: pre-wrap; }
.annotated-phrase { border-radius: 0.15em; background: var(--accent-soft); text-decoration: underline dotted var(--accent); text-underline-offset: 0.2em; cursor: pointer; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
.annotated-phrase:hover, .annotated-phrase.note-open { background: #efd2c4; }
.annotated-phrase:focus-visible { outline: 2px solid var(--accent-dark); outline-offset: 2px; }
.paragraph-translation { border-top: 1px solid var(--line); border-radius: 0 0 0.8rem 0.8rem; background: #fcfaf5; }
.annotation-popup { position: fixed; z-index: 30; width: min(21rem, calc(100% - 1.5rem)); max-height: calc(100vh - 1.5rem); overflow: auto; padding: 0.75rem 0.9rem; border: 1px solid var(--line); border-radius: 0.65rem; background: var(--card); box-shadow: 0 8px 26px #49392429; overflow-wrap: anywhere; }
.annotation-popup strong { display: block; margin-bottom: 0.25rem; color: var(--accent-dark); font-family: var(--serif); }
.annotation-popup p { font-size: 0.9rem; line-height: 1.65; }

@media (min-width: 64rem) {
  .reading-layout.has-sidebar {
    --original-column-width: minmax(0, 1fr);
    --translation-column-width: clamp(28rem, 30vw, 38rem);
    display: grid;
    max-width: none;
    grid-template-columns: var(--original-column-width) var(--translation-column-width);
    align-items: start;
    gap: clamp(1.5rem, 2.5vw, 2.75rem);
  }
  .has-sidebar .inline-hint, .has-sidebar .inline-toggle, .has-sidebar .paragraph-translation { display: none; }
  .sidebar-toggle { display: inline-flex; }
  .sidebar-hint { display: block; }
  .has-sidebar .reading-paragraph { cursor: pointer; }
  .has-sidebar .reading-paragraph.is-current { border-color: var(--accent); background: #fffaf6; }
  .reading-sidebar {
    position: sticky;
    inset-block-start: 1.25rem;
    display: flex;
    min-width: 0;
    flex-direction: column;
    max-height: calc(100vh - 2.5rem);
    max-height: calc(100dvh - 2.5rem);
    overflow: hidden;
    padding: 0;
  }
  .sidebar-heading { flex: none; padding: 0.85rem 1.15rem; border-bottom: 1px solid var(--line); background: var(--paper-deep); }
  .sidebar-heading h2 { font-size: 1.18rem; }
  .sidebar-content { min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; scrollbar-gutter: stable; padding: 0.9rem 1.15rem 1.15rem; overflow-wrap: anywhere; }
  .sidebar-content:focus-visible { outline: 2px solid var(--accent-dark); outline-offset: -3px; }
  .sidebar-annotations { margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 1px solid var(--line); }
  .sidebar-annotations h3 { margin-bottom: 0.55rem; color: var(--accent-dark); font: 700 0.86rem / 1.5 var(--sans); }
  .sidebar-annotations dl { margin: 0; }
  .sidebar-annotations dl > div { padding: 0.32rem 0.4rem; border-radius: 0.35rem; line-height: 1.7; }
  .sidebar-annotations dl > div + div { margin-top: 0.15rem; }
  .sidebar-annotations dt { display: inline; font-weight: 650; }
  .sidebar-annotations dd { display: inline; margin: 0; color: var(--muted); font-size: 0.9rem; }
  .sidebar-annotations dd::before { content: '：'; }
  .selected-annotation { background: var(--accent-soft); }
}
</style>
