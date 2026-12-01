<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { vocabulary, type VocabularyWord } from '../data/vocabulary'

type QuizMode = 'listening' | 'translation'
type Question = {
  target: VocabularyWord
  options: VocabularyWord[]
}

const STORAGE_KEY = 'toeic-learning-wrong-words'
const QUESTION_COUNT = 10
const mode = ref<QuizMode>('listening')
const questions = ref<Question[]>(createQuestions())
const questionIndex = ref(0)
const selectedId = ref<string | null>(null)
const sessionCorrect = ref(0)
const isFinished = ref(false)
const wrongWords = ref<VocabularyWord[]>([])
const expandedWords = ref<Set<string>>(new Set())
const showFeedbackSentence = ref(false)
const storageError = ref('')
const audioError = ref('')
const currentQuestion = computed(() => questions.value[questionIndex.value])
const selectedOption = computed(() =>
  currentQuestion.value?.options.find((option) => option.id === selectedId.value),
)
const isCorrect = computed(() => selectedOption.value?.id === currentQuestion.value?.target.id)
const progress = computed(() =>
  isFinished.value ? 100 : (questionIndex.value / questions.value.length) * 100,
)

function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const currentItem = shuffled[index]
    const swapItem = shuffled[swapIndex]
    if (currentItem !== undefined && swapItem !== undefined) {
      shuffled[index] = swapItem
      shuffled[swapIndex] = currentItem
    }
  }
  return shuffled
}

function shareMeaning(left: VocabularyWord, right: VocabularyWord): boolean {
  const leftMeanings = left.chinese.split(/[；/／、]/).map((meaning) => meaning.trim())
  const rightMeanings = new Set(right.chinese.split(/[；/／、]/).map((meaning) => meaning.trim()))
  return leftMeanings.some((meaning) => rightMeanings.has(meaning))
}

function createQuestions(): Question[] {
  return shuffle(vocabulary)
    .slice(0, QUESTION_COUNT)
    .map((target) => {
      const options = [target]
      const candidates = shuffle(
        vocabulary.filter((word) => word.id !== target.id && !shareMeaning(target, word)),
      )

      for (const candidate of candidates) {
        if (options.some((option) => shareMeaning(option, candidate))) continue
        options.push(candidate)
        if (options.length === 3) break
      }

      if (options.length !== 3) {
        throw new Error(`無法為「${target.english}」建立三個不同意思的選項。`)
      }

      return { target, options: shuffle(options) }
    })
}

function loadWrongWords() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return

    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) {
      throw new Error('錯題本資料格式不正確。')
    }

    const knownWords = new Map(vocabulary.map((word) => [word.id, word]))
    wrongWords.value = parsed
      .filter((id): id is string => typeof id === 'string')
      .map((id) => knownWords.get(id))
      .filter((word): word is VocabularyWord => word !== undefined)
  } catch (error) {
    storageError.value =
      error instanceof Error ? error.message : '無法讀取瀏覽器中的錯題本。'
  }
}

function saveWrongWord(word: VocabularyWord) {
  wrongWords.value = [word, ...wrongWords.value.filter((saved) => saved.id !== word.id)]
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wrongWords.value.map(({ id }) => id)))
    storageError.value = ''
  } catch (error) {
    storageError.value =
      error instanceof Error ? `錯題已暫存於本頁，但無法儲存到瀏覽器：${error.message}` : '無法儲存錯題本。'
  }
}

function answer(option: VocabularyWord) {
  if (selectedId.value || isFinished.value || !currentQuestion.value) return
  selectedId.value = option.id
  showFeedbackSentence.value = false
  if (option.id === currentQuestion.value.target.id) {
    sessionCorrect.value += 1
  } else {
    saveWrongWord(currentQuestion.value.target)
  }
}

function nextQuestion() {
  if (questionIndex.value === questions.value.length - 1) {
    isFinished.value = true
    return
  }
  questionIndex.value += 1
  selectedId.value = null
  showFeedbackSentence.value = false
}

