const SUMMARY_TIMEOUT = 5000;
const MAX_SUMMARY_LENGTH = 500;
const MIN_TEXT_LENGTH_FOR_SUMMARY = 50;

function generateSummaryWithTimeout(text, timeout = SUMMARY_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('摘要生成超时'));
    }, timeout);

    try {
      const summary = generateSummarySync(text);
      clearTimeout(timer);
      resolve(summary);
    } catch (error) {
      clearTimeout(timer);
      reject(error);
    }
  });
}

function generateSummarySync(text) {
  if (!text || text.trim().length === 0) {
    return '暂无内容';
  }

  const cleanedText = text.replace(/\[\d{2}:\d{2}\]\s*/g, '');
  
  if (cleanedText.length < MIN_TEXT_LENGTH_FOR_SUMMARY) {
    return cleanedText.substring(0, MAX_SUMMARY_LENGTH);
  }

  const sentences = splitIntoSentences(cleanedText);
  
  if (sentences.length === 0) {
    return cleanedText.substring(0, MAX_SUMMARY_LENGTH);
  }

  if (sentences.length <= 3) {
    return sentences.join('。') + '。';
  }

  const scoredSentences = sentences.map((sentence, index) => {
    let score = 0;
    
    if (index === 0 || index === sentences.length - 1) {
      score += 2;
    }
    
    if (containsKeywords(sentence)) {
      score += 3;
    }
    
    if (sentence.length > 10 && sentence.length < 100) {
      score += 1;
    }
    
    return { sentence, score, index };
  });

  scoredSentences.sort((a, b) => b.score - a.score);
  
  const topSentences = scoredSentences
    .slice(0, 3)
    .sort((a, b) => a.index - b.index)
    .map(item => item.sentence);

  let summary = topSentences.join('。') + '。';
  
  if (summary.length > MAX_SUMMARY_LENGTH) {
    summary = summary.substring(0, MAX_SUMMARY_LENGTH - 3) + '...';
  }

  return summary;
}

function splitIntoSentences(text) {
  const sentenceEnders = /[。！？.!?]+/;
  const parts = text.split(sentenceEnders);
  
  return parts
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

function containsKeywords(sentence) {
  const keywords = [
    '我觉得', '我认为', '今天', '昨天', '明天',
    '开心', '难过', '重要', '问题', '发现',
    '学习', '工作', '生活', '朋友', '家人',
    'think', 'feel', 'important', 'today', 'tomorrow'
  ];
  
  const lowerSentence = sentence.toLowerCase();
  return keywords.some(keyword => {
    const lowerKeyword = keyword.toLowerCase();
    return lowerSentence.includes(lowerKeyword);
  });
}

module.exports = {
  generateSummaryWithTimeout,
  generateSummarySync,
  splitIntoSentences,
  containsKeywords,
  SUMMARY_TIMEOUT,
  MAX_SUMMARY_LENGTH,
  MIN_TEXT_LENGTH_FOR_SUMMARY
};
