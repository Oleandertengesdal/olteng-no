<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import {
  decodeBase64,
  decodeJwt,
  decodeUrl,
  encodeBase64,
  encodeUrlComponent,
  encodeUrlWhole,
  jwtStatus,
  parseUrl,
} from '@/data/tools/encoding.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t, locale } = useI18n()

type Mode = 'base64' | 'url' | 'jwt'
const mode = ref<Mode>('base64')
const input = ref('')

const base64 = computed(() => ({
  encoded: input.value === '' ? '' : encodeBase64(input.value),
  decoded: input.value === '' ? null : decodeBase64(input.value),
}))

const url = computed(() => ({
  component: input.value === '' ? '' : encodeUrlComponent(input.value),
  whole: input.value === '' ? '' : encodeUrlWhole(input.value),
  decoded: input.value === '' ? null : decodeUrl(input.value),
  parts: parseUrl(input.value),
}))

const jwt = computed(() => (input.value === '' ? null : decodeJwt(input.value)))
const status = computed(() => (jwt.value ? jwtStatus(jwt.value, Date.now()) : null))

const formatTime = (ms: number) =>
  new Date(ms).toLocaleString(locale.value === 'nb' ? 'nb-NO' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

const copy = (text: string) => navigator.clipboard.writeText(text)
</script>

<template>
  <div class="flex h-full flex-col gap-2 overflow-auto p-3">
    <div role="tablist" class="flex gap-px bg-line">
      <button
        v-for="option in (['base64', 'url', 'jwt'] as Mode[])"
        :key="option"
        type="button"
        role="tab"
        :aria-selected="mode === option"
        class="flex-1 bg-surface px-2 py-1 font-mono text-[0.65rem] uppercase tracking-[0.08em] transition-colors duration-150"
        :class="mode === option ? 'text-accent' : 'text-faint hover:text-ink'"
        @click="mode = option"
      >
        {{ option === 'jwt' ? 'JWT' : option === 'url' ? 'URL' : 'Base64' }}
      </button>
    </div>

    <textarea
      v-model="input"
      rows="3"
      spellcheck="false"
      :aria-label="t('encoding.input')"
      :placeholder="mode === 'jwt' ? 'eyJhbGciOi...' : t('encoding.placeholder')"
      class="shrink-0 resize-none border border-line bg-paper p-2 font-mono text-xs text-ink placeholder:text-faint"
    ></textarea>

    <!-- Base64 -->
    <template v-if="mode === 'base64'">
      <div v-if="base64.encoded" class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <p class="eyebrow mb-0.5">{{ t('encoding.encoded') }}</p>
          <p class="break-all font-mono text-xs text-ink">{{ base64.encoded }}</p>
        </div>
        <button type="button" class="shrink-0 text-faint hover:text-accent" :aria-label="t('common.copy')" @click="copy(base64.encoded)">
          <AppIcon name="file" :size="14" />
        </button>
      </div>
      <div v-if="base64.decoded !== null" class="border-t border-line pt-2">
        <p class="eyebrow mb-0.5">{{ t('encoding.decoded') }}</p>
        <p class="whitespace-pre-wrap break-all font-mono text-xs text-ink">{{ base64.decoded }}</p>
      </div>
      <p v-else-if="input" class="border-t border-line pt-2 text-xs text-muted">
        {{ t('encoding.notBase64') }}
      </p>
    </template>

    <!-- URL -->
    <template v-else-if="mode === 'url'">
      <div v-if="url.component" class="space-y-2">
        <div>
          <p class="eyebrow mb-0.5">{{ t('encoding.component') }}</p>
          <p class="break-all font-mono text-xs text-ink">{{ url.component }}</p>
          <p class="text-[0.65rem] leading-relaxed text-faint">{{ t('encoding.componentNote') }}</p>
        </div>
        <div>
          <p class="eyebrow mb-0.5">{{ t('encoding.whole') }}</p>
          <p class="break-all font-mono text-xs text-ink">{{ url.whole }}</p>
          <p class="text-[0.65rem] leading-relaxed text-faint">{{ t('encoding.wholeNote') }}</p>
        </div>
      </div>
      <div v-if="url.decoded !== null && url.decoded !== input" class="border-t border-line pt-2">
        <p class="eyebrow mb-0.5">{{ t('encoding.decoded') }}</p>
        <p class="break-all font-mono text-xs text-ink">{{ url.decoded }}</p>
      </div>
      <div v-if="url.parts" class="border-t border-line pt-2">
        <p class="eyebrow mb-1">{{ t('encoding.parts') }}</p>
        <dl class="space-y-0.5 font-mono text-xs">
          <div class="flex gap-2"><dt class="w-16 shrink-0 text-faint">host</dt><dd class="text-ink">{{ url.parts.host }}</dd></div>
          <div class="flex gap-2"><dt class="w-16 shrink-0 text-faint">sti</dt><dd class="break-all text-ink">{{ url.parts.path }}</dd></div>
          <div v-for="pair in url.parts.query" :key="pair.key" class="flex gap-2">
            <dt class="w-16 shrink-0 truncate text-faint">{{ pair.key }}</dt>
            <dd class="break-all text-ink">{{ pair.value }}</dd>
          </div>
        </dl>
      </div>
    </template>

    <!-- JWT -->
    <template v-else>
      <template v-if="jwt">
        <p
          class="font-mono text-[0.7rem] uppercase tracking-[0.1em]"
          :class="status === 'expired' ? 'text-critical' : status === 'valid-window' ? 'text-positive' : 'text-muted'"
        >
          {{ t(`encoding.jwt.${status}`) }}
        </p>
        <p v-if="jwt.expiresAt" class="font-mono text-[0.65rem] text-faint">
          exp {{ formatTime(jwt.expiresAt) }}
        </p>

        <div>
          <p class="eyebrow mb-0.5">{{ t('encoding.header') }}</p>
          <pre class="overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-ink">{{ JSON.stringify(jwt.header, null, 2) }}</pre>
        </div>
        <div class="border-t border-line pt-2">
          <p class="eyebrow mb-0.5">{{ t('encoding.payload') }}</p>
          <pre class="overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-ink">{{ JSON.stringify(jwt.payload, null, 2) }}</pre>
        </div>

        <!-- Den viktigste setningen i hele widgeten. -->
        <p class="border-t border-line pt-2 text-[0.7rem] leading-relaxed text-warning">
          {{ t('encoding.jwt.notVerified') }}
        </p>
      </template>
      <p v-else-if="input" class="text-xs text-muted">{{ t('encoding.notJwt') }}</p>
    </template>

    <p class="mt-auto shrink-0 border-t border-line pt-2 text-[0.65rem] leading-relaxed text-faint">
      {{ t('encoding.localNote') }}
    </p>
  </div>
</template>
