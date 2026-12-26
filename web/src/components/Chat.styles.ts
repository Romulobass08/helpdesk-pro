import { styled } from 'styled-components'

export const ChatBox = styled.section`
  display:flex; flex-direction:column; min-width:0; background:#27272A; border:1px solid #3F3F46;
  border-radius:14px; padding:clamp(14px,3vw,24px); gap:12px;
  header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; }
  small { color:#C7C7CF; }
  form { display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap; }
  label { flex:1 1 230px; }
  textarea { width:100%; border:1px solid #66666F; padding:9px; border-radius:8px; resize:vertical; font:inherit; }
`
export const Messages = styled.div`
  height:clamp(240px,46vh,520px); overflow:auto; background:#1F1F23; padding:12px; border-radius:10px;
  ul { list-style:none; padding:0; margin:12px 0 0; display:flex; flex-direction:column; gap:9px; }
  li { align-self:flex-start; max-width:92%; background:#27272A; border:1px solid #3F3F46;
    padding:8px 11px; border-radius:10px; overflow-wrap:anywhere; }
  li[data-own='true'] { align-self:flex-end; background:#303036; border-inline-end:2px solid #FF6B00; }
  .message-meta { display:flex; align-items:center; gap:7px; margin-bottom:5px; }
  .avatar { display:inline-flex; align-items:center; justify-content:center; flex:0 0 25px;
    height:25px; border-radius:50%; background:#414148; color:#FFB366; font-weight:700; }
  p { white-space:pre-wrap; }
`
