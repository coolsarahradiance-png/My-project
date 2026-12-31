import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/prata/400.css'
import '@fontsource/gentium-plus/400.css'
import '@fontsource/gentium-plus/700.css'
import './styles.css'
import { Preview } from './Preview'

createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>)
