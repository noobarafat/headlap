import { createRoot } from 'react-dom/client'
import '../ui/base.css'
import '../ui/roof.css'
import './app.css'
import { App } from './App.tsx'

createRoot(document.getElementById('root')!).render(<App />)
