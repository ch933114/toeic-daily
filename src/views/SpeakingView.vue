<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import {
  conversationCategories,
  practiceConversations,
  type ConversationRole,
  type PracticeConversation,
} from '../data/conversation-practice'

interface RecognitionAlternative {
  transcript: string
}

interface RecognitionResult extends ArrayLike<RecognitionAlternative> {
  readonly isFinal: boolean
}

interface RecognitionEvent {
  readonly resultIndex: number
  readonly results: ArrayLike<RecognitionResult>
}

interface RecognitionErrorEvent {
  readonly error: string
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike
type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

const selectedCategory = ref<(typeof conversationCategories)[number] | '全部'>('全部')
const selectedConversationId = ref(practiceConversations[0]?.id ?? '')
const selectedRole = ref<ConversationRole>('first')
const viewMode = ref<'practice' | 'full'>('practice')
const lineIndex = ref(0)
const isFinished = ref(false)
const showTranslations = ref(false)
const isPlaying = ref(false)
const isRecording = ref(false)
const audioMessage = ref('')
const recognitionMessage = ref('')
const recognizedTranscript = ref('')
let activeRecognition: SpeechRecognitionLike | null = null
let playbackToken = 0

const filteredConversations = computed(() =>
  selectedCategory.value === '全部'
    ? practiceConversations
    : practiceConversations.filter(
        (conversation) => conversation.category === selectedCategory.value,
      ),
)
const currentConversation = computed(() =>
  practiceConversations.find((conversation) => conversation.id === selectedConversationId.value),
)
const currentLine = computed(() => currentConversation.value?.lines[lineIndex.value])
const isUserTurn = computed(() => currentLine.value?.speaker === selectedRole.value)
const progress = computed(() => {
  const lineCount = currentConversation.value?.lines.length ?? 1
  return isFinished.value ? 100 : (lineIndex.value / lineCount) * 100
})

function stopRecognition() {
  const recognition = activeRecognition
  activeRecognition = null
  isRecording.value = false
  recognition?.abort()
}

function stopPlayback() {
  playbackToken += 1
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  isPlaying.value = false
}

function resetPractice() {
  stopRecognition()
  stopPlayback()
  lineIndex.value = 0
  isFinished.value = false
  recognizedTranscript.value = ''
  audioMessage.value = ''
  recognitionMessage.value = ''
}

function selectCategory(category: (typeof conversationCategories)[number] | '全部') {
  selectedCategory.value = category
  const firstConversation = filteredConversations.value[0]
  if (firstConversation) selectedConversationId.value = firstConversation.id
  resetPractice()
}

function selectConversation(conversation: PracticeConversation) {
  selectedConversationId.value = conversation.id
  resetPractice()
}

function selectRole(role: ConversationRole) {
  selectedRole.value = role
  resetPractice()
}

function playSample(text: string) {
  if (!('speechSynthesis' in window)) {
    audioMessage.value = '目前的瀏覽器不支援語音播放，請改用 Chrome 或 Edge。'
    return
  }

  stopPlayback()
  audioMessage.value = ''
  const currentPlaybackToken = playbackToken
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = 0.88
  utterance.onend = () => {
    if (currentPlaybackToken !== playbackToken) return
    isPlaying.value = false
  }
  utterance.onerror = () => {
    if (currentPlaybackToken !== playbackToken) return
    isPlaying.value = false
    audioMessage.value = '語音播放失敗，請確認瀏覽器音訊設定後再試一次。'
  }
  isPlaying.value = true
  window.speechSynthesis.speak(utterance)
}

async function playCompleteConversation() {
  if (!currentConversation.value) return
  if (!('speechSynthesis' in window)) {
    audioMessage.value = '目前的瀏覽器不支援語音播放，請改用 Chrome 或 Edge。'
    return
  }

  stopPlayback()
  audioMessage.value = ''
  const currentPlaybackToken = playbackToken
  isPlaying.value = true

  for (const line of currentConversation.value.lines) {
    if (currentPlaybackToken !== playbackToken) return
    const utterance = new SpeechSynthesisUtterance(line.text)
    utterance.lang = 'en-US'
    utterance.rate = 0.88
    const played = await new Promise<boolean>((resolve) => {
      utterance.onend = () => resolve(true)
      utterance.onerror = () => resolve(false)
      window.speechSynthesis.speak(utterance)
    })
    if (currentPlaybackToken !== playbackToken) return
    if (!played) {
      audioMessage.value = '語音播放失敗，請確認瀏覽器音訊設定後再試一次。'
      break
    }
    await new Promise((resolve) => window.setTimeout(resolve, 350))
  }

  if (currentPlaybackToken === playbackToken) isPlaying.value = false
}

function setViewMode(mode: 'practice' | 'full') {
  if (viewMode.value === mode) return
  stopRecognition()
  stopPlayback()
  viewMode.value = mode
  audioMessage.value = ''
  recognitionMessage.value = ''
}

function recognitionErrorMessage(error: string): string {
  if (error === 'not-allowed' || error === 'service-not-allowed') {
    return '無法使用麥克風，請在瀏覽器設定中允許麥克風權限後再試。'
  }
  if (error === 'no-speech') return '沒有聽到語音，請靠近麥克風再試一次。'
  if (error === 'network') return '語音辨識連線失敗，請檢查網路後再試。'
  return '語音辨識發生問題，請重試或播放示範後自行練習。'
}

function startSpeakingPractice() {
  if (!currentLine.value || isRecording.value) return

  const recognitionWindow = window as WindowWithSpeechRecognition
  const Recognition =
    recognitionWindow.SpeechRecognition ?? recognitionWindow.webkitSpeechRecognition
  if (!Recognition) {
    recognitionMessage.value = '此瀏覽器不支援語音辨識；可以播放示範句，再自行開口練習。'
    return
  }

  stopPlayback()
  recognitionMessage.value = ''
  recognizedTranscript.value = ''
  const recognition = new Recognition()
  activeRecognition = recognition
  recognition.lang = 'en-US'
  recognition.interimResults = true
  recognition.maxAlternatives = 1
  recognition.onresult = (event) => {
    if (activeRecognition !== recognition) return
    const transcripts: string[] = []
    for (let index = 0; index < event.results.length; index += 1) {
      const result = event.results[index]
      const alternative = result?.[0]
      if (alternative) transcripts.push(alternative.transcript)
    }
    recognizedTranscript.value = transcripts.join(' ').trim()
  }
  recognition.onerror = (event) => {
    if (activeRecognition !== recognition) return
    recognitionMessage.value = recognitionErrorMessage(event.error)
    isRecording.value = false
    activeRecognition = null
  }
  recognition.onend = () => {
    if (activeRecognition !== recognition) return
    isRecording.value = false
    activeRecognition = null
  }

  try {
    recognition.start()
    isRecording.value = true
  } catch (error) {
    activeRecognition = null
    isRecording.value = false
    recognitionMessage.value =
      error instanceof Error ? `無法啟動語音辨識：${error.message}` : '無法啟動語音辨識，請重試。'
  }
}

function nextLine() {
  if (!currentConversation.value || isFinished.value) return
  stopRecognition()
  recognizedTranscript.value = ''
  recognitionMessage.value = ''
  if (lineIndex.value === currentConversation.value.lines.length - 1) {
    isFinished.value = true
    return
  }
  lineIndex.value += 1
}

onUnmounted(() => {
  stopRecognition()
  stopPlayback()
})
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
      </div>
    </header>

