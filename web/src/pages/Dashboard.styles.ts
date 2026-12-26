import { styled } from 'styled-components'

export const Stack = styled.div`
  display:flex; flex-direction:column; gap:22px;
`
export const Heading = styled.header`
  display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;
  .eyebrow { color:#FFB366; font-size:.72rem; letter-spacing:.12em; font-weight:750; }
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
export const Desk = styled.div`
  display:flex; flex-wrap:wrap; align-items:flex-start; gap:16px;
  > div:first-child { flex:1 1 172px; max-width:220px; flex-direction:column; gap:6px; }
  > div:first-child button { flex:auto; display:flex; align-items:center; justify-content:space-between;
    gap:8px; border-top-width:1px; padding:9px 12px; border-radius:8px; }
  > div:first-child strong { font-size:1.05rem; color:#FFB366; }
  > .inbox { flex:4 1 470px; }
  > section:not(.inbox) { flex-basis:100%; order:2; }
  @media(max-width:720px) {
    > div:first-child { flex-basis:100%; max-width:none; flex-direction:row; }
    > div:first-child button { flex:1 1 135px; }
  }
  li a { justify-content:flex-start; }
  .ticket-mark { display:inline-flex; flex:0 0 34px; align-items:center; justify-content:center;
    height:34px; border-radius:9px; background:#35353A; color:#FFB366; }
  .ticket-subject { display:flex; flex:1 1 160px; flex-direction:column; min-width:0; }
  .ticket-subject strong { color:#FAFAFA; overflow-wrap:anywhere; }
  .ticket-status { display:flex; flex-wrap:wrap; gap:7px; align-items:center; font-size:.8rem; }
  .ticket-status b { border:1px solid #65656C; padding:2px 7px; border-radius:20px; }
  .ticket-status b[data-priority='urgente'], .ticket-status b[data-priority='alta'] { color:#FFB366; }
`