export interface VocabularyWord {
  id: string
  english: string
  chinese: string
  sentence?: string
  sentenceTranslation?: string
  category: string
}

export interface VocabularyExample {
  id: string
  sentence: string
  sentenceTranslation: string
}