function startNewQuiz() {
  questions.value = createQuestions()
  questionIndex.value = 0
  sessionCorrect.value = 0
  selectedId.value = null
  isFinished.value = false
  showFeedbackSentence.value = false
}

function setMode(nextMode: QuizMode) {
  if (mode.value === nextMode) return
  mode.value = nextMode
  startNewQuiz()
}

function speak(word: VocabularyWord): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      audioError.value = '目前的瀏覽器不支援語音播放，請改用 Chrome 或 Edge。'
      resolve()
      return
    }

    audioError.value = ''
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(word.english)
    utterance.lang = 'en-US'
    utterance.rate = 0.88
    utterance.onend = () => resolve()
    utterance.onerror = () => {
      audioError.value = '語音播放失敗，請再試一次。'
      resolve()
    }
    window.speechSynthesis.speak(utterance)
  })
}

async function playAllOptions() {
  if (!currentQuestion.value || selectedId.value) return
  for (const option of currentQuestion.value.options) {
    await speak(option)
  }
}

function toggleExpanded(wordId: string) {
  const next = new Set(expandedWords.value)
  if (next.has(wordId)) next.delete(wordId)
  else next.add(wordId)
  expandedWords.value = next
}

function clearWrongWords() {
  if (!window.confirm('確定要清除所有錯題嗎？')) return
  wrongWords.value = []
  try {
    localStorage.removeItem(STORAGE_KEY)
    storageError.value = ''
  } catch (error) {
    storageError.value =
      error instanceof Error ? `無法清除瀏覽器中的錯題本：${error.message}` : '無法清除錯題本。'
  }
}

