const {
  selectBestAlternative,
  isValidText,
  cleanText,
  isChineseText,
  formatTime,
  checkDurationLimit,
  calculateProgress,
  DEFAULT_MIN_CONFIDENCE
} = require('../src/textProcessor');

describe('文本处理功能测试', () => {

  describe('选择最佳候选测试', () => {
    test('空结果返回空文本和0置信度', () => {
      expect(selectBestAlternative(null)).toEqual({ transcript: '', confidence: 0 });
      expect(selectBestAlternative(undefined)).toEqual({ transcript: '', confidence: 0 });
      expect(selectBestAlternative([])).toEqual({ transcript: '', confidence: 0 });
    });

    test('单个结果直接返回', () => {
      const result = [{ transcript: '你好', confidence: 0.9 }];
      expect(selectBestAlternative(result)).toEqual({ transcript: '你好', confidence: 0.9 });
    });

    test('选择置信度最高的结果', () => {
      const result = [
        { transcript: '你好吗', confidence: 0.5 },
        { transcript: '你好', confidence: 0.9 },
        { transcript: '您好', confidence: 0.7 }
      ];
      expect(selectBestAlternative(result)).toEqual({ transcript: '你好', confidence: 0.9 });
    });
  });

  describe('文本有效性测试', () => {
    test('空文本无效', () => {
      expect(isValidText('', 0.9)).toBe(false);
      expect(isValidText('   ', 0.9)).toBe(false);
      expect(isValidText(null, 0.9)).toBe(false);
      expect(isValidText(undefined, 0.9)).toBe(false);
    });

    test('低置信度文本无效', () => {
      expect(isValidText('你好', 0.4)).toBe(false);
      expect(isValidText('你好', DEFAULT_MIN_CONFIDENCE - 0.01)).toBe(false);
    });

    test('高置信度有效文本有效', () => {
      expect(isValidText('你好', 0.5)).toBe(true);
      expect(isValidText('你好', 0.9)).toBe(true);
      expect(isValidText('你好', DEFAULT_MIN_CONFIDENCE)).toBe(true);
    });

    test('可自定义置信度阈值', () => {
      expect(isValidText('你好', 0.6, 0.7)).toBe(false);
      expect(isValidText('你好', 0.8, 0.7)).toBe(true);
    });
  });

  describe('文本清洗测试', () => {
    test('空文本处理', () => {
      expect(cleanText('')).toBe('');
      expect(cleanText(null)).toBe('');
      expect(cleanText(undefined)).toBe('');
    });

    test('去除首尾空白', () => {
      expect(cleanText('  你好世界  ')).toBe('你好世界');
    });

    test('移除控制字符', () => {
      const textWithControl = '你\u0000好\u0001世\u0002界';
      expect(cleanText(textWithControl)).toBe('你好世界');
    });

    test('移除乱码占位符', () => {
      const textWithGarbled = '你�好□世界�';
      expect(cleanText(textWithGarbled)).toBe('你好世界');
    });

    test('规范空白字符', () => {
      const textWithSpaces = '你好   世界   ！';
      expect(cleanText(textWithSpaces)).toBe('你好 世界 ！');
    });

    test('去重重复标点', () => {
      expect(cleanText('你好！！！')).toBe('你好！');
      expect(cleanText('你好。。。')).toBe('你好。');
      expect(cleanText('你好？？？')).toBe('你好？');
      expect(cleanText('你好，，，')).toBe('你好，');
    });

    test('中文开头标点清理', () => {
      expect(cleanText('，你好')).toBe('你好');
      expect(cleanText('。你好')).toBe('你好');
      expect(cleanText('！你好')).toBe('你好');
    });

    test('英文文本不清理开头标点', () => {
      expect(cleanText(', hello')).toBe(', hello');
    });

    test('综合清洗测试 - 方言识别乱码场景', () => {
      const garbledText = '  我��觉得�今天��天气�很好！！  ';
      const cleaned = cleanText(garbledText);
      expect(cleaned).toBe('我觉得今天天气很好！');
    });

    test('综合清洗测试 - 真实语音识别场景', () => {
      const recognitionText = '[00:00]  你好��，我想��记录一下今天的事。。。  ';
      const cleaned = cleanText(recognitionText);
      expect(cleaned).not.toContain('�');
      expect(cleaned).not.toContain('。。。');
      expect(cleaned).toContain('你好');
      expect(cleaned).toContain('我想记录一下今天的事');
    });
  });

  describe('中文字符检测测试', () => {
    test('纯中文文本', () => {
      expect(isChineseText('你好世界')).toBe(true);
      expect(isChineseText('今天天气很好')).toBe(true);
    });

    test('包含中文的混合文本', () => {
      expect(isChineseText('你好 hello')).toBe(true);
      expect(isChineseText('Hello 世界')).toBe(true);
    });

    test('纯英文文本', () => {
      expect(isChineseText('hello world')).toBe(false);
      expect(isChineseText('12345')).toBe(false);
      expect(isChineseText('!@#$%')).toBe(false);
    });

    test('空文本', () => {
      expect(isChineseText('')).toBe(false);
    });
  });
});

