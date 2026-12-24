export default defineAppConfig({
  ui: {
    colors: { neutral: 'stone' },
    button: { slots: { base: 'rounded-full font-semibold' } },
    badge: { slots: { base: 'rounded-full font-semibold' } },
    switch: { slots: { thumb: 'duration-300 ease-[cubic-bezier(.3,1.6,.5,1)]' } },
    tabs: { slots: { list: 'rounded-full', indicator: 'rounded-full', trigger: 'rounded-full' } },
    formField: { slots: { label: 'font-semibold text-highlighted' } },
    modal: { slots: { overlay: 'backdrop-blur-xs', title: 'font-display text-xl font-black tracking-tight' }, variants: { fullscreen: { false: { content: 'rounded-[1.75rem]' } } } },
    slideover: { slots: { content: 'sm:rounded-l-[2rem] overflow-hidden', title: 'font-display text-2xl font-black tracking-tight' } }
  }
})