    <main class="page-content speaking-page">
      <div class="page-heading">
        <div>
          <p class="eyebrow">EVERYDAY CONVERSATION PRACTICE</p>
          <h1>把英文說進日常<span class="heading-dot">.</span></h1>
          <p class="heading-subtitle">閱讀完整對話，或選擇角色逐句開口練習。</p>
        </div>
        <div class="word-count-card speaking-count">
          <span class="count-icon" aria-hidden="true">◖</span>
          <span
            ><strong>{{ practiceConversations.length }}</strong
            ><small>生活情境</small></span
          >
        </div>
      </div>

      <section class="practice-layout" aria-label="日常情境口說練習">
        <aside class="scenario-panel">
          <div class="panel-heading">
            <div>
              <p class="prompt-kicker">CHOOSE A SCENE</p>
              <h2>選擇情境</h2>
            </div>
            <span class="scene-count">{{ filteredConversations.length }} 個情境</span>
          </div>

          <div class="category-list" aria-label="情境分類">
            <button
              class="category-chip"
              :class="{ 'is-selected': selectedCategory === '全部' }"
              type="button"
              :aria-pressed="selectedCategory === '全部'"
              @click="selectCategory('全部')"
            >
              全部
            </button>
            <button
              v-for="category in conversationCategories"
              :key="category"
              class="category-chip"
              :class="{ 'is-selected': selectedCategory === category }"
              type="button"
              :aria-pressed="selectedCategory === category"
              @click="selectCategory(category)"
            >
              {{ category }}
            </button>
          </div>

