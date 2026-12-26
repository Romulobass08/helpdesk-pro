import { styled } from 'styled-components'

export const Stack = styled.div`
  display:flex; flex-direction:column; gap:22px;
`
export const Heading = styled.header`
  display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;
  h1 { font-size:clamp(1.9rem,4vw,2.8rem); }
  p { margin-top:6px; color:#C7C7CF; }
`
export const Cards = styled.div`
  display:flex; flex-wrap:wrap; gap:12px;
  button { text-align:left; flex:1 1 150px; background:#27272A; border:1px solid #3F3F46;
    border-top:3px solid #FF6B00; border-radius:12px; padding:16px; color:#FAFAFA; cursor:pointer; }
  button[aria-pressed='true'] { background:#34343A; border-color:#FFB366; }
  strong { font-size:1.9rem; display:block; }
`
export const Panel = styled.section`
  background:#27272A; border:1px solid #3F3F46; border-radius:14px; padding:clamp(14px,2.8vw,26px);
  display:flex; flex-direction:column; gap:14px; min-width:0;
  label { display:flex; flex-direction:column; gap:4px; }
  select, textarea { font:inherit; background:#27272A; color:#FAFAFA; border:1px solid #66666F; border-radius:8px; padding:8px; max-width:100%; }
  textarea { width:100%; resize:vertical; }
`
export const Queue = styled.ul`
  list-style:none; padding:0; margin:0;
  a { border-top:1px solid #3F3F46; display:flex; align-items:center; flex-wrap:wrap;
    justify-content:space-between; gap:8px 16px; padding:14px 0; text-decoration:none; }
  a:hover { text-decoration:underline; }
  span { color:#C7C7CF; }
`
export const Row = styled.div`display:flex; flex-wrap:wrap; gap:12px; align-items:end;`
export const Form = styled.form`display:flex; flex-direction:column; gap:12px;`
