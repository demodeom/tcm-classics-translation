<script setup lang="ts">
const { restoreLanguage } = useReadingLanguage()

onNuxtReady(restoreLanguage)
</script>

<template>
  <NuxtRouteAnnouncer />
  <a class="skip-link" href="#main-content">跳到主要内容</a>
  <SiteHeader />
  <NuxtPage />
  <footer class="site-footer">
    <div class="container footer-inner">
      <span>典籍译馆</span>
      <span>中医古籍翻译</span>
    </div>
  </footer>
</template>