          <div class="scenario-list">
            <button
              v-for="conversation in filteredConversations"
              :key="conversation.id"
              class="scenario-option"
              :class="{ 'is-selected': selectedConversationId === conversation.id }"
              type="button"
              @click="selectConversation(conversation)"
            >
              <span class="scenario-category">{{ conversation.category }}</span>
              <strong>{{ conversation.title }}</strong>
              <span class="scenario-description">{{ conversation.description }}</span>
            </button>
          </div>
        </aside>

        <section v-if="currentConversation" class="conversation-panel">
          <div class="conversation-heading">
            <div>
              <p class="prompt-kicker">{{ currentConversation.category }} · ROLE PLAY</p>
              <h2>{{ currentConversation.title }}</h2>
              <p>{{ currentConversation.description }}</p>
            </div>
            <button class="restart-button" type="button" @click="resetPractice">重新開始</button>
          </div>

          <div class="view-mode-tabs" role="tablist" aria-label="對話練習模式">
            <button
              type="button"
              role="tab"
              :aria-selected="viewMode === 'practice'"
              :class="{ 'is-active': viewMode === 'practice' }"
              @click="setViewMode('practice')"
            >
              逐句練習
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="viewMode === 'full'"
              :class="{ 'is-active': viewMode === 'full' }"
              @click="setViewMode('full')"
            >
              完整對話
            </button>
          </div>

          <div v-if="viewMode === 'practice'" class="role-picker">
            <span>選擇你要扮演的角色</span>
            <div class="role-options">
              <button
                v-for="role in ['first', 'second'] as const"
                :key="role"
                class="role-option"
                :class="{ 'is-selected': selectedRole === role }"
                type="button"
                :aria-pressed="selectedRole === role"
                @click="selectRole(role)"
              >
                {{ currentConversation.roles[role] }}
                <span v-if="selectedRole === role" aria-hidden="true">✓</span>
              </button>
            </div>
          </div>

          <section v-if="viewMode === 'full'" class="full-dialogue-reader">
            <div class="reading-toolbar">
              <span>完整對話 · {{ currentConversation.lines.length }} 句</span>
              <div>
                <button
                  class="translation-button"
                  type="button"
                  @click="showTranslations = !showTranslations"
                >
                  {{ showTranslations ? '隱藏翻譯' : '顯示翻譯' }}
                </button>
                <button
                  class="listen-button"
                  type="button"
                  :disabled="isPlaying"
                  @click="playCompleteConversation"
                >
                  <span aria-hidden="true">{{ isPlaying ? '♫' : '▶' }}</span>
                  {{ isPlaying ? '播放中…' : '播放完整對話' }}
                </button>
              </div>
            </div>
            <div class="dialogue-transcript">
              <article
                v-for="(line, index) in currentConversation.lines"
                :key="`${index}-${line.speaker}`"
                class="dialogue-entry"
                :class="`speaker-${line.speaker}`"
              >
                <span class="turn-speaker">{{ currentConversation.roles[line.speaker] }}</span>
                <p class="english-line">{{ line.text }}</p>
                <p v-if="showTranslations" class="translation-line">{{ line.translation }}</p>
              </article>
            </div>
          </section>

