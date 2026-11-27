<script setup lang="ts">
/**
 * Emner inn i karaktersnittet.
 *
 * Lim inn er hovedveien. Ingen norske læresteder har et dokumentert offentlig
 * emne-API for enkeltstudenter, og en udokumentert intern URL kan forsvinne
 * når som helst — mens utklippstavla alltid virker.
 */

import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import { LETTER_GRADES, emptyCourse, parseCourses, type Grade } from '@/data/study/grades.ts'
import { DEFAULT_GRADES_SETTINGS, isGradesSettings, type GradesSettings } from './settings.ts'

const props = defineProps<{ instanceId: string }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

const settings = useWidgetSettings<GradesSettings>(
  props.instanceId,
  DEFAULT_GRADES_SETTINGS,
  isGradesSettings,
)

const GRADE_OPTIONS: Grade[] = [...LETTER_GRADES, 'pass', 'fail']

const paste = ref('')
const skipped = ref<string[]>([])
const imported = ref(0)

const importPaste = () => {
  const result = parseCourses(paste.value)
  settings.value = { ...settings.value, courses: [...settings.value.courses, ...result.courses] }
  imported.value = result.courses.length
  skipped.value = result.skipped
  paste.value = ''
}

const addBlank = () => {
  settings.value = { ...settings.value, courses: [...settings.value.courses, emptyCourse()] }
}

const remove = (id: string) => {
  settings.value = {
    ...settings.value,
    courses: settings.value.courses.filter((c) => c.id !== id),
  }
}

const clearAll = () => {
  settings.value = { ...settings.value, courses: [] }
  skipped.value = []
  imported.value = 0
}
</script>

<template>
  <div class="flex h-full flex-col gap-3 overflow-auto p-3">
    <div>
      <h3 class="eyebrow mb-1.5">{{ t('grades.pasteHeading') }}</h3>
      <textarea
        v-model="paste"
        rows="4"
        :placeholder="t('grades.pastePlaceholder')"
        :aria-label="t('grades.pasteHeading')"
        class="w-full border border-line bg-paper px-2 py-1.5 font-mono text-xs text-ink placeholder:text-faint"
      ></textarea>
      <p class="mt-1 text-[0.7rem] leading-relaxed text-muted">{{ t('grades.pasteNote') }}</p>
      <button type="button" class="btn mt-2" :disabled="paste.trim() === ''" @click="importPaste">
        <AppIcon name="upload" :size="14" />
        {{ t('grades.import') }}
      </button>

      <p v-if="imported > 0" class="mt-1.5 text-[0.7rem] text-positive">
        {{ t('grades.imported', { count: imported }) }}
      </p>
      <div v-if="skipped.length > 0" class="mt-1.5">
        <p class="text-[0.7rem] text-warning">{{ t('grades.skipped', { count: skipped.length }) }}</p>
        <ul class="mt-0.5 list-inside list-disc font-mono text-[0.65rem] text-faint">
          <li v-for="(line, i) in skipped.slice(0, 4)" :key="i" class="truncate">{{ line }}</li>
        </ul>
      </div>
    </div>

    <div class="border-t border-line pt-3">
      <div class="mb-1.5 flex items-center gap-2">
        <h3 class="eyebrow">{{ t('grades.courses') }}</h3>
        <button type="button" class="btn ml-auto" @click="addBlank">
          <AppIcon name="plus" :size="14" />
          {{ t('grades.addBlank') }}
        </button>
      </div>

      <ul v-if="settings.courses.length > 0" role="list" class="divide-y divide-line border border-line">
        <li v-for="course in settings.courses" :key="course.id" class="flex items-center gap-1 p-1.5">
          <input
            v-model="course.code"
            type="text"
            :aria-label="t('grades.code')"
            placeholder="TDT4109"
            class="w-24 shrink-0 border border-line bg-paper px-1.5 py-1 font-mono text-xs text-ink placeholder:text-faint"
          />
          <input
            v-model="course.name"
            type="text"
            :aria-label="t('grades.name')"
            class="min-w-0 flex-1 border border-line bg-paper px-1.5 py-1 text-xs text-ink"
          />
          <input
            v-model.number="course.credits"
            type="number"
            min="0.5"
            max="60"
            step="2.5"
            :aria-label="t('grades.creditsLabel')"
            class="tnum w-16 shrink-0 border border-line bg-paper px-1.5 py-1 font-mono text-xs text-ink"
          />
          <select
            v-model="course.grade"
            :aria-label="t('grades.grade')"
            class="w-20 shrink-0 border border-line bg-paper px-1 py-1 font-mono text-xs text-ink"
          >
            <option v-for="grade in GRADE_OPTIONS" :key="grade" :value="grade">
              {{ grade === 'pass' ? t('grades.pass') : grade === 'fail' ? t('grades.fail') : grade }}
            </option>
          </select>
          <button
            type="button"
            class="shrink-0 px-1 text-faint transition-colors duration-150 hover:text-critical"
            :aria-label="t('grades.remove', { code: course.code || course.name })"
            @click="remove(course.id)"
          >
            <AppIcon name="close" :size="14" />
          </button>
        </li>
      </ul>

      <button
        v-if="settings.courses.length > 0"
        type="button"
        class="btn mt-2"
        @click="clearAll"
      >
        <AppIcon name="trash" :size="14" />
        {{ t('grades.clear') }}
      </button>
    </div>

    <div class="border-t border-line pt-3">
      <h3 class="eyebrow mb-1.5">{{ t('grades.targetSection') }}</h3>
      <div class="flex gap-2">
        <label class="flex flex-1 flex-col gap-1">
          <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
            {{ t('grades.remainingCredits') }}
          </span>
          <input
            v-model.number="settings.remainingCredits"
            type="number"
            min="0"
            max="400"
            step="7.5"
            class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
          />
        </label>
        <label class="flex flex-1 flex-col gap-1">
          <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
            {{ t('grades.targetAverage') }}
          </span>
          <input
            v-model.number="settings.target"
            type="number"
            min="0"
            max="5"
            step="0.1"
            class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
          />
        </label>
      </div>
    </div>

    <label class="flex items-center gap-2 border-t border-line pt-3 text-sm text-ink">
      <input v-model="settings.includeFailed" type="checkbox" class="h-4 w-4 accent-accent" />
      {{ t('grades.includeFailed') }}
    </label>
    <p class="text-[0.7rem] leading-relaxed text-muted">{{ t('grades.includeFailedNote') }}</p>

    <button type="button" class="btn btn-primary mt-auto self-start" @click="emit('close')">
      {{ t('common.done') }}
    </button>
  </div>
</template>
