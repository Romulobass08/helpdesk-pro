import { styled } from 'styled-components'

export const LoginLayout = styled.main`
  min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px;
  background:radial-gradient(ellipse at 12% 10%, #303036, transparent 65%), #18181B;
`
export const LoginCard = styled.section`
  background:#27272A; width:min(100%, 440px); padding:clamp(22px, 5vw, 44px);
  border:1px solid #3F3F46; border-top:3px solid #FF6B00; border-radius:20px; box-shadow:0 22px 70px #09090B80;
  display:flex; flex-direction:column; gap:22px;
  h1 { font-size:2rem; }
  p { color:#C7C7CF; margin-top:8px; }
  form { display:flex; flex-direction:column; gap:15px; }
`
