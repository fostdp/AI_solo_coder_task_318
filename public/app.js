const EMOTION_CONFIG = {
  happy: { label: '开心', icon: '😊', color: '#ffd700' },
  sad: { label: '难过', icon: '😢', color: '#6495ed' },
  angry: { label: '生气', icon: '😠', color: '#ff6347' },
  anxious: { label: '焦虑', icon: '😰', color: '#ff8c00' },
  peaceful: { label: '平静', icon: '😌', color: '#90ee90' },
  neutral: { label: '平静', icon: '😐', color: '#aaa' }
};

class VoiceDiaryApp {
  constructor() {
    this.recognition = null;
    this.isRecording = false;
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.audioBlob = null;
    this.startTime = null;
    this.timerInterval = null;
    this.segments = [];
    this.currentInterimText = '';
    this.interimElement = null;
    
    this.maxDuration = 600;
    this.currentLanguage = 'zh-CN';
    this.minConfidence = 0.5;
    this.textBuffer = '';
    this.bufferFlushInterval = null;
    this.maxSegments = 100;
    
    this.currentYear = new Date().getFullYear();
    this.currentMonth = new Date().getMonth();
    this.selectedDate = null;
    this.calendarData = {};
    
    this.init();
  }

  init() {
    this.setupDate();
    this.setupElements();
    this.setupEventListeners();
    this.checkBrowserSupport();
    this.loadEntries();
    this.renderCalendar();
    this.loadCalendarData();
    this.loadEmotionStats();
  }

  setupDate() {
    const dateElement = document.getElementById('current-date');
    const now = new Date();
    const options = { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric', 
      weekday: 'long' 
    };
    dateElement.textContent = now.toLocaleDateString('zh-CN', options);
  }

  setupElements() {
    this.tabBtns = document.querySelectorAll('.tab-btn');
    this.tabContents = document.querySelectorAll('.tab-content');
    
    this.recordBtn = document.getElementById('record-btn');
    this.saveBtn = document.getElementById('save-btn');
    this.clearBtn = document.getElementById('clear-btn');
    
    this.recordIcon = document.getElementById('record-icon');
    this.recordText = document.getElementById('record-text');
    
    this.statusIndicator = document.getElementById('indicator');
    this.statusText = document.getElementById('status-text');
    this.timer = document.getElementById('timer');
    this.progressBar = document.getElementById('progress-fill');
    
    this.transcriptContainer = document.getElementById('transcript-container');
    this.transcriptContent = document.getElementById('transcript-content');
    this.placeholder = document.getElementById('placeholder');
    
    this.entriesList = document.getElementById('entries-list');
    this.historyStats = document.getElementById('history-stats');
    
    this.languageSelect = document.getElementById('language-select');
    this.maxDurationSelect = document.getElementById('max-duration');
    
    this.calendarTitle = document.getElementById('calendar-title');
    this.prevMonthBtn = document.getElementById('prev-month');
    this.nextMonthBtn = document.getElementById('next-month');
    this.calendarGrid = document.getElementById('calendar-grid');
    this.calendarEntries = document.getElementById('calendar-entries');
  }