          <template v-else>
            <div class="conversation-progress">
              <div class="progress-label">
                <span>{{
                  isFinished
                    ? '情境完成'
                    : `第 ${lineIndex + 1} / ${currentConversation.lines.length} 句`
                }}</span>
                <span>{{ Math.round(progress) }}%</span>
              </div>
              <div
                class="progress-track"
                role="progressbar"
                aria-label="對話練習進度"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round(progress)"
              >
                <div class="progress-fill" :style="{ width: `${progress}%` }"></div>
              </div>
            </div>

            <div v-if="!isFinished && currentLine" class="turn-card">
              <div class="turn-heading">
                <span class="turn-indicator" :class="{ 'your-turn': isUserTurn }">
                  {{ isUserTurn ? '輪到你說' : '聽對方說' }}
                </span>
                <span class="turn-speaker">
                  {{ currentConversation.roles[currentLine.speaker] }}
                </span>
              </div>
              <p class="english-line">{{ currentLine.text }}</p>
              <p v-if="showTranslations" class="translation-line">{{ currentLine.translation }}</p>

              <div class="turn-actions">
                <button
                  class="listen-button"
                  type="button"
                  :disabled="isPlaying || isRecording"
                  @click="playSample(currentLine.text)"
                >
                  <span aria-hidden="true">{{ isPlaying ? '♫' : '▶' }}</span>
                  {{ isPlaying ? '播放中…' : '聽英文示範' }}
                </button>
                <button
                  class="translation-button"
                  type="button"
                  @click="showTranslations = !showTranslations"
                >
                  {{ showTranslations ? '隱藏翻譯' : '顯示翻譯' }}
                </button>
              </div>
            </div>

            <div v-if="!isFinished && currentLine" class="practice-actions">
              <template v-if="isUserTurn">
                <button
                  class="speak-button"
                  type="button"
                  :disabled="isRecording || isPlaying"
                  @click="startSpeakingPractice"
                >
                  <span aria-hidden="true">{{ isRecording ? '●' : '🎙' }}</span>
                  {{ isRecording ? '正在聆聽…' : '開始口說練習' }}
                </button>
                <button
                  v-if="isRecording"
                  class="stop-button"
                  type="button"
                  @click="activeRecognition?.stop()"
                >
                  停止辨識
                </button>
              </template>
              <p v-else class="partner-hint">聽完示範後，試著在心裡跟讀，再繼續對話。</p>
              <button class="next-button" type="button" @click="nextLine">
                {{
                  lineIndex === currentConversation.lines.length - 1
                    ? '完成練習'
                    : isUserTurn
                      ? '我說好了，下一句'
                      : '下一句'
                }}
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <p v-if="recognitionMessage" class="status-message status-error" role="status">
              {{ recognitionMessage }}
            </p>
            <div v-if="recognizedTranscript" class="transcript-result" role="status">
              <span>語音辨識結果</span>
              <p>{{ recognizedTranscript }}</p>
              <small>辨識結果僅供自我比對，不代表正式發音評分。</small>
            </div>

            <section v-if="isFinished" class="completion-panel" aria-live="polite">
              <span class="completion-icon" aria-hidden="true">✓</span>
              <h3>完成這段情境對話！</h3>
              <p>很棒，開口練習就是進步的開始。可以換個角色再說一次。</p>
              <button class="next-button" type="button" @click="resetPractice">
                再練一次 <span aria-hidden="true">→</span>
              </button>
            </section>
          </template>

          <p v-if="audioMessage" class="status-message status-error" role="status">
            {{ audioMessage }}
          </p>

          <div class="practice-note">
            <span aria-hidden="true">✦</span>
            先聽語調，再模仿節奏；不必追求一次說得完美。
          </div>
        </section>
      </section>

