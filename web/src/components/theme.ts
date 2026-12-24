import { createGlobalStyle } from 'styled-components'

export const theme = {
  bg: '#f1f5fc',
  surface: '#ffffff',
  ink: '#152642',
  muted: '#51647f',
  line: '#dce5f2',
  brand: '#2458c6',
  hover: '#1845a5',
  dark: '#102344',
  accent: '#e4edff',
  danger: '#9d272c',
  dangerBg: '#fff1ef',
  radius: '14px',
  font: '"Segoe UI", system-ui, sans-serif',
}

declare module 'styled-components' {
  export interface DefaultTheme extends Readonly<typeof theme> {}
}

export const GlobalStyle = createGlobalStyle`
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
  a { color: ${({ theme }) => theme.brand}; text-underline-offset: 3px; }
  :focus-visible { outline: 3px solid #5285ed; outline-offset: 3px; }
`
