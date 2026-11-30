import vocabularyMarkdown from '../../docs/多益 10 大主題常考單字.md?raw'
import type { VocabularyWord } from './vocabulary-types'
export type { VocabularyWord } from './vocabulary-types'
import { examples as HumanResourcesExamples } from './vocabulary-examples/human-resources'
import { examples as MeetingsAndSchedulingExamples } from './vocabulary-examples/meetings-and-scheduling'
import { examples as OfficeEquipmentExamples } from './vocabulary-examples/office-equipment'
import { examples as PurchasingOrdersExamples } from './vocabulary-examples/purchasing-orders'
import { examples as FinanceBankingExamples } from './vocabulary-examples/finance-banking'
import { examples as MarketingAdvertisingExamples } from './vocabulary-examples/marketing-advertising'
import { examples as TravelTransportationExamples } from './vocabulary-examples/travel-transportation'
import { examples as DiningEventsExamples } from './vocabulary-examples/dining-events'
import { examples as ContractsLegalExamples } from './vocabulary-examples/contracts-legal'
import { examples as ManufacturingProductionExamples } from './vocabulary-examples/manufacturing-production'

const topicExamples = [
  ...HumanResourcesExamples,
  ...MeetingsAndSchedulingExamples,
  ...OfficeEquipmentExamples,
  ...PurchasingOrdersExamples,
  ...FinanceBankingExamples,
  ...MarketingAdvertisingExamples,
  ...TravelTransportationExamples,
  ...DiningEventsExamples,
  ...ContractsLegalExamples,
  ...ManufacturingProductionExamples,
]

function parseVocabulary(markdown: string): VocabularyWord[] {
  const extensionStart = markdown.indexOf('5,000')
  if (extensionStart === -1) {
    throw new Error('找不到多益單字庫的延伸單字區段。')
  }

  const entriesWithoutChineseTranslation = new Map([['DJ DJ', ['DJ', '唱片騎師']]])
  const wordsById = new Map<string, VocabularyWord>()
  let category = '多益常考'

  for (const line of markdown.slice(extensionStart).split(/\r?\n/)) {
    if (line.startsWith('## ')) {
      category = line.slice(3).trim()
    }

    if (!line.includes('｜')) continue

    for (const rawEntry of line.split('｜')) {
      const entry = rawEntry.trim()
      if (!entry) continue

      const firstChineseCharacter = entry.search(/[\u3400-\u9fff]/)
      const untranslatedEntry = entriesWithoutChineseTranslation.get(entry)
      if (firstChineseCharacter === -1 && !untranslatedEntry) {
        throw new Error(`無法解析單字庫詞條：「${entry}」。`)
      }

      const english = untranslatedEntry?.[0] ?? entry.slice(0, firstChineseCharacter).trim()
      const chinese = untranslatedEntry?.[1] ?? entry.slice(firstChineseCharacter).trim()
      if (!english || !chinese) {
        throw new Error(`單字或中文翻譯不可為空：「${entry}」。`)
      }

      const id = english.toLowerCase()
      const existing = wordsById.get(id)
      if (existing) {
        const meanings = new Set(existing.chinese.split('；').map((meaning) => meaning.trim()))
        if (!meanings.has(chinese)) existing.chinese = `${existing.chinese}；${chinese}`
        continue
      }

      wordsById.set(id, { id, english, chinese, category })
    }
  }

  const examplesById = new Map(topicExamples.map((word) => [word.id, word]))
  return [...wordsById.values()].map((word) => {
    const example = examplesById.get(word.id)
    return example
      ? {
          ...word,
          sentence: example.sentence,
          sentenceTranslation: example.sentenceTranslation,
        }
      : word
  })
}

export const vocabulary = parseVocabulary(vocabularyMarkdown)
