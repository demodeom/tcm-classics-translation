<script setup lang="ts">
import catalog from '#build/library-catalog'
import { formatChapterTitle } from '#shared/utils/chapter-title'
import { chapterPath } from '#shared/utils/library-paths'

definePageMeta({ key: route => route.path })

const { text, textLang } = useReadingLanguage()
const route = useRoute()
const book = catalog.find(entry => entry.id === route.params.bookId)
if (!book) throw createError({ statusCode: 404, statusMessage: 'Book not found', fatal: true })

const first = book.chapters[0]
const groups = computed(() => book.parts?.map(part => ({
  id: `part-${part.id}`,
  title: text(part.title),
  chapters: book.chapters.filter(chapter => chapter.partId === part.id),
})).filter(part => part.chapters.length) ?? [{ id: 'all-chapters', title: '', chapters: book.chapters }])

useSeoMeta({
  title: () => `${text(book.title)} · 章节目录`,
  description: () => text(book.summary),
})
</script>

<template>
  <main id="main-content">
    <div class="page-banner">
      <div class="container">
        <nav class="breadcrumb" aria-label="面包屑">
          <NuxtLink to="/">典籍书库</NuxtLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ text(book.title) }}</span>
        </nav>

        <div class="book-intro">
          <p class="eyebrow">章节目录</p>
          <h1 class="page-title">{{ text(book.title) }}</h1>
          <p v-if="book.author || book.era" class="muted">{{ [book.author && text(book.author), book.era && text(book.era)].filter(Boolean).join(' · ') }}</p>
          <p class="book-summary">{{ text(book.summary) }}</p>
          <div class="actions">
            <NuxtLink v-if="first" class="button button-primary" :to="chapterPath(book.id, first.id)">
              开始阅读 <span aria-hidden="true">→</span>
            </NuxtLink>
            <NuxtLink class="button" to="/">返回书库</NuxtLink>
          </div>
        </div>
      </div>
    </div>

    <section class="container contents" aria-labelledby="contents-title">
      <div class="contents-header">
        <h2 id="contents-title">全部篇目 <span class="badge">{{ book.chapters.length }} 篇</span></h2>
        <nav v-if="groups.length > 1" class="actions" aria-label="跳转到分部">
          <a v-for="group in groups" :key="group.id" class="button" :href="`#${group.id}`">{{ group.title }} ↓</a>
        </nav>
      </div>
      <p v-if="!book.chapters.length" class="empty-state">暂无章节</p>
      <template v-else>
        <div v-for="group in groups" :id="group.id" :key="group.id" class="chapter-group">
          <h3 v-if="group.title" class="group-title">{{ group.title }} <span class="muted">{{ group.chapters.length }} 篇</span></h3>
          <ol class="chapter-list" role="list">
            <li v-for="chapter in group.chapters" :key="chapter.id">
              <NuxtLink class="chapter-link" :to="chapterPath(book.id, chapter.id)" no-prefetch>
                <span class="chapter-name" :lang="textLang">{{ formatChapterTitle(text(chapter.title)) }}</span>
                <span v-if="chapter.supplement" class="badge badge-accent">遗篇</span>
                <span class="chapter-arrow" aria-hidden="true">→</span>
              </NuxtLink>
            </li>
          </ol>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.book-intro { display: grid; gap: 0.65rem; padding-block: 1.35rem 2rem; }
.book-summary { max-width: 32rem; color: var(--muted); }
.book-intro .actions { margin-top: 0.4rem; }
.contents { padding-block: 1.75rem 3.5rem; }
.contents-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.8rem; }
.contents-header h2 { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
.chapter-group { margin-top: 1.35rem; }
.chapter-group + .chapter-group { margin-top: 2.5rem; }
.group-title { display: flex; align-items: baseline; gap: 0.7rem; margin-bottom: 0.8rem; font-size: 1.35rem; }
.group-title .muted { font: 400 0.82rem var(--sans); }
.chapter-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18.5rem), 1fr)); gap: 0.65rem; list-style: none; margin: 0; padding: 0; }
.chapter-link { display: flex; align-items: center; gap: 0.55rem; height: 100%; min-height: 4.35rem; padding: 0.65rem 0.9rem; border: 1px solid var(--line); border-radius: 0.65rem; background: var(--card); color: var(--ink); text-decoration: none; }
.chapter-link:hover { border-color: var(--accent); }
.chapter-name { flex: 1; min-width: 0; font: 700 1rem / 1.48 var(--serif); overflow-wrap: anywhere; }
.chapter-arrow { color: var(--accent); }
.empty-state { margin-top: 1rem; }
</style>
