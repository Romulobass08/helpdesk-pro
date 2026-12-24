import { styled } from 'styled-components'

export const Workspace = styled.div`
  display:flex; flex-wrap:wrap; gap:16px; align-items:flex-start;
  > section:first-child { flex:0 1 285px; }
  > section:last-child { flex:1 1 430px; }
  p { overflow-wrap:anywhere; white-space:pre-wrap; }
  @media(max-width:760px) { > section:first-child { flex-basis:100%; } }
`
