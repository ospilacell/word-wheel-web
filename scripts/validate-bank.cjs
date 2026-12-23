const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('bank-soal.js', 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox, { timeout: 1000 });
const bank = sandbox.window.WW_QUESTION_BANK;
if (!bank || bank.schemaVersion !== 1 || !Array.isArray(bank.levels)) throw new Error('Invalid question bank schema');
if (bank.levels.length !== 200) throw new Error('Expected 200 levels; found ' + bank.levels.length);
const ids = new Set();
const globalAnswers = new Map();
let totalAnswerSlots = 0;
for (const [index, level] of bank.levels.entries()) {
  const label = 'Level ' + (index + 1);
  if (!level.id || ids.has(level.id)) throw new Error(label + ': missing or duplicate id');
  ids.add(level.id);
  if (!level.category || !level.difficulty) throw new Error(label + ': category/difficulty missing');
  const expectedDifficulty = level.level <= 50 ? 'Mudah' : level.level <= 100 ? 'Sedang' : 'Sulit';
  if (level.difficulty !== expectedDifficulty) throw new Error(label + ': expected ' + expectedDifficulty + ', got ' + level.difficulty);
  if (level.level !== index + 1) throw new Error(label + ': level numbering is not sequential');
  if (!Array.isArray(level.letters) || !level.letters.length || !Array.isArray(level.words) || !level.words.length) throw new Error(label + ': letters/words missing');
  if (!Number.isInteger(level.rows) || !Number.isInteger(level.cols) || level.rows < 1 || level.cols < 1) throw new Error(label + ': invalid board size');
  if (level.letters.length > 8) throw new Error(label + ': wheel exceeds 8 letters');
  const pool = {};
  for (const ch of level.letters) {
    if (!/^[A-Z]$/.test(ch)) throw new Error(label + ': invalid wheel letter ' + ch);
    pool[ch] = (pool[ch] || 0) + 1;
  }
  const cells = new Map();
  for (const word of level.words) {
    totalAnswerSlots++;
    const normalizedAnswer = word.w.trim().toUpperCase();
    if (globalAnswers.has(normalizedAnswer)) {
      throw new Error(label + ': duplicate answer "' + normalizedAnswer + '" also appears in Level ' + globalAnswers.get(normalizedAnswer));
    }
    globalAnswers.set(normalizedAnswer, index + 1);
    if (!/^[A-Z]+$/.test(word.w) || !['h','v'].includes(word.d) || !Number.isInteger(word.r) || !Number.isInteger(word.c)) throw new Error(label + ': malformed word');
    if (word.r < 0 || word.c < 0 || word.r + (word.d === 'v' ? word.w.length : 1) > level.rows || word.c + (word.d === 'h' ? word.w.length : 1) > level.cols) throw new Error(label + ': word outside board: ' + word.w);
    const need = {};
    for (const ch of word.w) need[ch] = (need[ch] || 0) + 1;
    for (const [ch, count] of Object.entries(need)) if (count > (pool[ch] || 0)) throw new Error(label + ': wheel letters insufficient for ' + word.w);
    [...word.w].forEach((ch, offset) => {
      const row = word.r + (word.d === 'v' ? offset : 0);
      const col = word.c + (word.d === 'h' ? offset : 0);
      const key = row + ',' + col;
      if (cells.has(key) && cells.get(key) !== ch) throw new Error(label + ': crossing mismatch at ' + key);
      cells.set(key, ch);
    });
  }
}
if (totalAnswerSlots !== 600) throw new Error('Expected exactly 600 unique answers; found ' + totalAnswerSlots);
for (const [index, level] of bank.levels.entries()) {
  if (level.words.length !== 3) throw new Error('Level ' + (index + 1) + ': expected exactly 3 answers; found ' + level.words.length);
}
console.log('Question bank OK: ' + bank.levels.length + ' levels and exactly ' + totalAnswerSlots + ' globally unique answers validated.');
