<script setup lang="ts">
import catalog from '#build/library-catalog'
import chapterLoaders from '#build/library-reading'
import { formatChapterTitle } from '#shared/utils/chapter-title'
import { chapterPath, chaptersPath } from '#shared/utils/library-paths'

definePageMeta({ key: route => route.path })

const { text, textLang } = useReadingLanguage()
const route = useRoute()
const book = catalog.find(entry => entry.id === route.params.bookId)
if (!book) throw createError({ statusCode: 404, statusMessage: 'Book not found', fatal: true })

const chapterIndex = book.chapters.findIndex(entry => entry.id === route.params.chapterId)
const chapter = book.chapters[chapterIndex]
if (!chapter) throw createError({ statusCode: 404, statusMessage: 'Chapter not found', fatal: true })

const part = book.parts?.find(entry => entry.id === chapter.partId)
const previous = book.chapters[chapterIndex - 1]
const next = book.chapters[chapterIndex + 1]
const contents = chaptersPath(book.id)
const displayTitle = computed(() => formatChapterTitle(text(chapter.title)))
const load = chapterLoaders[`${book.id}/${chapter.id}`]
if (!load) throw createError({ statusCode: 500, statusMessage: 'Chapter data is missing', fatal: true })

const { data, error } = await useAsyncData(`chapter:${book.id}:${chapter.id}`, load, { deep: false })
if (error.value || !data.value) throw createError({ statusCode: 500, statusMessage: 'Could not load chapter', fatal: true })

useSeoMeta({
  title: () => [displayTitle.value, part && text(part.title), text(book.title)].filter(Boolean).join(' · '),
  description: () => `逐段阅读《${text(book.title)}》${displayTitle.value}的原文与译文。`,
})
</script>

<template>
  <main id="main-content">
    <div class="page-banner">
      <div class="container">
        <nav class="breadcrumb" aria-label="面包屑">
          <NuxtLink to="/">典籍书库</NuxtLink>
          <span aria-hidden="true">/</span>
          <NuxtLink :to="contents">{{ text(book.title) }}</NuxtLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page" :lang="textLang">{{ displayTitle }}</span>
        </nav>

        <div class="chapter-intro" :class="{ 'has-preface': data?.introduction }">
          <div class="chapter-heading">
            <div class="chapter-tags">
              <p class="eyebrow">{{ text(part?.title ?? book.title) }}</p>
              <span v-if="chapter.supplement" class="badge badge-accent">遗篇</span>
            </div>
            <h1 class="page-title" :lang="textLang">{{ displayTitle }}</h1>
            <div class="actions">
              <NuxtLink class="button" :to="contents"><span aria-hidden="true">←</span> 返回目录</NuxtLink>
            </div>
          </div>
          <section v-if="data?.introduction" class="chapter-guide chapter-preface" aria-labelledby="chapter-preface-title">
            <h2 id="chapter-preface-title">章节介绍</h2>
            <p>{{ data.introduction }}</p>
          </section>
        </div>
      </div>
    </div>

    <div class="container reading">
      <ChapterParagraphs v-if="data" :paragraphs="data.paragraphs" :sections="data.sections">
        <template #before>
          <aside v-if="data.figures?.length" class="panel chapter-figures" aria-labelledby="figures-title">
            <h2 id="figures-title">原书附图</h2>
            <div v-for="figure in data.figures" :key="figure.caption.original">
              <p :lang="textLang">{{ text(figure.caption) }}</p>
              <div class="figure-links">
                <a v-for="link in figure.links" :key="link.url" :href="link.url">{{ text(link.label) }}</a>
              </div>
            </div>
          </aside>
        </template>
        <template #after>
          <section v-if="data.summary" class="panel chapter-guide chapter-summary" aria-labelledby="chapter-summary-title">
            <h2 id="chapter-summary-title">章节总结</h2>
            <p>{{ data.summary }}</p>
          </section>
        </template>
      </ChapterParagraphs>

      <nav class="chapter-nav" aria-label="相邻篇目">
        <NuxtLink v-if="previous" class="button previous" :to="chapterPath(book.id, previous.id)">
          <span aria-hidden="true">←</span> 上一篇 <span :lang="textLang">{{ text(previous.title) }}</span>
        </NuxtLink>
        <NuxtLink class="button back" :to="contents">返回目录</NuxtLink>
        <NuxtLink v-if="next" class="button next" :to="chapterPath(book.id, next.id)">
          下一篇 <span :lang="textLang">{{ text(next.title) }}</span> <span aria-hidden="true">→</span>
        </NuxtLink>
      </nav>
    </div>
  </main>
</template>

<style scoped>
.chapter-intro { display: grid; align-items: center; gap: clamp(1.4rem, 3vw, 2.5rem); padding-block: 1.4rem 2.1rem; }
.chapter-heading { display: grid; min-width: 0; gap: 0.85rem; }
.chapter-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.7rem; }
.reading { width: 100%; max-width: 120rem; padding-block: 1.75rem 3.5rem; }
.chapter-figures { margin-bottom: 1.25rem; }
.chapter-preface { min-width: 0; padding-inline-start: clamp(0.9rem, 2vw, 1.5rem); border-inline-start: 2px solid var(--accent); }
.chapter-preface p { color: var(--muted); }
.chapter-figures h2, .chapter-guide h2 { margin-bottom: 0.4rem; font-size: 1.14rem; }
.chapter-guide p { overflow-wrap: anywhere; white-space: pre-wrap; line-height: 1.85; }
.chapter-summary { margin-top: 1.5rem; }
.figure-links { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin-top: 0.35rem; }
.chapter-nav { display: flex; max-width: 49.5rem; flex-wrap: wrap; justify-content: center; gap: 0.65rem; margin: 1.6rem auto 0; }
.chapter-nav .button { flex-wrap: wrap; text-align: center; }
.chapter-nav .previous { margin-inline-end: auto; }
.chapter-nav .next { margin-inline-start: auto; }
@media (min-width: 64rem) {
  .chapter-intro.has-preface { grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr); }
}
@media (max-width: 46rem) {
  .chapter-nav .button { width: 100%; margin-inline: 0; }
}
</style>
