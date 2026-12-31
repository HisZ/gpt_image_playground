export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

export type SudokuLang = 'zh-CN' | 'en'

export interface PuzzleData {
  id: string
  difficulty: Difficulty
  /** 81 格题面，0 表示空格 */
  puzzle: number[]
  /** 81 格唯一解 */
  solution: number[]
}

export interface HistoryEntry {
  board: number[]
  notes: number[][]
  mistakes: number
}

export interface GameSnapshot {
  puzzleId: string
  difficulty: Difficulty
  puzzle: number[]
  solution: number[]
  board: number[]
  notes: number[][]
  mistakes: number
  hintsUsed: number
  elapsedSeconds: number
  completed: boolean
  startedAt: number
}

export interface DifficultyStats {
  completed: number
  bestTimeSec: number | null
}

export type SudokuStats = Record<Difficulty, DifficultyStats>
