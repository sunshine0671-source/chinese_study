class Store {
  constructor() {
    this.INCORRECT_WORDS_KEY = 'chinese_incorrect_words';
    this.ALARM_TIME_KEY = 'chinese_alarm_time';
  }

  getIncorrectWords() {
    const data = localStorage.getItem(this.INCORRECT_WORDS_KEY);
    return data ? JSON.parse(data) : [];
  }

  addIncorrectWord(word) {
    let words = this.getIncorrectWords();
    // Check if word already exists to avoid duplicates
    if (!words.some(w => w.id === word.id)) {
      words.push(word);
      localStorage.setItem(this.INCORRECT_WORDS_KEY, JSON.stringify(words));
    }
  }

  removeIncorrectWord(wordId) {
    let words = this.getIncorrectWords();
    words = words.filter(w => w.id !== wordId);
    localStorage.setItem(this.INCORRECT_WORDS_KEY, JSON.stringify(words));
  }

  getAlarmTime() {
    return localStorage.getItem(this.ALARM_TIME_KEY) || '';
  }

  setAlarmTime(timeString) {
    if (timeString) {
      localStorage.setItem(this.ALARM_TIME_KEY, timeString);
    } else {
      localStorage.removeItem(this.ALARM_TIME_KEY);
    }
  }
}

const store = new Store();
