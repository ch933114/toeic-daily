export type ConversationCategory = '餐廳' | '職場' | '旅遊' | '購物'
export type ConversationRole = 'first' | 'second'

export interface ConversationLine {
  speaker: ConversationRole
  text: string
  translation: string
}

export interface PracticeConversation {
  id: string
  category: ConversationCategory
  title: string
  description: string
  roles: Record<ConversationRole, string>
  lines: ConversationLine[]
}

export const conversationCategories: ConversationCategory[] = ['餐廳', '職場', '旅遊', '購物']

export const practiceConversations: PracticeConversation[] = [
  {
    id: 'restaurant-ordering',
    category: '餐廳',
    title: '在咖啡廳點餐',
    description: '練習點飲料、詢問餐點與結帳。',
    roles: { first: '顧客', second: '店員' },
    lines: [
      {
        speaker: 'first',
        text: 'Hi, could I see the menu, please?',
        translation: '你好，可以給我看一下菜單嗎？',
      },
      {
        speaker: 'second',
        text: 'Of course. Would you like something to drink while you decide?',
        translation: '當然。您決定餐點時，要先來點飲料嗎？',
      },
      {
        speaker: 'first',
        text: "I'll have a latte, please. Is the chicken sandwich popular?",
        translation: '我要一杯拿鐵。雞肉三明治受歡迎嗎？',
      },
      {
        speaker: 'second',
        text: 'Yes, it is. Would you like it toasted?',
        translation: '是的，很受歡迎。您要烤過的嗎？',
      },
      {
        speaker: 'first',
        text: 'Yes, please. That will be all for now.',
        translation: '好的，麻煩你。目前這樣就好了。',
      },
      {
        speaker: 'second',
        text: 'Certainly. Your total is twelve dollars.',
        translation: '沒問題，總共是十二美元。',
      },
    ],
  },
  {
    id: 'restaurant-reservation',
    category: '餐廳',
    title: '預約晚餐座位',
    description: '練習訂位、確認時間與座位需求。',
    roles: { first: '顧客', second: '餐廳人員' },
    lines: [
      {
        speaker: 'first',
        text: "I'd like to make a reservation for tonight.",
        translation: '我想預約今晚的座位。',
      },
      {
        speaker: 'second',
        text: 'Certainly. What time and how many people?',
        translation: '好的，請問幾點、幾位呢？',
      },
      {
        speaker: 'first',
        text: 'A table for four at seven o’clock, please.',
        translation: '晚上七點，四位，謝謝。',
      },
      {
        speaker: 'second',
        text: 'We have a table available. Would you prefer a window seat?',
        translation: '我們還有座位。您想要靠窗的座位嗎？',
      },
      {
        speaker: 'first',
        text: 'A window seat would be great. The reservation is under Lin.',
        translation: '靠窗座位很好。訂位姓名是 Lin。',
      },
      {
        speaker: 'second',
        text: 'Your table is booked. We look forward to seeing you.',
        translation: '已為您訂位，期待您的光臨。',
      },
    ],
  },
  {
    id: 'workplace-deadline',
    category: '職場',
    title: '確認專案進度',
    description: '練習詢問進度、回報狀況與協調期限。',
    roles: { first: '同事 A', second: '同事 B' },
    lines: [
      {
        speaker: 'first',
        text: 'Do you have a minute to talk about the project deadline?',
        translation: '你有空聊一下專案期限嗎？',
      },
      {
        speaker: 'second',
        text: 'Sure. I have finished the first draft of the report.',
        translation: '當然。我已經完成報告初稿。',
      },
      {
        speaker: 'first',
        text: 'That’s great. Could you send it to me by Thursday?',
        translation: '太好了。你可以在星期四前寄給我嗎？',
      },
      {
        speaker: 'second',
        text: 'I can do that. I’m still waiting for the sales figures, though.',
        translation: '沒問題，不過我還在等銷售數據。',
      },
      {
        speaker: 'first',
        text: 'I’ll ask the sales team to send them over today.',
        translation: '我今天會請業務團隊把數據寄過來。',
      },
      {
        speaker: 'second',
        text: 'Thanks. I’ll add the figures and share the final version on Thursday.',
        translation: '謝謝。我會補上數據，星期四分享最終版本。',
      },
    ],
  },
  {
    id: 'workplace-introduction',
    category: '職場',
    title: '認識新同事',
    description: '練習自我介紹、詢問職務與友善寒暄。',
    roles: { first: '新同事', second: '同事' },
    lines: [
      {
        speaker: 'first',
        text: 'Hi, I’m Alex. I just joined the marketing team.',
        translation: '嗨，我是 Alex，剛加入行銷團隊。',
      },
      {
        speaker: 'second',
        text: 'Welcome aboard, Alex. I’m Jamie from the design team.',
        translation: '歡迎加入，Alex。我是設計團隊的 Jamie。',
      },
      {
        speaker: 'first',
        text: 'Nice to meet you. What kind of projects do you work on?',
        translation: '很高興認識你。你負責哪一類的專案？',
      },
      {
        speaker: 'second',
        text: 'I work on our website and product brochures.',
        translation: '我負責公司網站和產品型錄。',
      },
      {
        speaker: 'first',
        text: 'That sounds interesting. I’ll be working on our next advertising campaign.',
        translation: '聽起來很有趣。我會負責下一波廣告活動。',
      },
      {
        speaker: 'second',
        text: 'Great. Let me know if you need any help getting started.',
        translation: '太好了。剛開始如果需要幫忙，隨時告訴我。',
      },
    ],
  },
  {
    id: 'travel-hotel',
    category: '旅遊',
    title: '飯店辦理入住',
    description: '練習確認訂房、入住時間與早餐資訊。',
    roles: { first: '旅客', second: '櫃檯人員' },
    lines: [
      {
        speaker: 'first',
        text: 'Hello, I have a reservation under the name Chen.',
        translation: '你好，我有一筆訂房，姓名是 Chen。',
      },
      {
        speaker: 'second',
        text: 'Welcome. Could I see your ID and booking confirmation?',
        translation: '歡迎光臨。可以看一下您的證件和訂房確認資料嗎？',
      },
      {
        speaker: 'first',
        text: 'Here you are. Is breakfast included in the room rate?',
        translation: '給你。房價有包含早餐嗎？',
      },
      {
        speaker: 'second',
        text: 'Yes. Breakfast is served from six thirty to ten.',
        translation: '有的。早餐供應時間是六點半到十點。',
      },
      {
        speaker: 'first',
        text: 'Great. Could I also have a late check-out tomorrow?',
        translation: '太好了。另外，我明天可以延後退房嗎？',
      },
      {
        speaker: 'second',
        text: 'Certainly. I’ve arranged a one-hour late check-out for you.',
        translation: '沒問題。我已為您安排延後一小時退房。',
      },
    ],
  },
  {
    id: 'shopping-return',
    category: '購物',
    title: '退換商品',
    description: '練習說明問題、詢問退貨與更換尺寸。',
    roles: { first: '顧客', second: '店員' },
    lines: [
      {
        speaker: 'first',
        text: 'Hi, I bought this jacket yesterday, but it’s too small.',
        translation: '你好，我昨天買了這件外套，但尺寸太小了。',
      },
      {
        speaker: 'second',
        text: 'I’m sorry about that. Would you like to exchange it for a larger size?',
        translation: '很抱歉。您想換大一號的尺寸嗎？',
      },
      {
        speaker: 'first',
        text: 'Yes, please. Do you have it in a medium?',
        translation: '是的，麻煩你。有中號嗎？',
      },
      {
        speaker: 'second',
        text: 'Let me check the stockroom for you.',
        translation: '我幫您到庫房確認一下。',
      },
      {
        speaker: 'second',
        text: 'We have one left. Would you like to try it on?',
        translation: '還有一件。您要試穿看看嗎？',
      },
      {
        speaker: 'first',
        text: 'That would be great. Here’s the receipt.',
        translation: '太好了。這是收據。',
      },
    ],
  },
]
