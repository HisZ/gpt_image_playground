import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Difficulty, GameSnapshot, HistoryEntry, SudokuLang, SudokuStats } from './types'
import {
  clearPeerNotes,
  DIFFICULTIES,
  findConflictIndices,
  formatDuration,
  getBox,
  getCol,
  getRemainingCounts,
  getRow,
  isBoardSolved,
  pickHintCell,
} from './engine'
import { SUDOKU_MESSAGES } from './i18n'
import { createNextPuzzle } from './puzzles'
import {
  loadLang,
  loadPlayedIds,
  loadSavedGame,
  loadStats,
  markPuzzlePlayed,
  saveGame,
  saveLang,
  saveStats,
} from './storage'

function createEmptyNotes(): number[][] {
  return Array.from({ length: 81 }, () => [])
}

function createFreshGame(difficulty: Difficulty): GameSnapshot {
  const playedIds = loadPlayedIds()
  const data = createNextPuzzle(difficulty, playedIds)
  return {
    puzzleId: data.id,
    difficulty: data.difficulty,
    puzzle: data.puzzle,
    solution: data.solution,
    board: data.puzzle.slice(),
    notes: createEmptyNotes(),
    mistakes: 0,
    hintsUsed: 0,
    elapsedSeconds: 0,
    completed: false,
    startedAt: Date.now(),
  }
}

function UndoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
    </svg>
  )
}

function EraseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  )
}

function HintIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  )
}

function PlayIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M7.5 5.25a1 1 0 0 1 1.5-.86l10.5 6.75a1 1 0 0 1 0 1.72L9 19.61a1 1 0 0 1-1.5-.86V5.25Z" />
    </svg>
  )
}

function StatsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h16" />
      <path d="M7 20v-7" />
      <path d="M12 20V8" />
      <path d="M17 20v-4" />
    </svg>
  )
}

function BrandGridIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 text-slate-900" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M9 3v18" />
      <path d="M15 3v18" />
      <path d="M3 9h18" />
      <path d="M3 15h18" />
    </svg>
  )
}

