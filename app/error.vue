<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { restoreLanguage } = useReadingLanguage()
const title = computed(() => props.error.statusCode === 404 ? '找不到这一页' : '暂时无法打开页面')
const home = useRuntimeConfig().app.baseURL

onNuxtReady(restoreLanguage)
useSeoMeta({ title, robots: 'noindex' })
</script>

<template>
  <div>
    <SiteHeader />
    <main class="container error-page">
      <p class="eyebrow">{{ error.statusCode }}</p>
      <h1 class="page-title">{{ title }}</h1>
      <p v-if="error.statusCode === 404" class="muted">请从书库查找典籍和篇目。</p>
      <a class="button button-primary" :href="home">返回典籍书库</a>
    </main>
  </div>
</template>

<style scoped>
.error-page { padding-block: clamp(3rem, 12vw, 8rem); }
.error-page > * + * { margin-top: 0.75rem; }
</style>
