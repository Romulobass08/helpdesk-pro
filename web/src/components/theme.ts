import { createGlobalStyle } from 'styled-components'

export const theme = {
  bg: '#18181B',
  surface: '#27272A',
  ink: '#FAFAFA',
  muted: '#C7C7CF',
  line: '#3F3F46',
  brand: '#FF6B00',
  hover: '#FFB366',
  dark: '#18181B',
  accent: '#303036',
  danger: '#FFD0D8',
  dangerBg: '#49242F',
  radius: '14px',
  font: '"Segoe UI", system-ui, sans-serif',
}

declare module 'styled-components' {
  export interface DefaultTheme extends Readonly<typeof theme> {}
}

export const GlobalStyle = createGlobalStyle`
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: ${({ theme }) => theme.bg};
    color: ${({ theme }) => theme.ink};
    font-family: ${({ theme }) => theme.font};
    line-height: 1.55;
  }
  h1, h2, p { margin: 0; }
  h1 { line-height: 1.12; letter-spacing: -.04em; }
  button, input { font: inherit; }
  a { color: #FFB366; text-underline-offset: 3px; }
  :focus-visible { outline: 3px solid #FFB366; outline-offset: 3px; }
`
