<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { listeningDialogues, type ListeningDialogue } from '../data/listening-dialogues'

const QUESTION_COUNT = listeningDialogues.length
const questions = ref(createRound())
const questionIndex = ref(0)
const selectedAnswer = ref<string | null>(null)
const correctCount = ref(0)
const isFinished = ref(false)
const isPlaying = ref(false)
const audioError = ref('')
const currentQuestion = computed(() => questions.value[questionIndex.value])
const progress = computed(() =>
  isFinished.value ? 100 : (questionIndex.value / questions.value.length) * 100,
)
const answerIsCorrect = computed(() => selectedAnswer.value === currentQuestion.value?.answer)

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

function createRound(): ListeningDialogue[] {
  return shuffle(listeningDialogues)
}

function speakLine(text: string, rate: number): Promise<void> {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = rate
    utterance.onend = () => resolve()
    utterance.onerror = () => {
      audioError.value = '語音播放失敗，請確認瀏覽器音訊設定後再試一次。'
      resolve()
    }
    window.speechSynthesis.speak(utterance)
  })
}

async function playConversation(rate: number, allowAfterAnswer = false) {
  if (!currentQuestion.value || isPlaying.value || (selectedAnswer.value && !allowAfterAnswer))
    return
  if (!('speechSynthesis' in window)) {
    audioError.value = '目前的瀏覽器不支援語音播放，請改用 Chrome 或 Edge。'
    return
  }

  audioError.value = ''
  isPlaying.value = true
  window.speechSynthesis.cancel()
  try {
    for (const line of currentQuestion.value.conversation) {
      await speakLine(line.text, rate)
      if (audioError.value) break
      await new Promise((resolve) => window.setTimeout(resolve, 350))
    }
  } finally {
    isPlaying.value = false
  }
}

function answer(option: string) {
  if (selectedAnswer.value || isFinished.value || !currentQuestion.value) return
  selectedAnswer.value = option
  if (option === currentQuestion.value.answer) correctCount.value += 1
}

function nextQuestion() {
  if (questionIndex.value === questions.value.length - 1) {
    isFinished.value = true
    return
  }
  questionIndex.value += 1
  selectedAnswer.value = null
  audioError.value = ''
}

function startNewRound() {
  questions.value = createRound()
  questionIndex.value = 0
  selectedAnswer.value = null
  correctCount.value = 0
  isFinished.value = false
  audioError.value = ''
}

