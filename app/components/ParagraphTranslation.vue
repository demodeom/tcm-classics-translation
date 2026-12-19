<script setup lang="ts">
defineProps<{ translation: string | null; modernExplanation?: string }>()
</script>

<template>
  <div class="translation-content">
    <div v-if="translation !== null">
      <p class="translation-label">整段译文</p>
      <p class="translation-text">{{ translation }}</p>
    </div>
    <div v-if="modernExplanation">
      <p class="translation-label">通俗说明</p>
      <p class="translation-text">{{ modernExplanation }}</p>
    </div>
  </div>
</template>

<style scoped>
.translation-content > div + div { margin-top: 1rem; }
.translation-label { margin-bottom: 0.3rem; color: var(--accent-dark); font: 700 0.86rem / 1.5 var(--sans); }
.translation-text { overflow-wrap: anywhere; white-space: pre-wrap; font-size: 0.97rem; line-height: 1.85; }
</style>
