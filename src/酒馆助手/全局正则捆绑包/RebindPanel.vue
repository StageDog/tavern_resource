<template>
  <div class="regex-bundle-rebind">
    <h3>重绑正则</h3>
    <label class="regex-bundle-rebind__id">
      <span>捆绑包 id</span>
      <input v-model="bundle_id" type="text" class="text_pole" placeholder="正则名称将添加 {id} 前缀" />
    </label>
    <h4>选择要绑定的全局正则</h4>
    <div class="regex-bundle-rebind__list">
      <label v-for="item in items" :key="item.id" class="checkbox_label">
        <input v-model="selected" type="checkbox" :value="item.id" />
        <span>
          {{ item.name }}
          <span v-if="item.missing" class="regex-bundle-rebind__note">(未导入)</span>
          <span v-else-if="item.owner !== undefined" class="regex-bundle-rebind__note">
            (已绑定到 {{ wrapBundleId(item.owner) }})
          </span>
        </span>
      </label>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  items: { id: string; name: string; owner?: string; missing: boolean }[];
}>();

const bundle_id = defineModel<string>('bundleId', { required: true });
const selected = defineModel<string[]>('selected', { required: true });

function wrapBundleId(bundle_id: string): string {
  return `{${bundle_id}}`;
}
</script>

<style scoped>
.regex-bundle-rebind__id {
  display: flex;
  align-items: center;
  gap: 0.5em;
  white-space: nowrap;
}
.regex-bundle-rebind__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.regex-bundle-rebind__note {
  opacity: 0.6;
}
</style>
