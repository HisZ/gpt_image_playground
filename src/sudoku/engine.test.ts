import { describe, expect, it } from 'vitest'
import {
  clearPeerNotes,
  countSolutions,
  DIFFICULTIES,
  findConflictIndices,
  formatDuration,
  generatePuzzle,
  getRemainingCounts,
  parseGrid,
  pickHintCell,
  solveSudoku,
  transformPuzzle,
} from './engine'
import { CURATED_PUZZLES } from './puzzles'

describe('sudoku engine & curated bank', () => {
  it('validates every curated puzzle has a unique solution', () => {
    const invalid: string[] = []
    for (const diff of DIFFICULTIES) {
      const bank = CURATED_PUZZLES[diff]
      expect(bank.length).toBeGreaterThanOrEqual(4)
      bank.forEach((raw, idx) => {
        const grid = parseGrid(raw)
        if (countSolutions(grid, 2) !== 1) {
          invalid.push(`${diff}[${idx}]`)
          return
        }
        const solved = solveSudoku(grid)
        expect(solved).not.toBeNull()
        expect(findConflictIndices(solved!)).toEqual(new Set())
      })
    }
    expect(invalid).toEqual([])
  })

  it('preserves unique solution under isomorphic transformation', () => {
    const base = parseGrid(CURATED_PUZZLES.easy[0])
    const baseSol = solveSudoku(base)!
    const transformed = transformPuzzle(base, baseSol)
    expect(countSolutions(transformed.puzzle, 2)).toBe(1)
    expect(solveSudoku(transformed.puzzle)).toEqual(transformed.solution)
  })

  it('generates valid unique-solution puzzles across difficulties', () => {
    for (const diff of ['easy', 'medium'] as const) {
      const generated = generatePuzzle(diff)
      expect(generated.puzzle).toHaveLength(81)
      expect(generated.solution).toHaveLength(81)
      expect(countSolutions(generated.puzzle, 2)).toBe(1)
      expect(solveSudoku(generated.puzzle)).toEqual(generated.solution)
    }
  })

  it('clears peer notes and computes remaining counts and hints', () => {
    const base = parseGrid(CURATED_PUZZLES.easy[0])
    const sol = solveSudoku(base)!
    const remaining = getRemainingCounts(base, sol)
    expect(Object.values(remaining).reduce((a, b) => a + b, 0)).toBe(base.filter((n) => n === 0).length)

    const notes = Array.from({ length: 81 }, () => [1, 2, 3])
    const nextNotes = clearPeerNotes(notes, 0, 2)
    expect(nextNotes[0]).toEqual([])
    expect(nextNotes[1]).toEqual([1, 3])
    expect(nextNotes[9]).toEqual([1, 3])
    expect(nextNotes[10]).toEqual([1, 3])
    expect(nextNotes[80]).toEqual([1, 2, 3])

    const hintIdx = pickHintCell(base, sol, null)
    expect(hintIdx).not.toBeNull()
    expect(base[hintIdx!]).toBe(0)
  })

  it('formats durations cleanly', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(75)).toBe('01:15')
    expect(formatDuration(3665)).toBe('1:01:05')
  })
})
