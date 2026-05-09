const {
  analyzeEmotion,
  getAllEmotions,
  getEmotionInfo,
  EMOTIONS
} = require('../src/emotion');

describe('情绪识别功能测试', () => {

  describe('基础功能测试', () => {
    test('空文本返回中性情绪', () => {
      const result = analyzeEmotion('');
      expect(result.emotion).toBe('neutral');
      expect(result.label).toBe('平静');
      expect(result.icon).toBe('😐');
    });

    test('空白文本返回中性情绪', () => {
      expect(analyzeEmotion('   ').emotion).toBe('neutral');
      expect(analyzeEmotion(null).emotion).toBe('neutral');
      expect(analyzeEmotion(undefined).emotion).toBe('neutral');
    });

    test('所有情绪配置正确', () => {
      const emotions = getAllEmotions();
      expect(emotions.length).toBe(5);
      
      const emotionKeys = emotions.map(e => e.key);
      expect(emotionKeys).toContain('happy');
      expect(emotionKeys).toContain('sad');
      expect(emotionKeys).toContain('angry');
      expect(emotionKeys).toContain('anxious');
      expect(emotionKeys).toContain('peaceful');
    });

    test('getEmotionInfo 返回正确信息', () => {
      const happyInfo = getEmotionInfo('happy');
      expect(happyInfo.key).toBe('happy');
      expect(happyInfo.label).toBe('开心');
      expect(happyInfo.icon).toBe('😊');
      expect(happyInfo.color).toBe('#ffd700');
    });

    test('未知情绪返回中性', () => {
      const unknownInfo = getEmotionInfo('unknown');
      expect(unknownInfo.key).toBe('neutral');
      expect(unknownInfo.label).toBe('平静');
    });
  });

  describe('开心情绪识别测试', () => {
    test('包含"开心"关键词', () => {
      const result = analyzeEmotion('今天很开心');
      expect(result.emotion).toBe('happy');
    });

    test('包含"快乐"关键词', () => {
      const result = analyzeEmotion('今天很快乐');
      expect(result.emotion).toBe('happy');
    });

    test('包含"美好"关键词', () => {
      const result = analyzeEmotion('今天很美好');
      expect(result.emotion).toBe('happy');
    });

    test('包含多个开心关键词', () => {
      const result = analyzeEmotion('今天很开心，很快乐，觉得生活很美好');
      expect(result.emotion).toBe('happy');
      expect(result.scores.happy).toBeGreaterThanOrEqual(3);
    });

    test('英文"happy"关键词', () => {
      const result = analyzeEmotion('I am happy today');
      expect(result.emotion).toBe('happy');
    });

    test('英文"great"关键词', () => {
      const result = analyzeEmotion('Today is a great day');
      expect(result.emotion).toBe('happy');
    });

    test('英文关键词不区分大小写', () => {
      const result1 = analyzeEmotion('I am HAPPY');
      const result2 = analyzeEmotion('I am happy');
      expect(result1.emotion).toBe(result2.emotion);
    });
  });

  describe('难过情绪识别测试', () => {
    test('包含"难过"关键词', () => {
      const result = analyzeEmotion('今天很难过');
      expect(result.emotion).toBe('sad');
    });

    test('包含"伤心"关键词', () => {
      const result = analyzeEmotion('今天很伤心');
      expect(result.emotion).toBe('sad');
    });

    test('包含"孤独"关键词', () => {
      const result = analyzeEmotion('今天感到很孤独');
      expect(result.emotion).toBe('sad');
    });

    test('英文"sad"关键词', () => {
      const result = analyzeEmotion('I feel sad');
      expect(result.emotion).toBe('sad');
    });

    test('英文"lonely"关键词', () => {
      const result = analyzeEmotion('I feel lonely');
      expect(result.emotion).toBe('sad');
    });
  });

  describe('生气情绪识别测试', () => {
    test('包含"生气"关键词', () => {
      const result = analyzeEmotion('今天很生气');
      expect(result.emotion).toBe('angry');
    });

    test('包含"愤怒"关键词', () => {
      const result = analyzeEmotion('今天很愤怒');
      expect(result.emotion).toBe('angry');
    });

    test('包含"讨厌"关键词', () => {
      const result = analyzeEmotion('我很讨厌这种感觉');
      expect(result.emotion).toBe('angry');
    });

    test('英文"angry"关键词', () => {
      const result = analyzeEmotion('I am angry');
      expect(result.emotion).toBe('angry');
    });

    test('英文"hate"关键词', () => {
      const result = analyzeEmotion('I hate this');
      expect(result.emotion).toBe('angry');
    });
  });

  describe('焦虑情绪识别测试', () => {
    test('包含"焦虑"关键词', () => {
      const result = analyzeEmotion('今天很焦虑');
      expect(result.emotion).toBe('anxious');
    });

    test('包含"紧张"关键词', () => {
      const result = analyzeEmotion('今天很紧张');
      expect(result.emotion).toBe('anxious');
    });

    test('包含"累"关键词', () => {
      const result = analyzeEmotion('今天很累');
      expect(result.emotion).toBe('anxious');
    });

    test('包含"忙"关键词', () => {
      const result = analyzeEmotion('今天很忙');
      expect(result.emotion).toBe('anxious');
    });

    test('英文"stressed"关键词', () => {
      const result = analyzeEmotion('I am stressed');
      expect(result.emotion).toBe('anxious');
    });

    test('英文"tired"关键词', () => {
      const result = analyzeEmotion('I feel tired');
      expect(result.emotion).toBe('anxious');
    });
  });

  describe('平静情绪识别测试', () => {
    test('包含"平静"关键词', () => {
      const result = analyzeEmotion('今天内心很平静');
      expect(result.emotion).toBe('peaceful');
    });

    test('包含"放松"关键词', () => {
      const result = analyzeEmotion('今天很放松');
      expect(result.emotion).toBe('peaceful');
    });

    test('包含"悠闲"关键词', () => {
      const result = analyzeEmotion('今天很悠闲');
      expect(result.emotion).toBe('peaceful');
    });

    test('英文"relaxed"关键词', () => {
      const result = analyzeEmotion('I feel relaxed');
      expect(result.emotion).toBe('peaceful');
    });

    test('英文"calm"关键词', () => {
      const result = analyzeEmotion('I feel calm');
      expect(result.emotion).toBe('peaceful');
    });
  });

  describe('综合情绪识别测试', () => {
    test('多种情绪关键词时选择占比最高的', () => {
      const result = analyzeEmotion('今天很开心，很快乐，也很放松');
      expect(result.emotion).toBe('happy');
      expect(result.scores.happy).toBe(2);
      expect(result.scores.peaceful).toBe(1);
    });

    test('真实日记场景 - 开心的一天', () => {
      const diary = '今天天气很好，和朋友一起出去玩，很开心，觉得生活很美好。' +
        '晚上还吃了一顿大餐，很满足，很感恩。';
      const result = analyzeEmotion(diary);
      expect(result.emotion).toBe('happy');
      expect(result.percentages.happy).toBeGreaterThan(50);
    });

    test('真实日记场景 - 悲伤的一天', () => {
      const diary = '今天心情不好，工作不顺利，感到很失落，很孤独。' +
        '想念远方的家人，心里很难过，很忧愁。';
      const result = analyzeEmotion(diary);
      expect(result.emotion).toBe('sad');
    });

    test('真实日记场景 - 焦虑的一天', () => {
      const diary = '今天很多事情要做，压力很大，感到很焦虑，很紧张。' +
        '工作一直没完成，很累，很疲惫。';
      const result = analyzeEmotion(diary);
      expect(result.emotion).toBe('anxious');
    });

    test('真实日记场景 - 平静的一天', () => {
      const diary = '今天没有什么特别的事情，在家休息，看看书，喝喝茶。' +
        '感觉很放松，很平静，很舒适。';
      const result = analyzeEmotion(diary);
      expect(result.emotion).toBe('peaceful');
    });

    test('混合情绪时选择主导情绪', () => {
      const diary = '今天一开始很开心，但是后来工作出了问题，让我很生气。' +
        '最后虽然解决了，但还是感到很疲惫。';
      const result = analyzeEmotion(diary);
      expect(['happy', 'angry', 'anxious']).toContain(result.emotion);
    });
  });

  describe('情绪数据完整性测试', () => {
    test('返回结果包含所有必要字段', () => {
      const result = analyzeEmotion('今天很开心');
      expect(result).toHaveProperty('emotion');
      expect(result).toHaveProperty('label');
      expect(result).toHaveProperty('icon');
      expect(result).toHaveProperty('color');
      expect(result).toHaveProperty('scores');
      expect(result).toHaveProperty('percentages');
      expect(result).toHaveProperty('totalScore');
    });

    test('百分比计算正确', () => {
      const result = analyzeEmotion('今天很开心，很快乐，很美好');
      const total = Object.values(result.percentages).reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThanOrEqual(99);
      expect(total).toBeLessThanOrEqual(101);
    });

    test('中性情绪不返回分数和百分比', () => {
      const result = analyzeEmotion('');
      expect(result.scores).toBeUndefined();
      expect(result.percentages).toBeUndefined();
    });
  });

  describe('英文情绪识别测试', () => {
    test('英文开心文本', () => {
      const result = analyzeEmotion('I feel great today. I am happy and excited.');
      expect(result.emotion).toBe('happy');
    });

    test('英文难过文本', () => {
      const result = analyzeEmotion('I feel sad and disappointed. I am lonely.');
      expect(result.emotion).toBe('sad');
    });

    test('英文生气文本', () => {
      const result = analyzeEmotion('I am angry and mad. I hate this situation.');
      expect(result.emotion).toBe('angry');
    });

    test('英文焦虑文本', () => {
      const result = analyzeEmotion('I am stressed and anxious. I feel tired and exhausted.');
      expect(result.emotion).toBe('anxious');
    });

    test('英文平静文本', () => {
      const result = analyzeEmotion('I feel calm and relaxed. Today is peaceful.');
      expect(result.emotion).toBe('peaceful');
    });
  });

  describe('边缘场景测试', () => {
    test('无情绪关键词的文本', () => {
      const result = analyzeEmotion('今天吃了午饭，然后去工作了');
      expect(result.emotion).toBe('neutral');
    });

    test('中性描述文本', () => {
      const result = analyzeEmotion('今天天气晴朗，温度适中');
      expect(result.emotion).toBe('neutral');
    });

    test('仅包含弱情绪词的文本', () => {
      const result = analyzeEmotion('今天的食物还可以');
      expect(result.emotion).toBe('neutral');
    });
  });
});
