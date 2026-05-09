const DEFAULT_MIN_CONFIDENCE = 0.5;

function selectBestAlternative(result) {
  if (!result || result.length === 0) {
    return { transcript: '', confidence: 0 };
  }
  
  let best = result[0];
  for (let i = 1; i < result.length; i++) {
    if (result[i].confidence > best.confidence) {
      best = result[i];
    }
  }
  
  return best;
}

function isValidText(text, confidence, minConfidence = DEFAULT_MIN_CONFIDENCE) {
  if (!text || !text.trim()) return false;
  
  if (confidence < minConfidence) {
    return false;
  }
  
  return true;
}

function cleanText(text) {
  if (!text) return '';
  
  let cleaned = text.trim();
  
  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '');
  
  cleaned = cleaned.replace(/[�□�]/g, '');
  
  cleaned = cleaned.replace(/\s+/g, ' ');
  
  cleaned = cleaned.replace(/([，。！？、；：])\1+/g, '$1');
  
  if (isChineseText(cleaned)) {
    cleaned = cleaned.replace(/^[，。！？、；：]/, '');
  }
  
  return cleaned;
}

function isChineseText(text) {
  const chineseRegex = /[\u4e00-\u9fa5]/;
  return chineseRegex.test(text);
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function checkDurationLimit(elapsedSeconds, maxDuration) {
  return elapsedSeconds >= maxDuration;
}

function calculateProgress(elapsedSeconds, maxDuration) {
  return Math.min((elapsedSeconds / maxDuration) * 100, 100);
}

module.exports = {
  selectBestAlternative,
  isValidText,
  cleanText,
  isChineseText,
  formatTime,
  checkDurationLimit,
  calculateProgress,
  DEFAULT_MIN_CONFIDENCE
};