      <footer class="page-footer">
        <span>支援麥克風的瀏覽器可顯示口說辨識文字；辨識結果會因裝置而異。</span>
        <span>建議使用 Chrome 或 Edge 練習語音辨識。</span>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.speaking-page {
  max-width: 1080px;
}

.speaking-count {
  min-width: 125px;
}

.practice-layout {
  display: grid;
  grid-template-columns: minmax(230px, 0.78fr) minmax(0, 1.65fr);
  align-items: start;
  gap: 18px;
}

.scenario-panel,
.conversation-panel {
  border: 1px solid #e8edf3;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 8px 28px rgba(34, 57, 84, 0.035);
}

.scenario-panel {
  padding: 20px 17px;
}

.panel-heading,
.conversation-heading,
.progress-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.panel-heading h2,
.conversation-heading h2 {
  margin-top: 5px;
  color: #263950;
  font-size: 17px;
  font-weight: 700;
}

.scene-count {
  color: #94a0ae;
  font-size: 10px;
  white-space: nowrap;
}

.category-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 16px 0 13px;
}

.category-chip,
.role-option {
  padding: 7px 10px;
  border: 1px solid #e6ecf2;
  border-radius: 20px;
  color: #738196;
  background: #fff;
  font-size: 10px;
}

.category-chip.is-selected,
.role-option.is-selected {
  border-color: #b7d3ed;
  color: #3478c1;
  background: #f0f7fd;
}

.scenario-list {
  display: grid;
  gap: 8px;
}

.scenario-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 11px 12px;
  border: 1px solid #edf0f4;
  border-radius: 10px;
  background: #fff;
  text-align: left;
  transition:
    border-color 0.16s ease,
    background 0.16s ease;
}

.scenario-option:hover,
.scenario-option.is-selected {
  border-color: #b7d3ed;
  background: #f8fbff;
}

.scenario-option strong {
  color: #34475f;
  font-size: 12px;
  font-weight: 650;
}

.scenario-category {
  color: #4385ca;
  font-size: 9px;
  font-weight: 700;
}

.scenario-description {
  color: #8b97a5;
  font-size: 10px;
  line-height: 1.55;
}

.conversation-panel {
  min-height: 570px;
  padding: 23px 25px 0;
}

.view-mode-tabs {
  display: flex;
  gap: 18px;
  margin-top: 17px;
  border-bottom: 1px solid #edf1f5;
}

.view-mode-tabs button {
  position: relative;
  padding: 9px 2px;
  color: #8390a0;
  background: transparent;
  font-size: 11px;
  font-weight: 600;
}

.view-mode-tabs button.is-active {
  color: #3478c1;
}

.view-mode-tabs button.is-active::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: #4386cd;
  content: '';
}

.full-dialogue-reader {
  margin-top: 19px;
}

.reading-toolbar,
.reading-toolbar > div {
  display: flex;
  align-items: center;
  gap: 8px;
}

.reading-toolbar {
  justify-content: space-between;
  color: #8591a1;
  font-size: 10px;
}

.dialogue-transcript {
  display: grid;
  gap: 9px;
  margin-top: 13px;
}

.dialogue-entry {
  padding: 12px 14px;
  border: 1px solid #edf0f4;
  border-radius: 10px;
  background: #fbfcfe;
}

.dialogue-entry.speaker-first {
  margin-right: 7%;
}

.dialogue-entry.speaker-second {
  margin-left: 7%;
  background: #f7fbff;
}

.dialogue-entry .english-line {
  margin-top: 5px;
  font-size: 14px;
  font-weight: 500;
}

.dialogue-entry .translation-line {
  margin-top: 3px;
}

.conversation-heading {
  align-items: flex-start;
}

.conversation-heading h2 {
  font-size: 20px;
}

.conversation-heading > div > p:last-child {
  margin-top: 5px;
  color: #8793a2;
  font-size: 11px;
}

.restart-button {
  padding: 7px 10px;
  border: 1px solid #e5ecf3;
  border-radius: 7px;
  color: #68809a;
  background: #fff;
  font-size: 10px;
  white-space: nowrap;
}

.role-picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 22px;
  color: #738196;
  font-size: 10px;
}

