import { createRoot } from 'react-dom/client'
import '../ui/base.css'
import '../ui/roof.css'
import './site.css'
import { Site } from './Site.tsx'

createRoot(document.getElementById('root')!).render(<Site />)