  setupEventListeners() {
    this.tabBtns.forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });
    
    this.recordBtn.addEventListener('click', () => this.toggleRecording());
    this.saveBtn.addEventListener('click', () => this.saveEntry());
    this.clearBtn.addEventListener('click', () => this.clearTranscript());
    
    this.languageSelect.addEventListener('change', (e) => {
      this.currentLanguage = e.target.value;
      this.updateRecognitionLanguage();
    });
    
    this.maxDurationSelect.addEventListener('change', (e) => {
      this.maxDuration = parseInt(e.target.value);
    });
    
    this.prevMonthBtn.addEventListener('click', () => this.changeMonth(-1));
    this.nextMonthBtn.addEventListener('click', () => this.changeMonth(1));
  }

  switchTab(tabName) {
    this.tabBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    
    this.tabContents.forEach(content => {
      content.classList.toggle('active', content.id === `tab-${tabName}`);
    });
    
    if (tabName === 'history') {
      this.loadEmotionStats();
    } else if (tabName === 'calendar') {
      this.loadCalendarData();
    }
  }

  updateRecognitionLanguage() {
    if (this.recognition) {
      this.recognition.lang = this.currentLanguage;
      this.statusText.textContent = `语言已切换为: ${this.languageSelect.options[this.languageSelect.selectedIndex].text}`;
    }
  }

  checkBrowserSupport() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      this.statusText.textContent = '浏览器不支持语音识别，请使用 Chrome 或 Edge';
      this.recordBtn.disabled = true;
      console.error('Web Speech API not supported');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = this.currentLanguage;
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 3;

    this.recognition.onresult = (event) => this.handleRecognitionResult(event);
    this.recognition.onerror = (event) => this.handleRecognitionError(event);
    this.recognition.onend = () => this.handleRecognitionEnd();
  }

  handleRecognitionResult(event) {
    if (!this.isRecording) return;

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const bestAlternative = this.selectBestAlternative(result);
      const transcript = bestAlternative.transcript;
      const confidence = bestAlternative.confidence;
      const isFinal = result.isFinal;

      if (isFinal) {
        if (this.isValidText(transcript, confidence)) {
          const cleanedText = this.cleanText(transcript);
          if (cleanedText) {
            this.addSegment(cleanedText);
          }
        }
        this.removeInterimElement();
      } else {
        this.updateInterimText(transcript);
      }
    }
  }

  selectBestAlternative(result) {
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

  isValidText(text, confidence) {
    if (!text || !text.trim()) return false;
    
    if (confidence < this.minConfidence) {
      console.log(`低置信度文本跳过: ${text} (置信度: ${confidence})`);
      return false;
    }
    
    return true;
  }

  cleanText(text) {
    if (!text) return '';
    
    let cleaned = text.trim();
    cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '');
    cleaned = cleaned.replace(/[�□�]/g, '');
    cleaned = cleaned.replace(/\s+/g, ' ');
    cleaned = cleaned.replace(/([，。！？、；：])\1+/g, '$1');
    
    if (this.isChineseText(cleaned)) {
      cleaned = cleaned.replace(/^[，。！？、；：]/, '');
    }
    
    return cleaned;
  }

  isChineseText(text) {
    const chineseRegex = /[\u4e00-\u9fa5]/;
    return chineseRegex.test(text);
  }

  handleRecognitionError(event) {
    console.error('语音识别错误:', event.error);
    
    if (event.error === 'no-speech' || event.error === 'aborted') {
      return;
    }
    
    this.statusText.textContent = '识别错误: ' + event.error;
    if (this.isRecording) {
      this.stopRecording();
    }
  }

  handleRecognitionEnd() {
    if (this.isRecording) {
      try {
        this.recognition.start();
      } catch (e) {
        console.log('识别已停止');
      }
    }
  }

  async toggleRecording() {
    if (this.isRecording) {
      this.stopRecording();
    } else {
      await this.startRecording();
    }
  }

  async startRecording() {
    if (!this.recognition) {
      alert('浏览器不支持语音识别');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus',
        audioBitsPerSecond: 128000
      });
      this.audioChunks = [];
      
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
          if (this.audioChunks.length > 50) {
            this.audioChunks = this.audioChunks.slice(-30);
          }
        }
      };

      this.mediaRecorder.onstop = () => {
        this.audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        stream.getTracks().forEach(track => track.stop());
        this.audioChunks = [];
      };

      this.mediaRecorder.start(5000);
      this.recognition.start();
      
      this.isRecording = true;
      this.startTime = Date.now();
      this.segments = [];
      this.textBuffer = '';
      
      this.updateUIState();
      this.startTimer();
      
      this.placeholder.classList.add('hidden');
      this.statusText.textContent = '正在录音...';
      this.statusIndicator.classList.add('recording');
      
    } catch (error) {
      console.error('无法访问麦克风:', error);
      this.statusText.textContent = '无法访问麦克风: ' + error.message;
    }
  }

  stopRecording() {
    if (!this.isRecording) return;

    this.isRecording = false;
    
    try {
      this.recognition.stop();
    } catch (e) {
      console.log('识别已停止');
    }
    
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }

    this.stopTimer();
    this.removeInterimElement();
    
    this.updateUIState();
    this.statusText.textContent = '录音已停止';
    this.statusIndicator.classList.remove('recording');

    if (this.segments.length > 0) {
      this.saveBtn.disabled = false;
    }
  }

  updateUIState() {
    if (this.isRecording) {
      this.recordIcon.textContent = '⏹️';
      this.recordText.textContent = '停止录音';
      this.recordBtn.classList.remove('btn-primary');
      this.recordBtn.classList.add('btn-danger');
      this.languageSelect.disabled = true;
      this.maxDurationSelect.disabled = true;
    } else {
      this.recordIcon.textContent = '🎤';
      this.recordText.textContent = '开始录音';
      this.recordBtn.classList.add('btn-primary');
      this.recordBtn.classList.remove('btn-danger');
      this.languageSelect.disabled = false;
      this.maxDurationSelect.disabled = false;
    }
  }

  addSegment(text) {
    const timestamp = this.formatTime(this.getElapsedTime());
    const segment = {
      timestamp,
      text: text.trim(),
      time: this.getElapsedTime()
    };
    
    this.segments.push(segment);
    
    if (this.segments.length > this.maxSegments) {
      this.segments = this.segments.slice(-this.maxSegments);
    }
    
    const segmentElement = document.createElement('div');
    segmentElement.className = 'transcript-segment';
    segmentElement.innerHTML = `
      <div class="timestamp">[${timestamp}]</div>
      <div class="text">${this.escapeHtml(text.trim())}</div>
    `;
    
    this.transcriptContent.appendChild(segmentElement);
    
    const childCount = this.transcriptContent.children.length;
    if (childCount > this.maxSegments) {
      this.transcriptContent.removeChild(this.transcriptContent.firstChild);
    }
    
    segmentElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  updateInterimText(text) {
    this.currentInterimText = text;
    
    if (!this.interimElement) {
      this.interimElement = document.createElement('div');
      this.interimElement.className = 'transcript-segment';
      this.transcriptContent.appendChild(this.interimElement);
    }
    
    const timestamp = this.formatTime(this.getElapsedTime());
    this.interimElement.innerHTML = `
      <div class="timestamp">[${timestamp}]</div>
      <div class="text interim">${this.escapeHtml(text.trim())}</div>
    `;
    
    this.interimElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  removeInterimElement() {
    if (this.interimElement) {
      this.interimElement.remove();
      this.interimElement = null;
    }
    this.currentInterimText = '';
  }

  getElapsedTime() {
    if (!this.startTime) return 0;
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  startTimer() {
    this.timer.textContent = '00:00';
    this.progressBar.style.width = '0%';
    
    this.timerInterval = setInterval(() => {
      const elapsed = this.getElapsedTime();
      this.timer.textContent = this.formatTime(elapsed);
      
      const progress = Math.min((elapsed / this.maxDuration) * 100, 100);
      this.progressBar.style.width = `${progress}%`;
      
      if (elapsed >= this.maxDuration) {
        this.statusText.textContent = '已达到最大时长限制';
        this.stopRecording();
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  clearTranscript() {
    if (this.isRecording) {
      this.stopRecording();
    }
    
    this.transcriptContent.innerHTML = '';
    this.placeholder.classList.remove('hidden');
    this.segments = [];
    this.audioBlob = null;
    this.textBuffer = '';
    this.saveBtn.disabled = true;
    this.timer.textContent = '00:00';
    this.progressBar.style.width = '0%';
    this.statusText.textContent = '已清空';
  }

  async saveEntry() {
    if (this.segments.length === 0) {
      alert('没有内容可保存');
      return;
    }

    this.saveBtn.disabled = true;
    this.statusText.textContent = '正在保存...';

    try {
      const fullText = this.segments.map(s => `[${s.timestamp}] ${s.text}`).join('\n');
      const formData = new FormData();
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      
      formData.append('text', fullText);
      formData.append('date', dateStr);
      formData.append('language', this.currentLanguage);
      
      if (this.audioBlob) {
        formData.append('audio', this.audioBlob, 'recording.webm');
      }

      const response = await fetch('/api/entries', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();
      
      if (result.success) {
        this.statusText.textContent = '保存成功！';
        this.clearTranscript();
        this.loadEntries();
        this.loadEmotionStats();
        this.loadCalendarData();
      } else {
        throw new Error(result.error || '保存失败');
      }
    } catch (error) {
      console.error('保存失败:', error);
      this.statusText.textContent = '保存失败: ' + error.message;
      this.saveBtn.disabled = false;
    }
  }

  async loadEntries() {
    try {
      const response = await fetch('/api/entries');
      const entries = await response.json();
      
      if (entries.length === 0) {
        this.entriesList.innerHTML = '<div class="entries-empty">暂无历史记录</div>';
        return;
      }

      this.entriesList.innerHTML = '';
      entries.forEach(entry => {
        const card = this.createEntryCard(entry);
        this.entriesList.appendChild(card);
      });
    } catch (error) {
      console.error('加载失败:', error);
      this.entriesList.innerHTML = '<div class="entries-empty">加载失败</div>';
    }
  }

  async loadEmotionStats() {
    try {
      const response = await fetch('/api/entries/emotions/stats');
      const stats = await response.json();
      
      const total = Object.values(stats).reduce((a, b) => a + b, 0);
      
      let html = `
        <div class="stat-card">
          <div class="stat-value">${total}</div>
          <div class="stat-label">总日记数</div>
        </div>
      `;
      
      Object.keys(EMOTION_CONFIG).forEach(emotion => {
        const count = stats[emotion] || 0;
        const config = EMOTION_CONFIG[emotion];
        const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
        
        html += `
          <div class="stat-card" style="background: ${config.color}; color: #333;">
            <div class="stat-value">${config.icon} ${count}</div>
            <div class="stat-label">${config.label} (${percentage}%)</div>
          </div>
        `;
      });
      
      this.historyStats.innerHTML = html;
    } catch (error) {
      console.error('加载情绪统计失败:', error);
      this.historyStats.innerHTML = '';
    }
  }

  getEmotionInfo(emotionKey) {
    return EMOTION_CONFIG[emotionKey] || EMOTION_CONFIG.neutral;
  }

  createEntryCard(entry) {
    const card = document.createElement('div');
    card.className = 'entry-card';
    card.dataset.id = entry.id;

    const createdDate = new Date(entry.created_at);
    const formattedDate = createdDate.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const emotion = this.getEmotionInfo(entry.emotion);
    
    let audioHtml = '';
    if (entry.audio_path) {
      const filename = entry.audio_path.split('/').pop();
      audioHtml = `
        <div class="entry-audio">
          <audio controls preload="none">
            <source src="/uploads/${filename}" type="audio/webm">
            您的浏览器不支持音频播放
          </audio>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="entry-header">
        <span class="entry-date">📅 ${formattedDate}</span>
        <button class="entry-delete" data-id="${entry.id}">🗑️ 删除</button>
      </div>
      <div class="entry-emotion" style="background: ${emotion.color}20; color: #333;">
        ${emotion.icon} ${emotion.label}
      </div>
      <div class="entry-summary">${this.escapeHtml(entry.summary)}</div>
      ${audioHtml}
      <button class="toggle-content" data-id="${entry.id}">
        显示完整内容 ▼
      </button>
      <div class="entry-full" data-id="${entry.id}">
        ${this.escapeHtml(entry.text).replace(/\n/g, '<br>')}
      </div>
    `;

    const deleteBtn = card.querySelector('.entry-delete');
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.deleteEntry(entry.id);
    });

    const toggleBtn = card.querySelector('.toggle-content');
    const fullContent = card.querySelector('.entry-full');
    toggleBtn.addEventListener('click', () => {
      const isVisible = fullContent.style.display === 'block';
      fullContent.style.display = isVisible ? 'none' : 'block';
      toggleBtn.textContent = isVisible ? '显示完整内容 ▼' : '隐藏内容 ▲';
    });

    return card;
  }

  async deleteEntry(id) {
    if (!confirm('确定要删除这篇日记吗？')) return;

    try {
      const response = await fetch(`/api/entries/${id}`, {
        method: 'DELETE'
      });
      
      const result = await response.json();
      if (result.success) {
        this.loadEntries();
        this.loadEmotionStats();
        this.loadCalendarData();
        if (this.selectedDate) {
          this.loadDateEntries(this.selectedDate);
        }
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  }

  async loadCalendarData() {
    try {
      const response = await fetch(`/api/entries/calendar/${this.currentYear}/${this.currentMonth + 1}`);
      this.calendarData = await response.json();
      this.renderCalendar();
    } catch (error) {
      console.error('加载日历数据失败:', error);
    }
  }

  changeMonth(delta) {
    this.currentMonth += delta;
    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    } else if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }
    this.loadCalendarData();
  }

  renderCalendar() {
    const firstDay = new Date(this.currentYear, this.currentMonth, 1);
    const lastDay = new Date(this.currentYear, this.currentMonth + 1, 0);
    const firstDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    
    this.calendarTitle.textContent = `${this.currentYear}年${this.currentMonth + 1}月`;
    this.calendarGrid.innerHTML = '';
    
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    const prevMonthLastDay = new Date(this.currentYear, this.currentMonth, 0).getDate();
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      this.calendarGrid.appendChild(this.createDayElement(day, true));
    }
    
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${this.currentYear}-${String(this.currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === this.selectedDate;
      const dayData = this.calendarData[dateStr];
      
      this.calendarGrid.appendChild(this.createDayElement(day, false, isToday, isSelected, dayData, dateStr));
    }
    
    const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;
    const remainingCells = totalCells - firstDayOfWeek - daysInMonth;
    for (let day = 1; day <= remainingCells; day++) {
      this.calendarGrid.appendChild(this.createDayElement(day, true));
    }
  }

  createDayElement(day, isOtherMonth, isToday = false, isSelected = false, dayData = null, dateStr = null) {
    const div = document.createElement('div');
    div.className = 'calendar-day';
    
    if (isOtherMonth) div.classList.add('other-month');
    if (isToday) div.classList.add('today');
    if (isSelected) div.classList.add('selected');
    
    let dotsHtml = '';
    let countHtml = '';
    
    if (dayData && dayData.count > 0) {
      countHtml = `<span class="entry-count">${dayData.count}</span>`;
      
      const emotion = this.getEmotionInfo(dayData.dominantEmotion);
      dotsHtml = `
        <div class="day-dots">
          <span class="emotion-dot" style="background: ${emotion.color}"></span>
        </div>
      `;
    }
    
    div.innerHTML = `
      ${countHtml}
      <span class="day-number">${day}</span>
      ${dotsHtml}
    `;
    
    if (!isOtherMonth && dateStr) {
      div.addEventListener('click', () => this.selectDate(dateStr));
    }
    
    return div;
  }

  async selectDate(dateStr) {
    this.selectedDate = dateStr;
    this.renderCalendar();
    await this.loadDateEntries(dateStr);
  }

  async loadDateEntries(dateStr) {
    try {
      const response = await fetch(`/api/entries/date/${dateStr}`);
      const entries = await response.json();
      
      if (entries.length === 0) {
        this.calendarEntries.innerHTML = `
          <div class="entries-empty">${dateStr} 没有日记记录</div>
        `;
        return;
      }

      this.calendarEntries.innerHTML = `<h4 style="margin-bottom: 15px;">${dateStr} 的日记 (${entries.length}篇)</h4>`;
      entries.forEach(entry => {
        const card = this.createEntryCard(entry);
        this.calendarEntries.appendChild(card);
      });
    } catch (error) {
      console.error('加载日期日记失败:', error);
      this.calendarEntries.innerHTML = '<div class="entries-empty">加载失败</div>';
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new VoiceDiaryApp();
});