.role-options {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.role-option {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.conversation-progress {
  margin-top: 21px;
}

.progress-label {
  margin-bottom: 7px;
  color: #8b97a5;
  font-size: 9px;
}

.progress-track {
  height: 4px;
  overflow: hidden;
  border-radius: 4px;
  background: #edf2f7;
}

.progress-fill {
  height: 100%;
  border-radius: inherit;
  background: #4b8dd2;
  transition: width 0.25s ease;
}

.turn-card {
  margin-top: 20px;
  padding: 19px;
  border: 1px solid #e8eef5;
  border-radius: 12px;
  background: #fbfcfe;
}

.turn-heading {
  display: flex;
  align-items: center;
  gap: 8px;
}

.turn-indicator {
  padding: 5px 8px;
  border-radius: 6px;
  color: #5480aa;
  background: #eef4fa;
  font-size: 9px;
  font-weight: 700;
}

.turn-indicator.your-turn {
  color: #28714f;
  background: #e8f6ee;
}

.turn-speaker {
  color: #91a0b0;
  font-size: 10px;
}

.english-line {
  margin-top: 14px;
  color: #263b55;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.65;
}

.translation-line {
  margin-top: 6px;
  color: #8591a1;
  font-size: 11px;
  line-height: 1.65;
}

.turn-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 15px;
}

.listen-button,
.translation-button,
.speak-button,
.stop-button,
.next-button {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 10px;
  font-weight: 600;
}

.listen-button,
.translation-button,
.stop-button {
  border: 1px solid #e2ebf4;
  color: #4e7eae;
  background: #fff;
}

.listen-button:disabled,
.speak-button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.practice-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 13px;
}

.speak-button,
.next-button {
  color: #fff;
  background: #3e80c4;
}

.next-button {
  margin-left: auto;
}

.partner-hint {
  color: #8995a4;
  font-size: 10px;
  line-height: 1.5;
}

.status-message {
  margin-top: 12px;
  padding: 9px 11px;
  border-radius: 8px;
  font-size: 10px;
  line-height: 1.5;
}

.status-error {
  border: 1px solid #efd7d4;
  color: #a44f49;
  background: #fff8f7;
}

.transcript-result {
  margin-top: 12px;
  padding: 11px 12px;
  border-left: 2px solid #9bc0e4;
  background: #f7faff;
}

.transcript-result > span {
  color: #5a7d9e;
  font-size: 9px;
  font-weight: 700;
}

.transcript-result p {
  margin-top: 5px;
  color: #35485f;
  font-size: 12px;
  line-height: 1.6;
}

.transcript-result small {
  display: block;
  margin-top: 5px;
  color: #8a96a5;
  font-size: 9px;
}

.completion-panel {
  min-height: 250px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 22px;
  text-align: center;
}

.completion-icon {
  width: 43px;
  height: 43px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  color: #25835b;
  background: #e5f5ec;
  font-size: 20px;
  font-weight: 700;
}

.completion-panel h3 {
  margin-top: 13px;
  color: #2f7457;
  font-size: 16px;
}

.completion-panel p {
  max-width: 300px;
  margin: 7px 0 16px;
  color: #8793a2;
  font-size: 11px;
  line-height: 1.7;
}

.practice-note {
  display: flex;
  gap: 7px;
  margin: 20px -25px 0;
  padding: 13px 20px;
  border-top: 1px solid #eff2f5;
  color: #8b97a5;
  font-size: 10px;
  line-height: 1.6;
}

.practice-note span {
  color: #e7a846;
}

@media (max-width: 760px) {
  .practice-layout {
    grid-template-columns: 1fr;
  }

  .scenario-panel {
    padding: 16px;
  }

  .scenario-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .conversation-panel {
    min-height: 0;
    padding: 20px 17px 0;
  }

  .reading-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .reading-toolbar > div {
    flex-wrap: wrap;
  }

  .practice-note {
    margin-right: -17px;
    margin-left: -17px;
    padding-right: 17px;
    padding-left: 17px;
  }
}

@media (max-width: 460px) {
  .speaking-count {
    min-width: 0;
  }

  .scenario-list {
    grid-template-columns: 1fr;
  }

  .role-picker {
    align-items: flex-start;
    flex-direction: column;
  }

  .conversation-heading h2 {
    font-size: 17px;
  }

  .english-line {
    font-size: 15px;
  }

  .practice-actions {
    align-items: stretch;
  }

  .next-button {
    margin-left: 0;
  }
}
</style>
