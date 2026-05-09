const express = require('express');
const multer = require('multer');
const initSqlJs = require('sql.js');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { generateSummaryWithTimeout } = require('./src/summary');
const { analyzeEmotion } = require('./src/emotion');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

let db = null;
const DB_FILE = process.env.TEST_DB || 'diary.db';

async function initDatabase() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    db = new SQL.Database(fileBuffer);
    
    try {
      db.exec(`SELECT emotion FROM entries LIMIT 1`);
    } catch (e) {
      console.log('正在添加情绪标签字段...');
      db.run(`ALTER TABLE entries ADD COLUMN emotion TEXT`);
      db.run(`ALTER TABLE entries ADD COLUMN emotion_data TEXT`);
      saveDatabase();
    }
  } else {
    db = new SQL.Database();
  }
  
  db.run(`
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      text TEXT NOT NULL,
      audio_path TEXT,
      summary TEXT,
      language TEXT,
      emotion TEXT,
      emotion_data TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  saveDatabase();
}

function saveDatabase() {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_FILE, buffer);
  } catch (error) {
    console.error('保存数据库失败:', error);
  }
}

function getDb() {
  return db;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + '.webm';
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }
});

app.get('/api/entries', (req, res) => {
  try {
    const result = db.exec(`
      SELECT id, date, text, audio_path, summary, emotion, created_at 
      FROM entries 
      ORDER BY created_at DESC
      LIMIT 50
    `);
    
    let entries = [];
    if (result.length > 0) {
      const columns = result[0].columns;
      entries = result[0].values.map(row => {
        const obj = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        return obj;
      });
    }
    
    res.json(entries);
  } catch (error) {
    console.error('获取日记失败:', error);
    res.status(500).json({ error: '获取日记失败' });
  }
});

app.get('/api/entries/date/:date', (req, res) => {
  try {
    const date = req.params.date;
    const result = db.exec(`
      SELECT id, date, text, audio_path, summary, emotion, created_at 
      FROM entries 
      WHERE date = ?
      ORDER BY created_at DESC
    `, [date]);
    
    let entries = [];
    if (result.length > 0) {
      const columns = result[0].columns;
      entries = result[0].values.map(row => {
        const obj = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        return obj;
      });
    }
    
    res.json(entries);
  } catch (error) {
    console.error('获取日记失败:', error);
    res.status(500).json({ error: '获取日记失败' });
  }
});

app.get('/api/entries/calendar/:year/:month', (req, res) => {
  try {
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);
    
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12 
      ? `${year + 1}-01-01` 
      : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    
    const result = db.exec(`
      SELECT DISTINCT date, emotion 
      FROM entries 
      WHERE date >= ? AND date < ?
      ORDER BY date ASC
    `, [startDate, endDate]);
    
    let calendarData = [];
    if (result.length > 0) {
      const columns = result[0].columns;
      calendarData = result[0].values.map(row => {
        const obj = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        return obj;
      });
    }
    
    const dateMap = {};
    calendarData.forEach(item => {
      if (!dateMap[item.date]) {
        dateMap[item.date] = [];
      }
      dateMap[item.date].push(item.emotion);
    });
    
    const summary = {};
    Object.keys(dateMap).forEach(date => {
      const emotions = dateMap[date];
      const emotionCount = {};
      emotions.forEach(e => {
        const key = e || 'neutral';
        emotionCount[key] = (emotionCount[key] || 0) + 1;
      });
      
      let dominantEmotion = 'neutral';
      let maxCount = 0;
      Object.keys(emotionCount).forEach(emotion => {
        if (emotionCount[emotion] > maxCount) {
          maxCount = emotionCount[emotion];
          dominantEmotion = emotion;
        }
      });
      
      summary[date] = {
        count: emotions.length,
        dominantEmotion
      };
    });
    
    res.json(summary);
  } catch (error) {
    console.error('获取日历数据失败:', error);
    res.status(500).json({ error: '获取日历数据失败' });
  }
});

app.get('/api/entries/emotions/stats', (req, res) => {
  try {
    const result = db.exec(`
      SELECT emotion, COUNT(*) as count 
      FROM entries 
      GROUP BY emotion 
      ORDER BY count DESC
    `);
    
    let stats = {};
    if (result.length > 0) {
      const columns = result[0].columns;
      result[0].values.forEach(row => {
        const emotion = row[0] || 'neutral';
        const count = row[1];
        stats[emotion] = count;
      });
    }
    
    res.json(stats);
  } catch (error) {
    console.error('获取情绪统计失败:', error);
    res.status(500).json({ error: '获取情绪统计失败' });
  }
});

app.post('/api/entries', upload.single('audio'), async (req, res) => {
  try {
    const { text, date, language } = req.body;
    const audioPath = req.file ? req.file.path : null;
    
    let summary = '生成中...';
    try {
      summary = await Promise.race([
        generateSummaryWithTimeout(text, 3000),
        new Promise((resolve) => {
          setTimeout(() => {
            const cleaned = text.replace(/\[\d{2}:\d{2}\]\s*/g, '');
            resolve(cleaned.substring(0, 200) + (cleaned.length > 200 ? '...' : ''));
          }, 2500);
        })
      ]);
    } catch (summaryError) {
      console.warn('摘要生成异常，使用简化版本:', summaryError.message);
      const cleaned = text.replace(/\[\d{2}:\d{2}\]\s*/g, '');
      summary = cleaned.substring(0, 200) + (cleaned.length > 200 ? '...' : '');
    }
    
    const emotionResult = analyzeEmotion(text);
    const emotion = emotionResult.emotion;
    const emotionData = JSON.stringify(emotionResult);
    
    const createdAt = new Date().toISOString();
    
    db.run(
      'INSERT INTO entries (date, text, audio_path, summary, language, emotion, emotion_data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [date, text, audioPath, summary, language || 'zh-CN', emotion, emotionData, createdAt]
    );
    
    saveDatabase();
    
    const result = db.exec('SELECT last_insert_rowid() as id');
    const id = result[0].values[0][0];
    
    res.json({
      id,
      date,
      text,
      audio_path: audioPath,
      summary,
      emotion,
      emotion_data: emotionResult,
      created_at: createdAt,
      success: true
    });
  } catch (error) {
    console.error('保存日记失败:', error);
    res.status(500).json({ error: '保存日记失败: ' + error.message });
  }
});

app.get('/api/entries/:id', (req, res) => {
  try {
    const result = db.exec('SELECT * FROM entries WHERE id = ?', [req.params.id]);
    
    if (result.length === 0 || result[0].values.length === 0) {
      return res.status(404).json({ error: '日记不存在' });
    }
    
    const columns = result[0].columns;
    const row = result[0].values[0];
    const entry = {};
    columns.forEach((col, idx) => {
      entry[col] = row[idx];
    });
    
    if (entry.emotion_data) {
      try {
        entry.emotion_data = JSON.parse(entry.emotion_data);
      } catch (e) {
        entry.emotion_data = null;
      }
    }
    
    res.json(entry);
  } catch (error) {
    console.error('获取日记失败:', error);
    res.status(500).json({ error: '获取日记失败' });
  }
});

app.delete('/api/entries/:id', (req, res) => {
  try {
    const result = db.exec('SELECT audio_path FROM entries WHERE id = ?', [req.params.id]);
    
    if (result.length > 0 && result[0].values.length > 0) {
      const audioPath = result[0].values[0][0];
      if (audioPath && fs.existsSync(audioPath)) {
        try {
          fs.unlinkSync(audioPath);
        } catch (unlinkError) {
          console.warn('删除音频文件失败:', unlinkError.message);
        }
      }
    }
    
    db.run('DELETE FROM entries WHERE id = ?', [req.params.id]);
    saveDatabase();
    
    res.json({ success: true });
  } catch (error) {
    console.error('删除日记失败:', error);
    res.status(500).json({ error: '删除日记失败' });
  }
});

app.get('/uploads/:filename', (req, res) => {
  const filePath = path.join(__dirname, 'uploads', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).send('文件不存在');
  }
});

async function startServer() {
  await initDatabase();
  return app.listen(PORT, () => {
    console.log(`语音日记应用已启动: http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  initDatabase,
  getDb,
  startServer
};
