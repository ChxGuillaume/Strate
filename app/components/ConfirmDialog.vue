<script setup lang="ts">
const state = useConfirmation()
function answer(ok: boolean) {
  state.value?.resolve(ok)
  state.value = null
}
</script>

<template>
  <UModal :open="!!state" :title="state?.title" :description="state?.description" @update:open="open => !open && answer(false)">
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" label="Cancel" @click="answer(false)" />
        <UButton :label="state?.label || 'Confirm'" @click="answer(true)" />
      </div>
    </template>
  </UModal>
</template>
