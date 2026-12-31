import type { Difficulty, PuzzleData } from './types'

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert']

/** 各难度目标保留的已知数字个数区间 */
export const CLUE_RANGES: Record<Difficulty, [number, number]> = {
  easy: [38, 43],
  medium: [31, 35],
  hard: [26, 30],
  expert: [22, 25],
}

export function parseGrid(raw: string): number[] {
  const cleaned = raw.replace(/[^0-9.]/g, '')
  if (cleaned.length !== 81) throw new Error(`数独盘面长度无效：${cleaned.length}`)
  return Array.from(cleaned, (ch) => (ch === '.' ? 0 : Number(ch)))
}

export function gridToString(grid: number[]): string {
  return grid.map((n) => (n >= 1 && n <= 9 ? String(n) : '0')).join('')
}

export function getRow(idx: number): number {
  return Math.floor(idx / 9)
}

export function getCol(idx: number): number {
  return idx % 9
}

export function getBox(idx: number): number {
  return Math.floor(getRow(idx) / 3) * 3 + Math.floor(getCol(idx) / 3)
}

/** 返回与指定格同行、同列或同宫的所有格子索引（不含自身） */
export function getPeers(idx: number): number[] {
  const row = getRow(idx)
  const col = getCol(idx)
  const boxRow = Math.floor(row / 3) * 3
  const boxCol = Math.floor(col / 3) * 3
  const peers = new Set<number>()

  for (let i = 0; i < 9; i++) {
    peers.add(row * 9 + i)
    peers.add(i * 9 + col)
    peers.add((boxRow + Math.floor(i / 3)) * 9 + (boxCol + (i % 3)))
  }
  peers.delete(idx)
  return Array.from(peers)
}

const PEER_TABLE: number[][] = Array.from({ length: 81 }, (_, idx) => getPeers(idx))

export function getPeerIndices(idx: number): number[] {
  return PEER_TABLE[idx]
}

/** 检查在 idx 位置放置 num 是否与同行、同列或同宫已有数字冲突 */
export function isPlacementValid(grid: number[], idx: number, num: number): boolean {
  const peers = PEER_TABLE[idx]
  for (let i = 0; i < peers.length; i++) {
    if (grid[peers[i]] === num) return false
  }
  return true
}

/** 找出盘面上所有存在显性行列宫冲突的格子索引 */
export function findConflictIndices(grid: number[]): Set<number> {
  const conflicts = new Set<number>()
  for (let idx = 0; idx < 81; idx++) {
    const val = grid[idx]
    if (val === 0) continue
    const peers = PEER_TABLE[idx]
    for (let i = 0; i < peers.length; i++) {
      if (grid[peers[i]] === val) {
        conflicts.add(idx)
        conflicts.add(peers[i])
      }
    }
  }
  return conflicts
}

function getCandidates(grid: number[], idx: number): number[] {
  let mask = 0
  const peers = PEER_TABLE[idx]
  for (let i = 0; i < peers.length; i++) {
    const v = grid[peers[i]]
    if (v !== 0) mask |= 1 << v
  }
  const result: number[] = []
  for (let num = 1; num <= 9; num++) {
    if ((mask & (1 << num)) === 0) result.push(num)
  }
  return result
}

const ALL_DIGITS_MASK = 0x3fe // bits 1..9

function popcount(mask: number): number {
  let m = mask
  let count = 0
  while (m) {
    m &= m - 1
    count++
  }
  return count
}

function initBitmasks(grid: number[]) {
  const rowMask = new Int32Array(9)
  const colMask = new Int32Array(9)
  const boxMask = new Int32Array(9)
  const empties: number[] = []

  for (let idx = 0; idx < 81; idx++) {
    const val = grid[idx]
    if (val === 0) {
      empties.push(idx)
      continue
    }
    if (val < 1 || val > 9) return null
    const bit = 1 << val
    const r = getRow(idx)
    const c = getCol(idx)
    const b = getBox(idx)
    if ((rowMask[r] | colMask[c] | boxMask[b]) & bit) return null
    rowMask[r] |= bit
    colMask[c] |= bit
    boxMask[b] |= bit
  }

  return { rowMask, colMask, boxMask, empties }
}

