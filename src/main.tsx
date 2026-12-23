import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './styles.css'
import { startTheme } from './theme.ts'
import { startUpdates } from './update.ts'

startUpdates()
startTheme()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
