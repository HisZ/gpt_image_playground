import type { Difficulty, SudokuLang } from './types'

export interface SudokuMessages {
  title: string
  subtitle: string
  difficulty: Record<Difficulty, string>
  mistakes: string
  time: string
  pause: string
  resume: string
  pausedTitle: string
  pausedHint: string
  undo: string
  erase: string
  notes: string
  notesOn: string
  notesOff: string
  hint: string
  newGame: string
  restart: string
  stats: string
  statsTitle: string
  completedCount: string
  bestTime: string
  noRecord: string
  close: string
  victoryTitle: string
  victorySubtitle: string
  newRecord: string
  playAgain: string
  hintsUsed: string
  shortcuts: string
  langToggle: string
  boardLabel: string
  cellLabel: (row: number, col: number, value: number) => string
}

export const SUDOKU_MESSAGES: Record<SudokuLang, SudokuMessages> = {
  'zh-CN': {
    title: '数独',
    subtitle: '纯白极简 · 多级难度题库',
    difficulty: {
      easy: '简单',
      medium: '中等',
      hard: '困难',
      expert: '专家',
    },
    mistakes: '失误',
    time: '用时',
    pause: '暂停',
    resume: '继续',
    pausedTitle: '已暂停',
    pausedHint: '点击继续或按空格恢复对局',
    undo: '撤销',
    erase: '擦除',
    notes: '笔记',
    notesOn: '开',
    notesOff: '关',
    hint: '提示',
    newGame: '新开一局',
    restart: '重置本题',
    stats: '战绩',
    statsTitle: '本地战绩',
    completedCount: '通关次数',
    bestTime: '最佳用时',
    noRecord: '暂无',
    close: '关闭',
    victoryTitle: '恭喜通关',
    victorySubtitle: '盘面已全部正确完成',
    newRecord: '新纪录',
    playAgain: '再来一局',
    hintsUsed: '提示',
    shortcuts: '方向键移动 · 1-9 填数 · N 笔记 · Z 撤销 · 空格暂停',
    langToggle: 'EN',
    boardLabel: '数独 9×9 棋盘',
    cellLabel: (row, col, value) => `第 ${row} 行第 ${col} 列${value ? `，数字 ${value}` : '，空格'}`,
  },
  en: {
    title: 'Sudoku',
    subtitle: 'Minimal · Multi-level puzzles',
    difficulty: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      expert: 'Expert',
    },
    mistakes: 'Mistakes',
    time: 'Time',
    pause: 'Pause',
    resume: 'Resume',
    pausedTitle: 'Paused',
    pausedHint: 'Click resume or press Space to continue',
    undo: 'Undo',
    erase: 'Erase',
    notes: 'Notes',
    notesOn: 'ON',
    notesOff: 'OFF',
    hint: 'Hint',
    newGame: 'New Game',
    restart: 'Restart',
    stats: 'Stats',
    statsTitle: 'Local Statistics',
    completedCount: 'Solved',
    bestTime: 'Best Time',
    noRecord: '—',
    close: 'Close',
    victoryTitle: 'Puzzle Solved',
    victorySubtitle: 'Every cell is in its right place',
    newRecord: 'New Best',
    playAgain: 'Play Again',
    hintsUsed: 'Hints',
    shortcuts: 'Arrows to move · 1-9 to fill · N notes · Z undo · Space pause',
    langToggle: '中文',
    boardLabel: 'Sudoku 9 by 9 board',
    cellLabel: (row, col, value) => `Row ${row}, Column ${col}${value ? `, value ${value}` : ', empty'}`,
  },
}