/** 求解数独，返回解盘面；无解返回 null */
export function solveSudoku(grid: number[], randomize = false): number[] | null {
  if (grid.length !== 81) return null
  const state = initBitmasks(grid)
  if (!state) return null

  const { rowMask, colMask, boxMask, empties } = state
  const work = grid.slice()
  const totalEmpty = empties.length

  function backtrack(depth: number): boolean {
    if (depth === totalEmpty) return true

    let bestPos = depth
    let bestMask = 0
    let bestCount = 10

    for (let i = depth; i < totalEmpty; i++) {
      const idx = empties[i]
      const r = getRow(idx)
      const c = getCol(idx)
      const b = getBox(idx)
      const mask = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b])
      if (mask === 0) return false
      const cnt = popcount(mask)
      if (cnt < bestCount) {
        bestCount = cnt
        bestMask = mask
        bestPos = i
        if (cnt === 1) break
      }
    }

    const idx = empties[bestPos]
    empties[bestPos] = empties[depth]
    empties[depth] = idx

    const r = getRow(idx)
    const c = getCol(idx)
    const b = getBox(idx)

    if (randomize) {
      const nums: number[] = []
      for (let num = 1; num <= 9; num++) {
        if (bestMask & (1 << num)) nums.push(num)
      }
      const order = shuffle(nums)
      for (let i = 0; i < order.length; i++) {
        const num = order[i]
        const bit = 1 << num
        work[idx] = num
        rowMask[r] |= bit
        colMask[c] |= bit
        boxMask[b] |= bit
        if (backtrack(depth + 1)) return true
        rowMask[r] ^= bit
        colMask[c] ^= bit
        boxMask[b] ^= bit
      }
    } else {
      let mask = bestMask
      while (mask) {
        const bit = mask & -mask
        mask ^= bit
        const num = 31 - Math.clz32(bit)
        work[idx] = num
        rowMask[r] |= bit
        colMask[c] |= bit
        boxMask[b] |= bit
        if (backtrack(depth + 1)) return true
        rowMask[r] ^= bit
        colMask[c] ^= bit
        boxMask[b] ^= bit
      }
    }

    work[idx] = 0
    empties[depth] = empties[bestPos]
    empties[bestPos] = idx
    return false
  }

  return backtrack(0) ? work : null
}

/** 统计解的个数，达到 limit 时提前停止（用于校验唯一解） */
export function countSolutions(grid: number[], limit = 2): number {
  if (grid.length !== 81) return 0
  const state = initBitmasks(grid)
  if (!state) return 0

  const { rowMask, colMask, boxMask, empties } = state
  const totalEmpty = empties.length
  let count = 0

  function backtrack(depth: number) {
    if (count >= limit) return
    if (depth === totalEmpty) {
      count++
      return
    }

    let bestPos = depth
    let bestMask = 0
    let bestCount = 10

    for (let i = depth; i < totalEmpty; i++) {
      const idx = empties[i]
      const r = getRow(idx)
      const c = getCol(idx)
      const b = getBox(idx)
      const mask = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b])
      if (mask === 0) return
      const cnt = popcount(mask)
      if (cnt < bestCount) {
        bestCount = cnt
        bestMask = mask
        bestPos = i
        if (cnt === 1) break
      }
    }

    const idx = empties[bestPos]
    empties[bestPos] = empties[depth]
    empties[depth] = idx

    const r = getRow(idx)
    const c = getCol(idx)
    const b = getBox(idx)

    let mask = bestMask
    while (mask && count < limit) {
      const bit = mask & -mask
      mask ^= bit
      rowMask[r] |= bit
      colMask[c] |= bit
      boxMask[b] |= bit
      backtrack(depth + 1)
      rowMask[r] ^= bit
      colMask[c] ^= bit
      boxMask[b] ^= bit
    }

    empties[depth] = empties[bestPos]
    empties[bestPos] = idx
  }

  backtrack(0)
  return count
}