export default function SudokuApp() {
  const [lang, setLang] = useState<SudokuLang>(() => loadLang())
  const [game, setGame] = useState<GameSnapshot>(() => loadSavedGame() ?? createFreshGame('easy'))
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [notesMode, setNotesMode] = useState(false)
  const [paused, setPaused] = useState(false)
  const [stats, setStats] = useState<SudokuStats>(() => loadStats())
  const [showStats, setShowStats] = useState(false)
  const [isNewRecord, setIsNewRecord] = useState(false)

  const msg = SUDOKU_MESSAGES[lang]

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = lang === 'zh-CN' ? '数独 · 在线数独游戏' : 'Sudoku · Online Puzzle'
    saveLang(lang)
  }, [lang])

  useEffect(() => {
    saveGame(game)
  }, [game])

  // 仅在页面可见且未暂停、未通关时计时
  useEffect(() => {
    if (paused || game.completed || showStats) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      setGame((prev) => (prev.completed ? prev : { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [paused, game.completed, showStats])

  const conflicts = useMemo(() => findConflictIndices(game.board), [game.board])
  const remainingCounts = useMemo(() => getRemainingCounts(game.board, game.solution), [game.board, game.solution])

  const selectedValue = selectedIdx !== null ? game.board[selectedIdx] : 0
  const selectedRow = selectedIdx !== null ? getRow(selectedIdx) : -1
  const selectedCol = selectedIdx !== null ? getCol(selectedIdx) : -1
  const selectedBox = selectedIdx !== null ? getBox(selectedIdx) : -1

  const totalSolved = useMemo(
    () => DIFFICULTIES.reduce((sum, diff) => sum + stats[diff].completed, 0),
    [stats],
  )

  const startNewGame = useCallback((difficulty: Difficulty) => {
    const fresh = createFreshGame(difficulty)
    setGame(fresh)
    setHistory([])
    setSelectedIdx(null)
    setNotesMode(false)
    setPaused(false)
    setIsNewRecord(false)
  }, [])

  const restartCurrentGame = useCallback(() => {
    setGame((prev) => ({
      ...prev,
      board: prev.puzzle.slice(),
      notes: createEmptyNotes(),
      mistakes: 0,
      hintsUsed: 0,
      elapsedSeconds: 0,
      completed: false,
      startedAt: Date.now(),
    }))
    setHistory([])
    setPaused(false)
    setIsNewRecord(false)
  }, [])

  const recordVictory = useCallback((difficulty: Difficulty, puzzleId: string, elapsedSeconds: number) => {
    markPuzzlePlayed(puzzleId)
    setStats((prev) => {
      const current = prev[difficulty]
      const beatBest = current.bestTimeSec === null || elapsedSeconds < current.bestTimeSec
      setIsNewRecord(beatBest)
      const next: SudokuStats = {
        ...prev,
        [difficulty]: {
          completed: current.completed + 1,
          bestTimeSec: beatBest ? elapsedSeconds : current.bestTimeSec,
        },
      }
      saveStats(next)
      return next
    })
  }, [])

  const applyNumber = useCallback((num: number) => {
    if (paused || game.completed || selectedIdx === null) return
    if (game.puzzle[selectedIdx] !== 0) return

    if (notesMode) {
      if (game.board[selectedIdx] !== 0) return
      const currentNotes = game.notes[selectedIdx]
      const nextCellNotes = currentNotes.includes(num)
        ? currentNotes.filter((n) => n !== num)
        : [...currentNotes, num].sort((a, b) => a - b)

      setHistory((prev) => [...prev.slice(-99), { board: game.board, notes: game.notes, mistakes: game.mistakes }])
      setGame((prev) => ({
        ...prev,
        notes: prev.notes.map((arr, idx) => (idx === selectedIdx ? nextCellNotes : arr)),
      }))
      return
    }

    if (game.board[selectedIdx] === num) return

    const nextBoard = game.board.slice()
    nextBoard[selectedIdx] = num
    const isCorrect = num === game.solution[selectedIdx]
    const nextMistakes = isCorrect ? game.mistakes : game.mistakes + 1
    const nextNotes = isCorrect
      ? clearPeerNotes(game.notes, selectedIdx, num)
      : game.notes.map((arr, idx) => (idx === selectedIdx ? [] : arr))
    const solved = isBoardSolved(nextBoard, game.solution)

    setHistory((prev) => [...prev.slice(-99), { board: game.board, notes: game.notes, mistakes: game.mistakes }])
    setGame((prev) => ({
      ...prev,
      board: nextBoard,
      notes: nextNotes,
      mistakes: nextMistakes,
      completed: solved,
    }))

    if (solved) {
      recordVictory(game.difficulty, game.puzzleId, game.elapsedSeconds)
    }
  }, [paused, game, selectedIdx, notesMode, recordVictory])

  const handleErase = useCallback(() => {
    if (paused || game.completed || selectedIdx === null) return
    if (game.puzzle[selectedIdx] !== 0) return
    if (game.board[selectedIdx] === 0 && game.notes[selectedIdx].length === 0) return

    setHistory((prev) => [...prev.slice(-99), { board: game.board, notes: game.notes, mistakes: game.mistakes }])
    setGame((prev) => {
      const nextBoard = prev.board.slice()
      nextBoard[selectedIdx] = 0
      return {
        ...prev,
        board: nextBoard,
        notes: prev.notes.map((arr, idx) => (idx === selectedIdx ? [] : arr)),
      }
    })
  }, [paused, game, selectedIdx])

  const handleUndo = useCallback(() => {
    if (paused || game.completed || history.length === 0) return
    const last = history[history.length - 1]
    setHistory((prev) => prev.slice(0, -1))
    setGame((prev) => ({
      ...prev,
      board: last.board,
      notes: last.notes,
      mistakes: last.mistakes,
    }))
  }, [paused, game.completed, history])

  const handleHint = useCallback(() => {
    if (paused || game.completed) return
    const targetIdx = pickHintCell(game.board, game.solution, selectedIdx)
    if (targetIdx === null) return

    const correctNum = game.solution[targetIdx]
    const nextBoard = game.board.slice()
    nextBoard[targetIdx] = correctNum
    const nextNotes = clearPeerNotes(game.notes, targetIdx, correctNum)
    const solved = isBoardSolved(nextBoard, game.solution)

    setSelectedIdx(targetIdx)
    setHistory((prev) => [...prev.slice(-99), { board: game.board, notes: game.notes, mistakes: game.mistakes }])
    setGame((prev) => ({
      ...prev,
      board: nextBoard,
      notes: nextNotes,
      hintsUsed: prev.hintsUsed + 1,
      completed: solved,
    }))

    if (solved) {
      recordVictory(game.difficulty, game.puzzleId, game.elapsedSeconds)
    }
  }, [paused, game, selectedIdx, recordVictory])

  // 键盘操作支持
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (showStats) {
        if (e.key === 'Escape') setShowStats(false)
        return
      }

      if (e.key === ' ' || e.key.toLowerCase() === 'p') {
        if (!game.completed) {
          e.preventDefault()
          setPaused((prev) => !prev)
        }
        return
      }

      if (paused || game.completed) return

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        handleUndo()
        return
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault()
        applyNumber(Number(e.key))
        return
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault()
        handleErase()
        return
      }

      const lower = e.key.toLowerCase()
      if (lower === 'n') {
        e.preventDefault()
        setNotesMode((prev) => !prev)
        return
      }

      if (lower === 'z') {
        e.preventDefault()
        handleUndo()
        return
      }

      if (lower === 'h') {
        e.preventDefault()
        handleHint()
        return
      }

      const moveMap: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
        w: [-1, 0],
        s: [1, 0],
        a: [0, -1],
        d: [0, 1],
      }

      const delta = moveMap[e.key] ?? moveMap[lower]
      if (!delta) return

      e.preventDefault()
      setSelectedIdx((prev) => {
        if (prev === null) return 0
        const nextRow = (getRow(prev) + delta[0] + 9) % 9
        const nextCol = (getCol(prev) + delta[1] + 9) % 9
        return nextRow * 9 + nextCol
      })
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showStats, paused, game.completed, applyNumber, handleErase, handleUndo, handleHint])

  return (
    <div className="min-h-svh bg-white text-slate-900 selection:bg-blue-100">
      <header className="border-b border-slate-100 bg-white/95 backdrop-blur-sm sticky top-0 z-20">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandGridIcon />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900 leading-tight">{msg.title}</h1>
              <p className="hidden text-xs text-slate-400 sm:block">{msg.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowStats(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <StatsIcon />
              <span>{msg.stats}</span>
              {totalSolved > 0 && (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-700">
                  {totalSolved}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'zh-CN' ? 'en' : 'zh-CN'))}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              {msg.langToggle}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
        {/* 难度分段切换 */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Difficulty"
            className="inline-flex rounded-full border border-slate-200/80 bg-slate-50/80 p-1"
          >
            {DIFFICULTIES.map((diff) => {
              const active = game.difficulty === diff
              return (
                <button
                  key={diff}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => startNewGame(diff)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:px-4 sm:text-sm ${
                    active
                      ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-200/70'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {msg.difficulty[diff]}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-4 text-sm text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">{msg.mistakes}</span>
              <span className={`font-medium tabular-nums ${game.mistakes > 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                {game.mistakes}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">{msg.time}</span>
              <span className="min-w-[3.2rem] font-medium tabular-nums text-slate-800">
                {formatDuration(game.elapsedSeconds)}
              </span>
              <button
                type="button"
                disabled={game.completed}
                onClick={() => setPaused((prev) => !prev)}
                aria-label={paused ? msg.resume : msg.pause}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40"
              >
                {paused ? <PlayIcon className="h-3.5 w-3.5" /> : <PauseIcon />}
              </button>
            </div>
          </div>
        </div>

        {/* 主体区域：左棋盘，右控制面板 */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,520px)_280px] lg:gap-8">
          {/* 9×9 纯白棋盘 */}
          <div className="relative mx-auto w-full max-w-[520px]">
            <div
              role="grid"
              aria-label={msg.boardLabel}
              className="grid aspect-square w-full grid-cols-9 grid-rows-9 overflow-hidden rounded-2xl border-2 border-slate-800 bg-white shadow-[0_10px_32px_rgba(15,23,42,0.06)]"
            >
              {game.board.map((val, idx) => {
                const row = getRow(idx)
                const col = getCol(idx)
                const box = getBox(idx)
                const isGiven = game.puzzle[idx] !== 0
                const isSelected = selectedIdx === idx
                const isPeer = selectedIdx !== null && !isSelected && (row === selectedRow || col === selectedCol || box === selectedBox)
                const isSameNumber = selectedValue !== 0 && val === selectedValue && !isSelected
                const isWrong = val !== 0 && !isGiven && (val !== game.solution[idx] || conflicts.has(idx))
                const isGivenConflict = isGiven && conflicts.has(idx)
                const cellNotes = game.notes[idx]

                const borderRight = col === 8
                  ? ''
                  : col === 2 || col === 5
                    ? 'border-r-2 border-r-slate-700/80'
                    : 'border-r border-r-slate-200'
                const borderBottom = row === 8
                  ? ''
                  : row === 2 || row === 5
                    ? 'border-b-2 border-b-slate-700/80'
                    : 'border-b border-b-slate-200'

                const bgClass = isSelected
                  ? isWrong ? 'bg-rose-100/90' : 'bg-blue-100/90'
                  : isWrong || isGivenConflict
                    ? 'bg-rose-50/90'
                    : isSameNumber
                      ? 'bg-blue-50/95'
                      : isPeer
                        ? 'bg-slate-100/75'
                        : 'bg-white hover:bg-slate-50/80'

                const textClass = isWrong
                  ? 'text-rose-600 font-semibold'
                  : isGiven
                    ? isGivenConflict ? 'text-rose-700 font-semibold' : 'text-slate-900 font-semibold'
                    : 'text-blue-600 font-medium'

                return (
                  <button
                    key={idx}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    aria-label={msg.cellLabel(row + 1, col + 1, val)}
                    onClick={() => setSelectedIdx(idx)}
                    className={`relative flex items-center justify-center select-none transition-colors focus:outline-none ${borderRight} ${borderBottom} ${bgClass} ${
                      isSelected ? 'ring-2 ring-inset ring-blue-500/70 z-10' : ''
                    }`}
                  >
                    {val !== 0 ? (
                      <span className={`text-xl sm:text-2xl md:text-[26px] leading-none tabular-nums ${textClass}`}>
                        {val}
                      </span>
                    ) : cellNotes.length > 0 ? (
                      <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-0.5 sm:p-1">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                          const hasNote = cellNotes.includes(n)
                          const highlightNote = hasNote && selectedValue === n
                          return (
                            <span
                              key={n}
                              className={`flex items-center justify-center text-[9px] sm:text-[11px] leading-none tabular-nums ${
                                highlightNote ? 'font-semibold text-blue-600' : 'text-slate-400'
                              }`}
                            >
                              {hasNote ? n : ''}
                            </span>
                          )
                        })}
                      </div>
                    ) : null}
                  </button>
                )
              })}
            </div>

            {/* 暂停遮罩 */}
            {paused && !game.completed && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/95 backdrop-blur-sm">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <PlayIcon className="h-5 w-5 translate-x-0.5" />
                </div>
                <p className="text-base font-semibold text-slate-900">{msg.pausedTitle}</p>
                <p className="text-xs text-slate-400">{msg.pausedHint}</p>
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="mt-1 rounded-full bg-blue-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
                >
                  {msg.resume}
                </button>
              </div>
            )}

            {/* 通关庆贺层 */}
            {game.completed && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-white/92 p-6 backdrop-blur-sm">
                <div className="w-full max-w-xs rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">{msg.victoryTitle}</h2>
                    {isNewRecord && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-600">
                        {msg.newRecord}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{msg.victorySubtitle}</p>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <div className="text-[11px] text-slate-400">{msg.time}</div>
                      <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                        {formatDuration(game.elapsedSeconds)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">{msg.mistakes}</div>
                      <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{game.mistakes}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">{msg.hintsUsed}</div>
                      <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{game.hintsUsed}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startNewGame(game.difficulty)}
                    className="mt-5 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
                  >
                    {msg.playAgain}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 右侧/底部控制区 */}
          <div className="mx-auto flex w-full max-w-[520px] flex-col gap-4 lg:max-w-none">
            {/* 4 个辅助操作按钮 */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                disabled={paused || game.completed || history.length === 0}
                onClick={handleUndo}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2.5 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40"
              >
                <UndoIcon />
                <span className="text-[11px] font-medium">{msg.undo}</span>
              </button>

              <button
                type="button"
                disabled={paused || game.completed || selectedIdx === null || game.puzzle[selectedIdx] !== 0}
                onClick={handleErase}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2.5 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40"
              >
                <EraseIcon />
                <span className="text-[11px] font-medium">{msg.erase}</span>
              </button>

              <button
                type="button"
                disabled={paused || game.completed}
                aria-pressed={notesMode}
                onClick={() => setNotesMode((prev) => !prev)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 transition disabled:opacity-40 ${
                  notesMode
                    ? 'border-blue-500 bg-blue-50/80 text-blue-600'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span
                  className={`absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold leading-none ${
                    notesMode ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {notesMode ? msg.notesOn : msg.notesOff}
                </span>
                <PencilIcon />
                <span className="text-[11px] font-medium">{msg.notes}</span>
              </button>

              <button
                type="button"
                disabled={paused || game.completed}
                onClick={handleHint}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2.5 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40"
              >
                <HintIcon />
                <span className="text-[11px] font-medium">{msg.hint}</span>
              </button>
            </div>

            {/* 1-9 数字键盘 */}
            <div className="grid grid-cols-9 gap-1.5 sm:gap-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const remain = remainingCounts[num]
                const exhausted = remain === 0
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={paused || game.completed || (exhausted && !notesMode)}
                    onClick={() => applyNumber(num)}
                    className={`flex flex-col items-center justify-center rounded-xl border py-2.5 transition sm:py-3 lg:py-4 ${
                      exhausted && !notesMode
                        ? 'border-slate-100 bg-slate-50/60 text-slate-300 cursor-default'
                        : 'border-slate-200 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-600 active:scale-[0.98]'
                    }`}
                  >
                    <span className="text-lg font-semibold leading-none tabular-nums sm:text-xl lg:text-2xl">
                      {num}
                    </span>
                    <span className="mt-1 text-[10px] leading-none tabular-nums text-slate-400">
                      {remain}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* 局内重开与新题按钮 */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => startNewGame(game.difficulty)}
                className="rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800"
              >
                {msg.newGame}
              </button>
              <button
                type="button"
                onClick={restartCurrentGame}
                className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                {msg.restart}
              </button>
            </div>
          </div>
        </div>

        <p className="mt-7 hidden text-center text-xs text-slate-400 lg:block">
          {msg.shortcuts}
        </p>
      </main>

      {/* 本地战绩弹窗 */}
      {showStats && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-[2px]"
          onClick={() => setShowStats(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={msg.statsTitle}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">{msg.statsTitle}</h2>
              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {msg.close}
              </button>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/40">
              {DIFFICULTIES.map((diff) => {
                const item = stats[diff]
                return (
                  <div key={diff} className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="font-medium text-slate-800">{msg.difficulty[diff]}</span>
                    <div className="flex items-center gap-5 text-xs text-slate-500">
                      <span>
                        {msg.completedCount}{' '}
                        <strong className="font-semibold tabular-nums text-slate-900">{item.completed}</strong>
                      </span>
                      <span className="min-w-[5.2rem] text-right">
                        {msg.bestTime}{' '}
                        <strong className="font-semibold tabular-nums text-slate-900">
                          {item.bestTimeSec !== null ? formatDuration(item.bestTimeSec) : msg.noRecord}
                        </strong>
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