onUnmounted(() => {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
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

    <main class="page-content listening-page">
      <div class="page-heading">
        <div>
          <p class="eyebrow">TOEIC LISTENING PRACTICE</p>
          <h1>聽懂對話中的關鍵<span class="heading-dot">.</span></h1>
          <p class="heading-subtitle">
            先聽短句對話，再抓出 who、what、when、where、why、how 的答案。
          </p>
        </div>
        <div class="word-count-card listening-count">
          <span class="count-icon" aria-hidden="true">♫</span>
          <span><strong>6W</strong><small>疑問詞練習</small></span>
        </div>
      </div>

      <section class="listening-card" aria-label="短句對話聽力練習">
        <div class="listening-card-top">
          <div class="listening-label">
            <span class="audio-mark" aria-hidden="true">♫</span>
            <span>
              <strong>短句對話</strong>
              <small>聽對話，找線索</small>
            </span>
          </div>
          <span class="question-counter">
            {{
              isFinished
                ? '本回合完成'
                : `QUESTION ${String(questionIndex + 1).padStart(2, '0')} / ${questions.length}`
            }}
          </span>
        </div>

        <div class="progress-track" aria-label="答題進度">
          <div class="progress-fill" :style="{ width: `${progress}%` }"></div>
        </div>

        <template v-if="!isFinished && currentQuestion">
          <section class="dialogue-area" aria-label="對話播放區">
            <p class="prompt-kicker">LISTEN TO THE CONVERSATION</p>
            <div class="dialogue-icon" aria-hidden="true">♫</div>
            <h2>先聽懂大意，再留意關鍵細節</h2>
            <p class="dialogue-hint">對話內容會先隱藏，試著從聽到的線索作答。</p>
            <div class="play-controls">
              <button
                class="play-button"
                type="button"
                :disabled="isPlaying || !!selectedAnswer"
                @click="playConversation(0.9)"
              >
                <span aria-hidden="true">{{ isPlaying ? '♫' : '▶' }}</span>
                {{ isPlaying ? '播放中…' : '播放對話' }}
              </button>
              <button
                class="slow-button"
                type="button"
                :disabled="isPlaying || !!selectedAnswer"
                @click="playConversation(0.68)"
              >
                慢速重播
              </button>
            </div>
          </section>

          <p v-if="audioError" class="audio-error" role="status">{{ audioError }}</p>

          <section class="listening-question" aria-label="聽力理解問題">
            <div class="question-type">
              <span>{{ currentQuestion.type }}</span>
              <small>QUESTION WORD</small>
            </div>
            <div>
              <p class="prompt-kicker">LISTEN FOR THE ANSWER</p>
              <h2>{{ currentQuestion.question }}</h2>
              <p class="question-translation">{{ currentQuestion.questionTranslation }}</p>
            </div>
          </section>

          <div class="listening-options">
            <button
              v-for="(option, index) in currentQuestion.options"
              :key="option"
              class="listening-option"
              :class="{
                'is-correct': selectedAnswer && option === currentQuestion.answer,
                'is-incorrect': selectedAnswer === option && option !== currentQuestion.answer,
              }"
              type="button"
              :disabled="!!selectedAnswer"
              @click="answer(option)"
            >
              <span class="option-letter">{{ String.fromCharCode(65 + index) }}</span>
              <span>{{ option }}</span>
              <span v-if="selectedAnswer && option === currentQuestion.answer" class="option-result"
                >✓</span
              >
              <span v-else-if="selectedAnswer === option" class="option-result">×</span>
            </button>
          </div>

          <section
            v-if="selectedAnswer"
            class="answer-review"
            :class="{ 'review-incorrect': !answerIsCorrect }"
            role="status"
          >
            <div class="review-heading">
              <span class="review-check" aria-hidden="true">{{ answerIsCorrect ? '✓' : '!' }}</span>
              <div>
                <strong>{{
                  answerIsCorrect ? '答對了，抓到關鍵線索！' : '再聽一次，留意關鍵字'
                }}</strong>
                <p>正確答案：{{ currentQuestion.answer }}</p>
              </div>
            </div>
            <div class="transcript">
              <p class="prompt-kicker">對話逐句聽讀</p>
              <p
                v-for="line in currentQuestion.conversation"
                :key="line.speaker + line.text"
                class="transcript-line"
              >
                <strong>{{ line.speaker }}:</strong> {{ line.text }}
                <span>{{ line.translation }}</span>
              </p>
            </div>
          </section>

          <div v-if="selectedAnswer" class="review-actions">
            <button class="replay-review" type="button" @click="playConversation(0.78, true)">
              <span aria-hidden="true">▶</span> 再聽一次
            </button>
            <button class="next-question" type="button" @click="nextQuestion">
              {{ questionIndex === questions.length - 1 ? '查看本回合成績' : '下一題' }}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </template>

        <section v-else class="listening-result">
          <span class="result-sparkle" aria-hidden="true">✦</span>
          <p class="prompt-kicker">ROUND COMPLETE</p>
          <h2>這回合聽力練習完成！</h2>
          <p class="result-score">
            答對 <strong>{{ correctCount }}</strong> / {{ questions.length }} 題
          </p>
          <p class="result-caption">聽不清楚時，試著抓疑問詞後面的關鍵資訊。</p>
          <button class="next-question" type="button" @click="startNewRound">
            再練習一回合 <span aria-hidden="true">→</span>
          </button>
        </section>

        <footer class="listening-footer">
          <span>提示：Who 找人物，When 找時間，Why 聽原因，How 聽方式。</span>
          <span>共 {{ QUESTION_COUNT }} 題</span>
        </footer>
      </section>

      <footer class="page-footer">
        <span>先聽、再答、最後對照逐字稿，循序練習英文聽力。</span>
        <span>語音由瀏覽器合成，音質依裝置而異。</span>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.listening-page {
  max-width: 840px;
}

.listening-count {
  min-width: 125px;
}

.listening-card {
  overflow: hidden;
  border: 1px solid #e8edf3;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 8px 28px rgba(34, 57, 84, 0.035);
}

.listening-card-top {
  min-height: 65px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 28px;
}

.listening-label {
  display: flex;
  align-items: center;
  gap: 10px;
}

.listening-label strong,
.listening-label small {
  display: block;
}

.listening-label strong {
  color: #30445e;
  font-size: 12px;
}

.listening-label small {
  margin-top: 3px;
  color: #93a0af;
  font-size: 10px;
}

.audio-mark {
  width: 33px;
  height: 33px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: #4385ca;
  background: #edf5fd;
  font-size: 17px;
}

.question-counter {
  color: #97a2b1;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  white-space: nowrap;
}

.progress-track {
  height: 3px;
  background: #edf2f7;
}

.progress-fill {
  height: 100%;
  background: #4b8dd2;
  transition: width 0.25s ease;
}

.dialogue-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 31px 24px 26px;
  text-align: center;
}

.prompt-kicker {
  color: #91a0b2;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.dialogue-icon {
  width: 49px;
  height: 49px;
  display: grid;
  place-items: center;
  margin-top: 18px;
  border-radius: 16px;
  color: #4385ca;
  background: #edf5fd;
  font-size: 24px;
}

.dialogue-area h2 {
  margin: 15px 0 5px;
  color: #263b55;
  font-size: 18px;
  font-weight: 700;
}

.dialogue-hint,
.question-translation {
  color: #8995a4;
  font-size: 11px;
}

.play-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  margin-top: 19px;
}

.play-button,
.slow-button,
.replay-review,
.next-question {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 15px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 600;
}

.play-button,
.next-question {
  color: #fff;
  background: #3e80c4;
}

.play-button:disabled,
.slow-button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.slow-button,
.replay-review {
  border: 1px solid #e2ebf4;
  color: #4e7eae;
  background: #f8fbfe;
}

