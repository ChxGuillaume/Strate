export default defineNuxtPlugin(() => {
  document.documentElement.dataset.palette = usePalette().value
})
