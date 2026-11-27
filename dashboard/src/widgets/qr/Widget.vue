<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { MAX_BYTES, generate, toPath, totalSize } from '@/data/tools/qr.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t } = useI18n()

const text = ref('https://dashboard.olteng.no')

const result = computed(() => (text.value === '' ? null : generate(text.value)))
const code = computed(() => (result.value?.ok ? result.value.code : null))

const byteLength = computed(() => new TextEncoder().encode(text.value).length)

const download = () => {
  if (!code.value) return
  const n = totalSize(code.value)
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">`,
    `<rect width="${n}" height="${n}" fill="#ffffff"/>`,
    `<path d="${toPath(code.value)}" fill="#000000"/>`,
    '</svg>',
  ].join('')

  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'qr.svg'
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex h-full flex-col gap-2 p-3">
    <input
      v-model="text"
      type="text"
      spellcheck="false"
      :aria-label="t('qr.input')"
      :placeholder="t('qr.placeholder')"
      class="shrink-0 border border-line bg-paper px-2 py-1.5 font-mono text-xs text-ink placeholder:text-faint"
    />

    <div v-if="code" class="flex min-h-0 flex-1 items-center justify-center">
      <!-- Svart på hvitt, alltid. En QR-kode i fargemodusens farger kan ha for
           lav kontrast til å leses, og en kode som ikke kan leses er ingen kode. -->
      <svg
        class="h-full max-h-full w-auto max-w-full"
        :viewBox="`0 0 ${totalSize(code)} ${totalSize(code)}`"
        shape-rendering="crispEdges"
        role="img"
        :aria-label="t('qr.alt', { text })"
      >
        <rect :width="totalSize(code)" :height="totalSize(code)" fill="#ffffff" />
        <path :d="toPath(code)" fill="#000000" />
      </svg>
    </div>

    <p v-else-if="result && !result.ok" class="flex-1 text-xs leading-relaxed text-critical">
      {{ t('qr.tooLong', { max: MAX_BYTES, length: byteLength }) }}
    </p>

    <div v-if="code" class="flex shrink-0 items-center gap-2 border-t border-line pt-2">
      <p class="font-mono text-[0.65rem] text-faint">
        {{ t('qr.info', { version: code.version, size: code.size, mask: code.mask, bytes: byteLength }) }}
      </p>
      <button type="button" class="btn ml-auto" @click="download">
        <AppIcon name="download" :size="14" />
        SVG
      </button>
    </div>

    <p class="shrink-0 text-[0.65rem] leading-relaxed text-faint">{{ t('qr.note') }}</p>
  </div>
</template>
