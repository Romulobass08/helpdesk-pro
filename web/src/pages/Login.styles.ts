import { styled } from 'styled-components'

export const LoginLayout = styled.main`
  min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px;
  background:radial-gradient(ellipse at 12% 10%, #214d99, transparent 65%), #102344;
`
export const LoginCard = styled.section`
  background:white; width:min(100%, 440px); padding:clamp(22px, 5vw, 44px);
  border-radius:20px; box-shadow:0 22px 70px #06132c80;
  display:flex; flex-direction:column; gap:22px;
  h1 { font-size:2rem; }
  p { color:#51647f; margin-top:8px; }
  form { display:flex; flex-direction:column; gap:15px; }
`
