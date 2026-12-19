<script setup lang="ts">
import { readingLanguages, useReadingLanguage } from '~/composables/useReadingLanguage'

const { language, setLanguage } = useReadingLanguage()

function changeLanguage(event: Event) {
  if (event.target instanceof HTMLSelectElement) setLanguage(event.target.value)
}
</script>

<template>
  <header class="site-header">
    <div class="container header-inner">
      <NuxtLink class="brand" to="/">
        <span class="seal" aria-hidden="true">译</span>
        典籍译馆
      </NuxtLink>
      <div class="header-controls">
        <nav aria-label="主导航">
          <NuxtLink class="nav-link" to="/">典籍书库</NuxtLink>
        </nav>
        <select
          class="language-select"
          aria-label="切换语言"
          :value="language"
          @change="changeLanguage"
        >
          <option v-for="option in readingLanguages" :key="option.value" :value="option.value" :selected="option.value === language">
            {{ option.label }}
          </option>
        </select>
      </div>
    </div>
  </header>
</template>
