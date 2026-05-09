const EMOTIONS = {
  happy: {
    label: '开心',
    icon: '😊',
    color: '#ffd700',
    keywords: [
      '开心', '高兴', '快乐', '愉快', '幸福', '满足', '感恩',
      '喜欢', '爱', '美好', '精彩', '棒', '好', '赞', '优秀',
      '成功', '完成', '实现', '达成', '庆祝',
      'happy', 'joy', 'love', 'great', 'good', 'wonderful',
      'amazing', 'excellent', 'perfect', 'awesome'
    ]
  },
  sad: {
    label: '难过',
    icon: '😢',
    color: '#6495ed',
    keywords: [
      '难过', '伤心', '悲伤', '失落', '失望', '沮丧', '郁闷',
      '痛苦', '忧愁', '烦恼', '害怕', '恐惧',
      '失败', '遗憾', '后悔', '想念', '孤独',
      'sad', 'unhappy', 'depressed', 'disappointed', 'lonely',
      'afraid', 'scared'
    ]
  },
  angry: {
    label: '生气',
    icon: '😠',
    color: '#ff6347',
    keywords: [
      '生气', '愤怒', '恼火', '烦躁', '不满', '讨厌', '恨',
      '气愤', '暴怒', '发火', '不满', '抱怨', '指责',
      'angry', 'mad', 'furious', 'annoyed', 'hate', 'irritated'
    ]
  },
  anxious: {
    label: '焦虑',
    icon: '😰',
    color: '#ff8c00',
    keywords: [
      '焦虑', '紧张', '担心', '不安', '压力', '累', '疲惫',
      '忙', '辛苦', '着急', '恐慌', '混乱', '困惑',
      'stressed', 'anxious', 'nervous', 'worried', 'tired', 'exhausted',
      'busy', 'overwhelmed', 'confused'
    ]
  },
  peaceful: {
    label: '平静',
    icon: '😌',
    color: '#90ee90',
    keywords: [
      '平静', '宁静', '放松', '休息', '舒适', '安稳', '平和',
      '安宁', '淡定', '从容', '悠闲', '惬意',
      'peaceful', 'calm', 'relaxed', 'serene', 'tranquil', 'restful'
    ]
  }
};

function analyzeEmotion(text) {
  if (!text || text.trim().length === 0) {
    return createEmotionResult('neutral');
  }

  const lowerText = text.toLowerCase();
  const scores = {};
  let totalScore = 0;

  Object.keys(EMOTIONS).forEach(emotionKey => {
    const emotion = EMOTIONS[emotionKey];
    const score = emotion.keywords.filter(keyword => {
      const lowerKeyword = keyword.toLowerCase();
      return lowerText.includes(lowerKeyword);
    }).length;

    scores[emotionKey] = score;
    totalScore += score;
  });

  if (totalScore === 0) {
    return createEmotionResult('neutral');
  }

  let dominantEmotion = 'neutral';
  let maxScore = 0;

  Object.keys(scores).forEach(emotionKey => {
    if (scores[emotionKey] > maxScore) {
      maxScore = scores[emotionKey];
      dominantEmotion = emotionKey;
    }
  });

  const percentages = {};
  Object.keys(scores).forEach(emotionKey => {
    percentages[emotionKey] = totalScore > 0 
      ? Math.round((scores[emotionKey] / totalScore) * 100) 
      : 0;
  });

  return {
    ...createEmotionResult(dominantEmotion),
    scores,
    percentages,
    totalScore
  };
}

function createEmotionResult(emotionKey) {
  const emotion = EMOTIONS[emotionKey] || {
    label: '平静',
    icon: '😐',
    color: '#aaa'
  };

  return {
    emotion: emotionKey,
    label: emotion.label,
    icon: emotion.icon,
    color: emotion.color
  };
}

function getAllEmotions() {
  return Object.entries(EMOTIONS).map(([key, value]) => ({
    key,
    ...value
  }));
}

function getEmotionInfo(emotionKey) {
  const emotion = EMOTIONS[emotionKey];
  if (emotion) {
    return {
      key: emotionKey,
      ...emotion
    };
  }
  return {
    key: 'neutral',
    label: '平静',
    icon: '😐',
    color: '#aaa',
    keywords: []
  };
}

module.exports = {
  analyzeEmotion,
  getAllEmotions,
  getEmotionInfo,
  EMOTIONS
};
