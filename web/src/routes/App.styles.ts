import { styled } from 'styled-components'

export const Shell = styled.div`
  min-height:100vh; display:flex;
  @media (max-width:760px) { flex-direction:column; }
`
export const Sidebar = styled.aside`
  background:#18181B; color:#FAFAFA; border-inline-end:1px solid #3F3F46; width:228px; flex-shrink:0;
  min-height:100vh; padding:28px 18px; display:flex; flex-direction:column; gap:30px;
  a { color:#E5E5E8; text-decoration:none; }
  strong { font-size:1.25rem; padding:0 10px; }
  nav { display:flex; flex-direction:column; gap:5px; }
  nav a { padding:10px 12px; border-radius:9px; }
  nav a:hover, nav a[aria-current='page'] { background:#34343A; color:#FFB366; }
  footer { margin-top:auto; display:flex; flex-direction:column; gap:8px; padding:0 10px; overflow-wrap:anywhere; }
  small { color:#C7C7CF; }
  @media (max-width:760px) {
    width:100%; min-height:0; padding:14px; gap:10px;
    nav, footer { flex-direction:row; flex-wrap:wrap; align-items:center; }
    footer { justify-content:space-between; }
  }
`
export const Main = styled.main`
  flex:1; min-width:0; width:100%; max-width:1400px; margin:0 auto; padding:clamp(16px, 4vw, 54px);
`