function shuffle<T>(items: T[]): T[] {
  const arr = items.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/** 对已有题面做保持难度不变的等价变换（数字置换、行带/列带重排、转置） */
export function transformPuzzle(puzzle: number[], solution: number[]): { puzzle: number[]; solution: number[] } {
  const digitMap = [0, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])]
  const rowBands = shuffle([0, 1, 2])
  const colBands = shuffle([0, 1, 2])
  const rowOrder = rowBands.flatMap((band) => shuffle([0, 1, 2]).map((r) => band * 3 + r))
  const colOrder = colBands.flatMap((band) => shuffle([0, 1, 2]).map((c) => band * 3 + c))
  const transpose = Math.random() < 0.5

  const nextPuzzle = new Array<number>(81)
  const nextSolution = new Array<number>(81)

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const srcR = transpose ? colOrder[c] : rowOrder[r]
      const srcC = transpose ? rowOrder[r] : colOrder[c]
      const srcIdx = srcR * 9 + srcC
      const dstIdx = r * 9 + c
      nextPuzzle[dstIdx] = digitMap[puzzle[srcIdx]]
      nextSolution[dstIdx] = digitMap[solution[srcIdx]]
    }
  }

  return { puzzle: nextPuzzle, solution: nextSolution }
}

/** 实时生成指定难度的唯一解数独 */
export function generatePuzzle(difficulty: Difficulty): PuzzleData {
  const [minClues, maxClues] = CLUE_RANGES[difficulty]
  const targetClues = minClues + Math.floor(Math.random() * (maxClues - minClues + 1))
  const empty = new Array<number>(81).fill(0)
  const solution = solveSudoku(empty, true)
  if (!solution) throw new Error('生成完整数独终盘失败')

  const puzzle = solution.slice()
  const positions = shuffle(Array.from({ length: 81 }, (_, i) => i))
  let clues = 81

  for (let i = 0; i < positions.length && clues > targetClues; i++) {
    const idx = positions[i]
    const backup = puzzle[idx]
    puzzle[idx] = 0
    if (countSolutions(puzzle, 2) === 1) {
      clues--
    } else {
      puzzle[idx] = backup
    }
  }

  return {
    id: `gen-${difficulty}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    difficulty,
    puzzle,
    solution,
  }
}

/** 为提示功能挑选最合适的格子：优先当前选中的未填/填错格，其次候选最少的空格 */
export function pickHintCell(board: number[], solution: number[], selectedIdx: number | null): number | null {
  if (selectedIdx !== null && board[selectedIdx] !== solution[selectedIdx]) {
    return selectedIdx
  }

  let bestIdx: number | null = null
  let bestCount = 10

  for (let idx = 0; idx < 81; idx++) {
    if (board[idx] === solution[idx]) continue
    const candidates = getCandidates(board, idx)
    const count = candidates.length || 1
    if (count < bestCount) {
      bestCount = count
      bestIdx = idx
      if (count === 1) break
    }
  }

  return bestIdx
}

/** 统计 1-9 每个数字在当前盘面上还差多少个才填满（仅计入正确数字） */
export function getRemainingCounts(board: number[], solution: number[]): Record<number, number> {
  const counts: Record<number, number> = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 }
  for (let idx = 0; idx < 81; idx++) {
    const val = board[idx]
    if (val >= 1 && val <= 9 && val === solution[idx]) {
      counts[val] = Math.max(0, counts[val] - 1)
    }
  }
  return counts
}

export function isBoardSolved(board: number[], solution: number[]): boolean {
  for (let idx = 0; idx < 81; idx++) {
    if (board[idx] !== solution[idx]) return false
  }
  return true
}

/** 填入数字后清除同行、同列、同宫对应候选数 */
export function clearPeerNotes(notes: number[][], idx: number, num: number): number[][] {
  const peers = new Set(PEER_TABLE[idx])
  return notes.map((cellNotes, i) => {
    if (i === idx) return []
    if (!peers.has(i) || !cellNotes.includes(num)) return cellNotes
    return cellNotes.filter((n) => n !== num)
  })
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  const mm = String(mins).padStart(2, '0')
  const ss = String(secs).padStart(2, '0')
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}
