<script setup lang="ts">
import catalog from '#build/library-catalog'
import { chaptersPath } from '#shared/utils/library-paths'

const { text } = useReadingLanguage()

useSeoMeta({
  title: '中医古籍翻译',
  description: '浏览中医古籍，按篇阅读原文与逐段对照的现代中文译文。',
})
</script>

<template>
  <main id="main-content">
    <section class="page-banner hero">
      <div class="container hero-inner">
        <div class="hero-copy">
          <p class="eyebrow hero-kicker">中医古籍翻译</p>
          <h1>让千年典籍<br><em>触手可及</em></h1>
          <p class="hero-intro">从书库选择典籍，按篇阅读原文，逐段对照现代中文译文。</p>
          <a class="button button-primary" href="#library">浏览书库 <span aria-hidden="true">↓</span></a>
        </div>
        <div class="hero-mark" aria-hidden="true">译</div>
      </div>
    </section>

    <section id="library" class="container library" aria-labelledby="library-title">
      <div class="library-heading">
        <h2 id="library-title">典籍书库</h2>
        <span v-if="catalog.length" class="muted">{{ catalog.length }} 种典籍</span>
      </div>
      <p v-if="!catalog.length" class="empty-state">暂无书籍</p>
      <ul v-else class="book-list">
        <li v-for="book in catalog" :key="book.id">
          <NuxtLink class="book-card" :to="chaptersPath(book.id)">
            <div class="book-cover" aria-hidden="true">{{ text(book.title) }}</div>
            <div class="book-copy">
              <h3>{{ text(book.title) }}</h3>
              <p v-if="book.author || book.era" class="book-meta">{{ [book.author && text(book.author), book.era && text(book.era)].filter(Boolean).join(' · ') }}</p>
              <p class="book-summary">{{ text(book.summary) }}</p>
              <div class="book-bottom">
                <span>{{ book.chapters.length }} 篇</span>
                <span class="book-action">查看目录 <span aria-hidden="true">→</span></span>
              </div>
            </div>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.hero { overflow: hidden; }
.hero-inner { position: relative; padding-block: clamp(2.75rem, 7vw, 5.75rem); }
.hero-copy { position: relative; z-index: 1; max-width: 36rem; }
.hero-kicker { margin-bottom: 1rem; }
.hero h1 { font-size: clamp(2.4rem, 6vw, 4.4rem); letter-spacing: 0.06em; line-height: 1.16; }
.hero h1 em { color: var(--accent); font-style: normal; }
.hero-intro { max-width: 32rem; margin-block: 1rem 1.35rem; color: var(--muted); }
.hero-mark { position: absolute; inset: 50% 9% auto auto; transform: translateY(-50%); color: #a4402f18; font: 700 clamp(10rem, 25vw, 23rem) / 1 var(--serif); user-select: none; }
.library { padding-block: 2.25rem 4rem; }
.library-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem 1rem; margin-bottom: 1.1rem; }
.library-heading h2 { font-size: 1.65rem; }
.library-heading span { font-size: 0.86rem; }
.book-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); gap: 1.2rem; margin: 0; padding: 0; list-style: none; }
.book-card { display: flex; flex-direction: column; height: 100%; overflow: hidden; border: 1px solid var(--line); border-radius: 1rem; background: var(--card); color: var(--ink); text-decoration: none; box-shadow: 0 8px 25px #4939240c; }
.book-card:hover { border-color: var(--accent); }
.book-cover { display: grid; place-items: center; min-height: 8.25rem; padding: 1.4rem; background: radial-gradient(ellipse at 10% 0%, #a35540, transparent 85%), repeating-linear-gradient(90deg, transparent 0 1.8rem, #f9e8ca13 1.8rem calc(1.8rem + 1px)), #6a352e; color: #fff1da; font: 700 1.9rem var(--serif); letter-spacing: 0.13em; text-align: center; }
.book-copy { display: flex; flex: 1; flex-direction: column; gap: 0.48rem; padding: 1.15rem 1.25rem; }
.book-copy h3 { font-size: 1.4rem; }
.book-meta, .book-summary, .book-bottom { color: var(--muted); font-size: 0.87rem; }
.book-bottom { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.35rem; margin-top: auto; padding-top: 0.65rem; }
.book-action { color: var(--accent-dark); font-weight: 650; }
</style>