onMounted(loadWrongWords)
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="/" aria-label="TOEIC Daily 首頁">
        <span class="brand-mark">T</span>
        <span>TOEIC<span class="brand-light"> DAILY</span></span>
      </a>
      <nav class="main-nav" aria-label="主要導覽">
        <RouterLink to="/">單字練習</RouterLink>
        <RouterLink to="/listening">短句聽力</RouterLink>
        <RouterLink to="/speaking">情境口說</RouterLink>
      </nav>
      <div class="topbar-right">
        <span class="streak-label"><span aria-hidden="true">✦</span> 每天一點，穩定進步</span>
        <button class="wrong-book-link" type="button" @click="toggleExpanded('book')">
          <span aria-hidden="true">▤</span>
          錯題本
          <span class="wrong-count">{{ wrongWords.length }}</span>
        </button>
      </div>
    </header>

    <main class="page-content">
      <div class="page-heading">
        <div>
          <p class="eyebrow">YOUR DAILY TOEIC PRACTICE</p>
          <h1>今天也來練習一下<span class="heading-dot">.</span></h1>
          <p class="heading-subtitle">熟悉常考單字，讓每一次練習都離目標更近。</p>
        </div>
        <div class="word-count-card">
          <span class="count-icon" aria-hidden="true">✳</span>
          <span><strong>{{ vocabulary.length }}</strong><small>精選常考單字</small></span>
        </div>
      </div>

      <section v-if="storageError" class="notice notice-error" role="status">
        {{ storageError }}
      </section>

      <div class="workspace-grid">
        <section class="quiz-card" aria-label="多益單字測驗">
          <div class="quiz-card-top">
            <div class="mode-tabs" role="tablist" aria-label="選擇練習模式">
              <button
                type="button"
                role="tab"
                :aria-selected="mode === 'listening'"
                :class="{ 'is-active': mode === 'listening' }"
                @click="setMode('listening')"
              >
                <span aria-hidden="true">♫</span> 聽力辨識
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="mode === 'translation'"
                :class="{ 'is-active': mode === 'translation' }"
                @click="setMode('translation')"
              >
                <span aria-hidden="true">文</span> 中文翻譯
              </button>
            </div>
            <span class="question-counter">
              {{ isFinished ? '本回合完成' : `QUESTION ${String(questionIndex + 1).padStart(2, '0')} / ${questions.length}` }}
            </span>
          </div>

          <div class="progress-track" aria-label="答題進度">
            <div class="progress-fill" :style="{ width: `${progress}%` }"></div>
          </div>

          <template v-if="!isFinished && currentQuestion">
            <div class="question-prompt">
              <span class="prompt-kicker">
                {{ mode === 'listening' ? 'LISTEN & CHOOSE' : 'READ & CHOOSE' }}
              </span>
              <template v-if="mode === 'listening'">
                <h2>{{ currentQuestion.target.chinese }}</h2>
                <p>聽聽看，哪一個英文單字符合這個意思？</p>
              </template>
              <template v-else>
                <h2 class="english-prompt">{{ currentQuestion.target.english }}</h2>
                <p>選出這個單字最適合的中文意思。</p>
                <button class="prompt-audio" type="button" @click="speak(currentQuestion.target)">
                  <span aria-hidden="true">▶</span> 聽發音
                </button>
              </template>
            </div>

            <div v-if="mode === 'listening'" class="listen-toolbar">
              <span>依序播放三個選項，再選出正確答案</span>
              <button class="play-all-button" type="button" :disabled="!!selectedId" @click="playAllOptions">
                <span aria-hidden="true">▶</span> 依序播放
              </button>
            </div>

            <div class="answer-list" :class="{ 'answer-list-audio': mode === 'listening' }">
              <div
                v-for="(option, index) in currentQuestion.options"
                :key="option.id"
                class="answer-option"
                :class="{
                  'is-selected': selectedId === option.id,
                  'is-correct': selectedId && option.id === currentQuestion.target.id,
                  'is-incorrect': selectedId === option.id && option.id !== currentQuestion.target.id,
                  'is-disabled': !!selectedId,
                }"
              >
                <span class="option-letter">{{ String.fromCharCode(65 + index) }}</span>
                <button
                  v-if="mode === 'listening'"
                  class="option-play"
                  type="button"
                  :aria-label="`播放選項 ${String.fromCharCode(65 + index)}`"
                  :disabled="!!selectedId"
                  @click="speak(option)"
                >
                  <span aria-hidden="true">▶</span>
                  <span>播放單字</span>
                </button>
                <span v-else class="option-text">{{ option.chinese }}</span>
                <button
                  class="choose-button"
                  type="button"
                  :disabled="!!selectedId"
                  @click="answer(option)"
                >
                  {{ selectedId === option.id ? (option.id === currentQuestion.target.id ? '答對了' : '再加油') : '選擇' }}
                </button>
              </div>
            </div>

            <p v-if="audioError" class="notice notice-error audio-notice" role="status">{{ audioError }}</p>

            <div v-if="selectedId" class="answer-feedback" :class="{ 'feedback-correct': isCorrect, 'feedback-incorrect': !isCorrect }" role="status">
              <span class="feedback-icon" aria-hidden="true">{{ isCorrect ? '✓' : '!' }}</span>
              <div class="feedback-copy">
                <strong>{{ isCorrect ? '答對了，做得很好！' : '差一點點，記住這個單字' }}</strong>
                <span v-if="!isCorrect">正確答案是 <b>{{ currentQuestion.target.english }}</b>（{{ currentQuestion.target.chinese }}）</span>
                <span v-else>{{ currentQuestion.target.english }} — {{ currentQuestion.target.chinese }}</span>
                <div v-if="showFeedbackSentence" class="example-sentence">
                  <template v-if="currentQuestion.target.sentence">
                    <p>{{ currentQuestion.target.sentence }}</p>
                    <p>{{ currentQuestion.target.sentenceTranslation }}</p>
                  </template>
                  <p v-else>這個單字的例句尚未補充。</p>
                </div>
                <button
                  v-if="currentQuestion.target.sentence"
                  class="sentence-toggle"
                  type="button"
                  @click="showFeedbackSentence = !showFeedbackSentence"
                >
                  {{ showFeedbackSentence ? '收起例句' : '查看常見例句' }}
                </button>
                <span v-else class="sentence-unavailable">此單字的例句尚未整理</span>
              </div>
              <button class="next-button" type="button" @click="nextQuestion">
                {{ questionIndex === questions.length - 1 ? '看本回合成績' : '下一題' }} <span aria-hidden="true">→</span>
              </button>
            </div>
          </template>

          <div v-else class="result-panel">
            <span class="result-sparkle" aria-hidden="true">✦</span>
            <p class="prompt-kicker">ROUND COMPLETE</p>
            <h2>練習完成，太棒了！</h2>
            <p class="result-score">答對 <strong>{{ sessionCorrect }}</strong> / {{ questions.length }} 題</p>
            <p class="result-caption">
              {{ wrongWords.length ? `錯題已收進錯題本，隨時回來複習。` : '本回合全對，繼續保持！' }}
            </p>
            <button class="primary-button" type="button" @click="startNewQuiz">再練習一回合 <span aria-hidden="true">→</span></button>
          </div>

          <div class="quiz-card-footer">
            <span><span class="footer-dot"></span> 單字依主題整理自多益常考範圍</span>
            <span>善用例句，讓記憶更深刻</span>
          </div>
        </section>

        <aside class="side-column">
          <section class="side-card wrong-summary">
            <div class="side-card-heading">
              <div>
                <p class="eyebrow">REVIEW & IMPROVE</p>
                <h2>我的錯題本</h2>
              </div>
              <span class="book-icon" aria-hidden="true">▤</span>
            </div>
            <p class="side-description">答錯的單字會自動收藏在這裡，記得回來複習喔。</p>
            <div class="wrong-stat">
              <strong>{{ wrongWords.length }}</strong>
              <span>個待複習單字</span>
            </div>
            <button class="outline-button" type="button" @click="toggleExpanded('book')">
              {{ expandedWords.has('book') ? '收起錯題本' : '查看錯題本' }} <span aria-hidden="true">→</span>
            </button>
          </section>

          <section class="tip-card">
            <span class="tip-icon" aria-hidden="true">✦</span>
            <p class="eyebrow">STUDY TIP</p>
            <h3>用例句記住單字</h3>
            <p>答對後看看例句，從真實情境掌握單字用法，記得更牢。</p>
          </section>
        </aside>
      </div>

      <section v-if="expandedWords.has('book')" class="wrong-book-panel" aria-label="錯題本內容">
        <div class="wrong-book-heading">
          <div>
            <p class="eyebrow">YOUR REVIEW LIST</p>
            <h2>錯題本 <span>{{ wrongWords.length }}</span></h2>
          </div>
          <div class="wrong-book-actions">
            <button v-if="wrongWords.length" class="clear-button" type="button" @click="clearWrongWords">清除錯題</button>
            <button class="close-button" type="button" aria-label="關閉錯題本" @click="toggleExpanded('book')">×</button>
          </div>
        </div>
        <div v-if="wrongWords.length" class="wrong-word-list">
          <article v-for="word in wrongWords" :key="word.id" class="wrong-word-item">
            <div class="wrong-word-main">
              <div>
                <p class="word-category">{{ word.category }}</p>
                <h3>{{ word.english }}</h3>
                <p class="word-meaning">{{ word.chinese }}</p>
              </div>
              <div class="word-actions">
                <button class="small-icon-button" type="button" :aria-label="`播放 ${word.english} 發音`" @click="speak(word)">▶</button>
                <button
                  class="example-button"
                  type="button"
                  :disabled="!word.sentence"
                  @click="toggleExpanded(word.id)"
                >
                  {{ word.sentence ? (expandedWords.has(word.id) ? '收起例句' : '看例句') : '例句未補' }}
                </button>
              </div>
            </div>
            <div v-if="expandedWords.has(word.id) && word.sentence" class="wrong-example">
              <p>{{ word.sentence }}</p>
              <p>{{ word.sentenceTranslation }}</p>
            </div>
          </article>
        </div>
        <div v-else class="empty-state">
          <span aria-hidden="true">✓</span>
          <h3>目前沒有錯題，表現很好！</h3>
          <p>練習時答錯的單字會自動收錄在這裡。</p>
        </div>
      </section>

      <footer class="page-footer">
        <span>學習進步，從每天一點點開始。</span>
        <span>你的錯題只儲存在這台裝置的瀏覽器中。</span>
      </footer>
    </main>
  </div>
</template>
