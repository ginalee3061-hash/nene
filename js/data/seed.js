export const STARTER_CARDS = {
  ja: {
    label: '日本語', speechLang: 'ja-JP', scene: '咖啡店点单 · 温和确认',
    target: 'これ、温めてもらえますか？', reading: 'Kore, atatamete moraemasu ka?',
    meaning: '这个可以帮我加热一下吗？'
  },
  ko: {
    label: '한국어', speechLang: 'ko-KR', scene: '日常沟通 · 轻声致歉',
    target: '잠시만요, 다시 한번 말씀해 주시겠어요?', reading: 'Jamsimanyo, dasi hanbeon malsseumhae jusigesseoyo?',
    meaning: '不好意思，可以请您再说一次吗？'
  },
  en: {
    label: 'English', speechLang: 'en-US', scene: '会议交流 · 接住话题',
    target: 'Just to make sure I follow—you mean we ship next Friday?', reading: '/dʒʌst tə meɪk ʃʊr aɪ ˈfɑːloʊ/',
    meaning: '我确认一下你的意思——我们下周五上线对吗？'
  }
};

export const DEFAULT_SCENARIOS = [
  {
    id: 'sc_restaurant', title: 'Ordering at a Restaurant',
    dialogues: [
      {
        id: 'dlg_1', partnerName: 'Annie',
        partnerText: 'Hi! Are you ready to order, or do you need a few more minutes?',
        userReply: 'Could I have the grilled salmon, and would it be possible to put the dressing on the side?',
        history: [
          { date: '2026-12-08', answer: 'I want salmon, dressing separate please.', score: 74, os: 'Annie：能听懂你要三文鱼和酱汁分开，但语气稍微有点生硬。' },
          { date: '2026-12-10', answer: 'Could I get the grilled salmon with the dressing on the side?', score: 94, os: 'Annie：非常自然地道！听起来很舒服。' }
        ]
      },
      {
        id: 'dlg_2', partnerName: 'Annie',
        partnerText: 'Would you like sparkling or still water for the table?',
        userReply: 'Just regular tap water with no ice, thank you so much.',
        history: []
      }
    ]
  },
  {
    id: 'sc_cafe', title: 'Coffee Shop Catch-up',
    dialogues: [
      {
        id: 'dlg_3', partnerName: 'Annie',
        partnerText: 'Long time no see! How have things been going with your new project?',
        userReply: 'It’s been a bit hectic lately, but things are finally starting to fall into place.',
        history: []
      }
    ]
  }
];

export const DEFAULT_VOCAB_ITEMS = [
  {
    id: 'vb_1', category: 'Phrases', term: 'put the dressing on the side',
    reading: '/pʊt ðə ˈdresɪŋ ɒn ðə saɪd/', speechLang: 'en-US',
    meaning: '把沙拉酱单独放在旁边（不直接拌进去）',
    relatedDialogue: 'Ordering at a Restaurant · "Could I have the grilled salmon, and would it be possible to put the dressing on the side?"',
    example: 'I usually ask for the sauce on the side when ordering salads.',
    note: '餐厅点单高频表达，语气礼貌自然。',
    collectibleType: 'camera',
    reviewCount: 2
  },
  {
    id: 'vb_2', category: 'Words', term: 'hectic',
    reading: '/ˈhektɪk/', speechLang: 'en-US', meaning: '忙乱的、节奏紧凑的',
    relatedDialogue: 'Coffee Shop Catch-up · "It’s been a bit hectic lately..."',
    example: 'This week has been super hectic with the new launch.',
    note: '比单纯说 very busy 更地道。',
    collectibleType: 'greencard',
    reviewCount: 0
  },
  {
    id: 'vb_3', category: 'Sentences', term: 'これ、温めてもらえますか？',
    reading: 'Kore, atatamete moraemasu ka?', speechLang: 'ja-JP',
    meaning: '这个可以帮我加热一下吗？',
    relatedDialogue: '便利店 / 咖啡店日常沟通 · 礼貌请求店员帮忙',
    example: 'パンを少し温めてもらえますか？',
    note: '「て形 + もらえますか」可套用所有轻柔请求。',
    collectibleType: 'camera',
    reviewCount: 1
  },
  {
    id: 'vb_4', category: 'Korean', term: '잠시만요',
    reading: 'Jamsimanyo', speechLang: 'ko-KR',
    meaning: '不好意思，请稍等一下',
    relatedDialogue: '日常沟通 · 轻声致歉与礼貌叫住对方',
    example: '잠시만요, 다시 한번 말씀해 주시겠어요?',
    note: '韩语日常最高频的礼貌开场白。',
    collectibleType: 'greencard',
    reviewCount: 0
  }
];