.audio-error {
  margin: 0 28px 14px;
  padding: 9px 12px;
  border: 1px solid #efd7d4;
  border-radius: 8px;
  color: #a44f49;
  background: #fff8f7;
  font-size: 11px;
}

.listening-question {
  display: flex;
  align-items: center;
  gap: 17px;
  margin: 0 28px;
  padding: 20px;
  border: 1px solid #edf1f5;
  border-radius: 11px;
  background: #fbfcfe;
}

.question-type {
  width: 64px;
  height: 64px;
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  color: #3478c1;
  background: #eaf3fc;
}

.question-type span {
  font-size: 21px;
  font-weight: 700;
}

.question-type small {
  margin-top: 1px;
  color: #7294b5;
  font-size: 7px;
  letter-spacing: 0.08em;
}

.listening-question h2 {
  margin: 6px 0 5px;
  color: #263b55;
  font-size: 16px;
  font-weight: 650;
}

.listening-options {
  display: grid;
  gap: 9px;
  padding: 16px 28px 24px;
}

.listening-option {
  min-height: 49px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid #e8edf2;
  border-radius: 9px;
  color: #43536a;
  background: #fff;
  font-size: 12px;
  text-align: left;
  transition:
    border-color 0.16s ease,
    background 0.16s ease;
}

.listening-option:not(:disabled):hover {
  border-color: #9dc3e9;
  background: #fbfdff;
}

.option-letter {
  width: 26px;
  height: 26px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 8px;
  color: #78889a;
  background: #f1f4f7;
  font-size: 11px;
  font-weight: 700;
}

.option-result {
  margin-left: auto;
  color: #25835b;
  font-weight: 700;
}

.listening-option.is-correct {
  border-color: #a4d5c1;
  color: #286d50;
  background: #f3fbf7;
}

.listening-option.is-correct .option-letter {
  color: #25835b;
  background: #dcf3e8;
}

.listening-option.is-incorrect {
  border-color: #eac0bd;
  color: #a14f4b;
  background: #fff8f7;
}

.listening-option.is-incorrect .option-result {
  color: #b7524e;
}

.answer-review {
  margin: 0 28px 18px;
  padding: 14px;
  border: 1px solid #d8eee4;
  border-radius: 10px;
  background: #f7fcf9;
}

.review-incorrect {
  border-color: #f1e2d2;
  background: #fffbf6;
}

.review-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #2f7457;
  font-size: 12px;
}

.review-incorrect .review-heading {
  color: #9d662f;
}

.review-check {
  width: 23px;
  height: 23px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 50%;
  background: #dcf3e8;
  font-weight: 700;
}

.review-incorrect .review-check {
  background: #f7ead7;
}

.review-heading p {
  margin-top: 3px;
  color: #586b60;
  font-size: 11px;
}

.transcript {
  margin-top: 13px;
  padding: 11px 12px;
  border-left: 2px solid #9bc0e4;
  background: rgba(255, 255, 255, 0.8);
}

.transcript-line {
  margin-top: 8px;
  color: #35485f;
  font-size: 11px;
  line-height: 1.65;
}

.transcript-line strong {
  color: #397cbd;
}

.transcript-line span {
  display: block;
  color: #8994a2;
}

.review-actions {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin: 0 28px 22px;
}

.listening-result {
  min-height: 480px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px;
  text-align: center;
}

.result-sparkle {
  width: 50px;
  height: 50px;
  display: grid;
  place-items: center;
  margin-bottom: 12px;
  border-radius: 16px;
  color: #4384c8;
  background: #edf5fd;
  font-size: 25px;
}

.listening-result h2 {
  margin-top: 12px;
  color: #263b55;
  font-size: 22px;
}

.result-score {
  margin-top: 8px;
  color: #8290a1;
  font-size: 13px;
}

.result-score strong {
  color: #347bc2;
  font-size: 24px;
}

.result-caption {
  margin: 8px 0 20px;
  color: #8a96a5;
  font-size: 11px;
}

.listening-footer {
  min-height: 45px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 28px;
  border-top: 1px solid #eff2f5;
  color: #96a1af;
  font-size: 9px;
}

@media (max-width: 600px) {
  .listening-count {
    min-width: 0;
  }

  .listening-card-top {
    padding: 0 17px;
  }

  .dialogue-area {
    padding: 27px 16px 22px;
  }

  .dialogue-area h2 {
    font-size: 16px;
  }

  .listening-question {
    gap: 12px;
    margin: 0 15px;
    padding: 14px;
  }

  .question-type {
    width: 54px;
    height: 54px;
  }

  .listening-question h2 {
    font-size: 14px;
    line-height: 1.5;
  }

  .listening-options {
    padding: 14px 15px 20px;
  }

  .answer-review {
    margin-right: 15px;
    margin-left: 15px;
  }

  .review-actions {
    margin-right: 15px;
    margin-left: 15px;
  }

  .listening-footer {
    align-items: flex-start;
    padding: 12px 15px;
    line-height: 1.6;
  }
}
</style>