describe('录音时长限制测试', () => {

  describe('时间格式化测试', () => {
    test('0秒', () => {
      expect(formatTime(0)).toBe('00:00');
    });

    test('小于1分钟', () => {
      expect(formatTime(30)).toBe('00:30');
      expect(formatTime(59)).toBe('00:59');
    });

    test('刚好1分钟', () => {
      expect(formatTime(60)).toBe('01:00');
    });

    test('超过1分钟', () => {
      expect(formatTime(65)).toBe('01:05');
      expect(formatTime(120)).toBe('02:00');
      expect(formatTime(125)).toBe('02:05');
    });

    test('双位数分钟', () => {
      expect(formatTime(600)).toBe('10:00');
      expect(formatTime(650)).toBe('10:50');
    });
  });

  describe('时长限制检查测试', () => {
    test('未达到限制返回 false', () => {
      expect(checkDurationLimit(0, 600)).toBe(false);
      expect(checkDurationLimit(300, 600)).toBe(false);
      expect(checkDurationLimit(599, 600)).toBe(false);
    });

    test('刚好达到限制返回 true', () => {
      expect(checkDurationLimit(600, 600)).toBe(true);
    });

    test('超过限制返回 true', () => {
      expect(checkDurationLimit(601, 600)).toBe(true);
      expect(checkDurationLimit(1000, 600)).toBe(true);
    });
  });

  describe('进度计算测试', () => {
    test('0秒进度为0%', () => {
      expect(calculateProgress(0, 600)).toBe(0);
    });

    test('一半时间进度为50%', () => {
      expect(calculateProgress(300, 600)).toBe(50);
    });

    test('刚好结束进度为100%', () => {
      expect(calculateProgress(600, 600)).toBe(100);
    });

    test('超过时间进度不超过100%', () => {
      expect(calculateProgress(700, 600)).toBe(100);
      expect(calculateProgress(1200, 600)).toBe(100);
    });

    test('不同时长限制的进度计算', () => {
      expect(calculateProgress(150, 300)).toBe(50);
      expect(calculateProgress(900, 1800)).toBe(50);
      expect(calculateProgress(1800, 3600)).toBe(50);
    });
  });

  describe('实际场景测试', () => {
    test('10分钟限制场景', () => {
      const maxDuration = 600;
      
      for (let i = 0; i < 600; i++) {
        expect(checkDurationLimit(i, maxDuration)).toBe(false);
      }
      expect(checkDurationLimit(600, maxDuration)).toBe(true);
    });

    test('5分钟限制场景', () => {
      const maxDuration = 300;
      
      for (let i = 0; i < 300; i++) {
        expect(checkDurationLimit(i, maxDuration)).toBe(false);
      }
      expect(checkDurationLimit(300, maxDuration)).toBe(true);
    });

    test('1小时限制场景', () => {
      const maxDuration = 3600;
      
      expect(calculateProgress(0, maxDuration)).toBe(0);
      expect(calculateProgress(1800, maxDuration)).toBe(50);
      expect(calculateProgress(3600, maxDuration)).toBe(100);
    });

    test('录音过程中的进度条更新', () => {
      const maxDuration = 600;
      const expectedProgress = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      
      for (let i = 0; i <= 10; i++) {
        const elapsed = (maxDuration / 10) * i;
        expect(calculateProgress(elapsed, maxDuration)).toBe(expectedProgress[i]);
      }
    });
  });
});

describe('转写容错综合测试', () => {
  test('低质量识别结果被过滤', () => {
    const lowQualityResult = [
      { transcript: '你好', confidence: 0.3 },
      { transcript: '你好吗', confidence: 0.2 },
      { transcript: '您好', confidence: 0.4 }
    ];
    
    const best = selectBestAlternative(lowQualityResult);
    expect(isValidText(best.transcript, best.confidence)).toBe(false);
  });

  test('高质量识别结果通过', () => {
    const highQualityResult = [
      { transcript: '今天天气很好', confidence: 0.9 }
    ];
    
    const best = selectBestAlternative(highQualityResult);
    expect(isValidText(best.transcript, best.confidence)).toBe(true);
    expect(cleanText(best.transcript)).toBe('今天天气很好');
  });

  test('包含乱码的识别结果清洗后可用', () => {
    const garbledText = '我��觉得今天�天气很�好！！！';
    const cleaned = cleanText(garbledText);
    
    expect(cleaned).not.toContain('�');
    expect(cleaned).toBe('我觉得今天天气很好！');
  });

  test('方言识别 - 粤语场景', () => {
    const cantoneseText = '  我��今日去�咗街。。。  ';
    const cleaned = cleanText(cantoneseText);
    
    expect(cleaned).not.toContain('�');
    expect(cleaned).toContain('我');
    expect(cleaned).toContain('今日');
    expect(cleaned).toContain('街');
  });

  test('完整处理流程测试', () => {
    const mockRecognitionResult = [
      { transcript: '  我��今天去��公园散步。。。  ', confidence: 0.9 }
    ];
    
    const best = selectBestAlternative(mockRecognitionResult);
    expect(isValidText(best.transcript, best.confidence)).toBe(true);
    
    const finalText = cleanText(best.transcript);
    expect(finalText).toBe('我今天去公园散步。');
  });

  test('完整处理流程 - 低置信度拒绝', () => {
    const mockRecognitionResult = [
      { transcript: '你好', confidence: 0.3 },
      { transcript: '您好', confidence: 0.4 }
    ];
    
    const best = selectBestAlternative(mockRecognitionResult);
    expect(isValidText(best.transcript, best.confidence)).toBe(false);
  });
});
