import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/prata/400.css'
import '@fontsource/gentium-plus/400.css'
import '@fontsource/gentium-plus/700.css'
import '@fontsource/noto-sans-mongolian/mongolian-400.css'
import './styles.css'
import { App } from './ui/App'
import { keepOffline } from './ui/install'

keepOffline()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
