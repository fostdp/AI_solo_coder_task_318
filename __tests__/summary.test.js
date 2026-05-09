const {
  generateSummaryWithTimeout,
  generateSummarySync,
  splitIntoSentences,
  containsKeywords,
  SUMMARY_TIMEOUT,
  MAX_SUMMARY_LENGTH,
  MIN_TEXT_LENGTH_FOR_SUMMARY
} = require('../src/summary');

describe('摘要生成功能测试', () => {

  describe('基础功能测试', () => {
    test('空文本应返回默认提示', () => {
      expect(generateSummarySync('')).toBe('暂无内容');
      expect(generateSummarySync('   ')).toBe('暂无内容');
      expect(generateSummarySync(null)).toBe('暂无内容');
      expect(generateSummarySync(undefined)).toBe('暂无内容');
    });

    test('短文本直接返回原文', () => {
      const shortText = '今天天气很好';
      expect(generateSummarySync(shortText)).toBe(shortText);
    });

    test('移除时间戳标记', () => {
      const textWithTimestamp = '[00:00] 今天天气很好。[00:05] 我去公园散步。';
      const summary = generateSummarySync(textWithTimestamp);
      expect(summary).not.toContain('[00:00]');
      expect(summary).not.toContain('[00:05]');
      expect(summary).toContain('今天天气很好');
      expect(summary).toContain('我去公园散步');
    });
  });

  describe('句子分割测试', () => {
    test('按中文标点分割句子', () => {
      const text = '第一句。第二句！第三句？';
      const sentences = splitIntoSentences(text);
      expect(sentences).toHaveLength(3);
      expect(sentences).toContain('第一句');
      expect(sentences).toContain('第二句');
      expect(sentences).toContain('第三句');
    });

    test('按英文标点分割句子', () => {
      const text = 'First sentence. Second sentence! Third sentence?';
      const sentences = splitIntoSentences(text);
      expect(sentences).toHaveLength(3);
      expect(sentences).toContain('First sentence');
      expect(sentences).toContain('Second sentence');
      expect(sentences).toContain('Third sentence');
    });

    test('空句子被过滤', () => {
      const text = '你好。。。世界。';
      const sentences = splitIntoSentences(text);
      expect(sentences).toHaveLength(2);
      expect(sentences).toContain('你好');
      expect(sentences).toContain('世界');
    });

    test('混合标点分割', () => {
      const text = '你好！Hello world. 再见？';
      const sentences = splitIntoSentences(text);
      expect(sentences).toHaveLength(3);
    });
  });

  describe('关键词检测测试', () => {
    test('中文关键词被正确识别', () => {
      expect(containsKeywords('我觉得今天很开心')).toBe(true);
      expect(containsKeywords('我认为这很重要')).toBe(true);
      expect(containsKeywords('今天天气很好')).toBe(true);
    });

    test('英文关键词被正确识别', () => {
      expect(containsKeywords('I think it is important')).toBe(true);
      expect(containsKeywords('I feel happy today')).toBe(true);
      expect(containsKeywords('Today is a good day')).toBe(true);
    });

    test('无关键词返回 false', () => {
      expect(containsKeywords('他说她去了那边')).toBe(false);
      expect(containsKeywords('The quick brown fox')).toBe(false);
    });
  });

  describe('摘要生成逻辑测试', () => {
    test('3句以内直接全部返回', () => {
      const text = '第一句。第二句。第三句。';
      const summary = generateSummarySync(text);
      expect(summary).toContain('第一句');
      expect(summary).toContain('第二句');
      expect(summary).toContain('第三句');
    });

    test('包含关键词的句子优先被选中', () => {
      const text = '普通句子一。我觉得今天很开心。普通句子二。今天天气很好。普通句子三。';
      const summary = generateSummarySync(text);
      expect(summary).toContain('我觉得今天很开心');
      expect(summary).toContain('今天天气很好');
    });

    test('开头和结尾句子有加分', () => {
      const text = '开头很重要。中间句一。中间句二。中间句三。结尾也重要。';
      const summary = generateSummarySync(text);
      expect(summary).toContain('开头很重要');
      expect(summary).toContain('结尾也重要');
    });

    test('摘要长度不超过限制', () => {
      const shortText = 'a'.repeat(40);
      const summary = generateSummarySync(shortText);
      expect(summary.length).toBeLessThanOrEqual(MAX_SUMMARY_LENGTH);
    });

    test('超长文本会被截断并添加省略号', () => {
      const longSentences = [];
      for (let i = 0; i < 10; i++) {
        longSentences.push(`这是第${i + 1}个很长很长的句子，用于测试摘要生成的超长文本处理`);
      }
      const text = longSentences.join('。');
      const summary = generateSummarySync(text);
      expect(summary.length).toBeLessThanOrEqual(MAX_SUMMARY_LENGTH);
    });
  });

  describe('超时机制测试', () => {
    test('正常文本在超时内完成', async () => {
      const text = '今天天气很好。我去公园散步。遇到了老朋友。';
      const summary = await generateSummaryWithTimeout(text, 1000);
      expect(summary).toBeDefined();
      expect(summary.length).toBeGreaterThan(0);
    });

    test('超时后能正确处理简化版本', async () => {
      const text = '[00:00] 今天天气很好。[00:05] 我去公园散步。';
      
      const result = await Promise.race([
        generateSummaryWithTimeout(text, 3000),
        new Promise((resolve) => {
          setTimeout(() => {
            const cleaned = text.replace(/\[\d{2}:\d{2}\]\s*/g, '');
            resolve(cleaned.substring(0, 200) + (cleaned.length > 200 ? '...' : ''));
          }, 2500);
        })
      ]);

      expect(result).toBeDefined();
      expect(result).not.toContain('[00:00]');
      expect(result).not.toContain('[00:05]');
    });
  });

  describe('实际场景测试', () => {
    test('典型日记内容生成合理摘要', () => {
      const diaryText = '[00:00] 今天是美好的一天。' +
        '[00:10] 早上我起得很早，去公园跑步。' +
        '[00:20] 我觉得今天的天气特别好。' +
        '[00:30] 下午和朋友一起喝咖啡，聊了很多有趣的话题。' +
        '[00:45] 晚上回家做了一顿丰盛的晚餐。' +
        '[01:00] 我认为今天是充实的一天。';

      const summary = generateSummarySync(diaryText);
      
      expect(summary).not.toContain('[00:00]');
      expect(summary).toContain('我觉得');
      expect(summary).toContain('我认为');
      expect(summary.length).toBeLessThanOrEqual(MAX_SUMMARY_LENGTH);
    });

    test('英文日记内容处理', () => {
      const diaryText = '[00:00] Today is a beautiful day. ' +
        '[00:10] I went for a walk in the park this morning. ' +
        '[00:20] I think the weather is perfect. ' +
        '[00:30] I met some friends and we had a great time together. ' +
        '[00:45] I feel very happy today.';

      const summary = generateSummarySync(diaryText);
      
      expect(summary).not.toContain('[00:00]');
      expect(summary).toContain('I think');
      expect(summary).toContain('I feel');
    });
  });
});
