<template>
  <div class="regex-bundle-list">
    <h3>{{ title }}</h3>
    <div v-for="line in description" :key="line">{{ line }}</div>
    <ol v-if="items.length > 0">
      <li v-for="item in items" :key="item.id">
        {{ item.name }}<span v-if="item.note" class="regex-bundle-list__note"> ({{ item.note }})</span>
      </li>
    </ol>
    <div v-for="line in footer" :key="line">{{ line }}</div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    description?: string[];
    items?: { id: string; name: string; note?: string }[];
    footer?: string[];
  }>(),
  { description: () => [], items: () => [], footer: () => [] },
);
</script>

<style scoped>
.regex-bundle-list ol {
  margin: 0.5em 0;
  padding-left: 2em;
}
.regex-bundle-list__note {
  opacity: 0.6;
}
</style>
