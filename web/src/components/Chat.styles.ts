import { styled } from 'styled-components'

export const ChatBox = styled.section`
  display:flex; flex-direction:column; min-width:0; background:white; border:1px solid #dce5f2;
  border-radius:14px; padding:clamp(14px,3vw,24px); gap:12px;
  header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; }
  small { color:#51647f; }
  form { display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap; }
  label { flex:1 1 230px; }
  textarea { width:100%; border:1px solid #bacbe4; padding:9px; border-radius:8px; resize:vertical; font:inherit; }
`
export const Messages = styled.div`
  height:clamp(240px,46vh,520px); overflow:auto; background:#f2f6fd; padding:12px; border-radius:10px;
  ul { list-style:none; padding:0; margin:12px 0 0; display:flex; flex-direction:column; gap:9px; }
  li { align-self:flex-start; max-width:92%; background:white; border:1px solid #dce5f2;
    padding:8px 11px; border-radius:10px; overflow-wrap:anywhere; }
  li[data-own='true'] { align-self:flex-end; background:#e4edff; }
  p { white-space:pre-wrap; }
`
