import type { Difficulty, GameSnapshot, SudokuLang, SudokuStats } from './types'
import { DIFFICULTIES } from './engine'

const GAME_KEY = 'sudoku-playground:game:v1'
const STATS_KEY = 'sudoku-playground:stats:v1'
const LANG_KEY = 'sudoku-playground:lang:v1'
const PLAYED_KEY = 'sudoku-playground:played:v1'

export function createEmptyStats(): SudokuStats {
  return {
    easy: { completed: 0, bestTimeSec: null },
    medium: { completed: 0, bestTimeSec: null },
    hard: { completed: 0, bestTimeSec: null },
    expert: { completed: 0, bestTimeSec: null },
  }
}

export function loadSavedGame(): GameSnapshot | null {
  try {
    const raw = window.localStorage.getItem(GAME_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<GameSnapshot>
    if (
      !parsed
      || typeof parsed.puzzleId !== 'string'
      || !DIFFICULTIES.includes(parsed.difficulty as Difficulty)
      || !Array.isArray(parsed.puzzle) || parsed.puzzle.length !== 81
      || !Array.isArray(parsed.solution) || parsed.solution.length !== 81
      || !Array.isArray(parsed.board) || parsed.board.length !== 81
      || !Array.isArray(parsed.notes) || parsed.notes.length !== 81
    ) {
      return null
    }
    return {
      puzzleId: parsed.puzzleId,
      difficulty: parsed.difficulty as Difficulty,
      puzzle: parsed.puzzle.map((n) => (Number.isInteger(n) && n >= 0 && n <= 9 ? n : 0)),
      solution: parsed.solution.map((n) => (Number.isInteger(n) && n >= 1 && n <= 9 ? n : 1)),
      board: parsed.board.map((n) => (Number.isInteger(n) && n >= 0 && n <= 9 ? n : 0)),
      notes: parsed.notes.map((arr) =>
        Array.isArray(arr)
          ? Array.from(new Set(arr.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 9))).sort((a, b) => a - b)
          : [],
      ),
      mistakes: Number.isFinite(parsed.mistakes) ? Math.max(0, Number(parsed.mistakes)) : 0,
      hintsUsed: Number.isFinite(parsed.hintsUsed) ? Math.max(0, Number(parsed.hintsUsed)) : 0,
      elapsedSeconds: Number.isFinite(parsed.elapsedSeconds) ? Math.max(0, Number(parsed.elapsedSeconds)) : 0,
      completed: Boolean(parsed.completed),
      startedAt: Number.isFinite(parsed.startedAt) ? Number(parsed.startedAt) : Date.now(),
    }
  } catch (err) {
    console.warn('读取数独进度失败：', err)
    return null
  }
}

export function saveGame(snapshot: GameSnapshot): void {
  try {
    window.localStorage.setItem(GAME_KEY, JSON.stringify(snapshot))
  } catch (err) {
    console.warn('保存数独进度失败：', err)
  }
}

export function loadStats(): SudokuStats {
  const base = createEmptyStats()
  try {
    const raw = window.localStorage.getItem(STATS_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<Record<Difficulty, Partial<{ completed: number; bestTimeSec: number | null }>>>
    for (const diff of DIFFICULTIES) {
      const entry = parsed?.[diff]
      if (!entry) continue
      base[diff] = {
        completed: Number.isFinite(entry.completed) ? Math.max(0, Math.floor(Number(entry.completed))) : 0,
        bestTimeSec: Number.isFinite(entry.bestTimeSec) ? Math.max(0, Math.floor(Number(entry.bestTimeSec))) : null,
      }
    }
  } catch (err) {
    console.warn('读取数独战绩失败：', err)
  }
  return base
}

export function saveStats(stats: SudokuStats): void {
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch (err) {
    console.warn('保存数独战绩失败：', err)
  }
}

export function loadPlayedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(PLAYED_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function markPuzzlePlayed(puzzleId: string): void {
  try {
    const current = loadPlayedIds()
    if (current.includes(puzzleId)) return
    const next = [...current.slice(-200), puzzleId]
    window.localStorage.setItem(PLAYED_KEY, JSON.stringify(next))
  } catch {
    // 忽略存储配额异常
  }
}

export function loadLang(): SudokuLang {
  try {
    const saved = window.localStorage.getItem(LANG_KEY)
    if (saved === 'zh-CN' || saved === 'en') return saved
  } catch {
    // 忽略存储读取异常
  }
  return 'zh-CN'
}

export function saveLang(lang: SudokuLang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang)
  } catch {
    // 忽略存储异常
  }
}
