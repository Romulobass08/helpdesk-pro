import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'styled-components'
import { App } from './routes/App.js'
import { GlobalStyle, theme } from './components/theme.js'

createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={theme}><GlobalStyle /><App /></ThemeProvider>,
)
