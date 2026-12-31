import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './sudoku.css'
import SudokuApp from './SudokuApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SudokuApp />
  </StrictMode>,
)
