import { styled } from 'styled-components'
import { Panel } from './Dashboard.styles.js'

export const DemoTop = styled.header`
  background: #111113;
  border-bottom: 1px solid #333339;
  position: sticky; top: 0; z-index: 2;
  padding: 14px clamp(14px, 4vw, 64px);
  display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 12px;
  strong { font-size: 1.25rem; color: white; }
  strong span { color: #ff6b00; }
  nav { display: flex; flex-wrap: wrap; gap: 7px 18px; font-size: .88rem; }
  @media (max-width: 600px) { position: static; }
`
export const DemoMain = styled.main`
  padding: clamp(14px, 3vw, 42px);
  max-width: 1600px;
  margin: auto;
  [data-tour-active] { outline: 2px solid #ff9a52; outline-offset: 4px; }
  h2 { font-size: 1.12rem; }
`
export const StatusStrip = styled.div`
  display: flex; align-items: stretch; flex-wrap: wrap; gap: 10px;
  > section { flex: 1 1 140px; gap: 3px; }
  strong { font-size: 2rem; letter-spacing: -.045em; }
  small { color: #c7c7cf; }
  svg { display: block; color: #ff9a52; }
`
export const Columns = styled.div`
  display: flex; align-items: stretch; flex-wrap: wrap; gap: 12px;
  > section { flex: 1 1 260px; }
  > section:first-child { flex: 2 1 390px; }
`
export const Timeline = styled.div`
  display: flex; gap: 4px; height: 115px; align-items: stretch;
  > span { display: flex; flex: 1; gap: 2px; min-width: 0; align-items: end; border-bottom: 1px solid #727279; }
  i { border-radius: 3px 3px 0 0; flex: 1; min-width: 0; background: #ff6b00; }
  i + i { background: #60d4ac; }
`
export const Breakdown = styled.dl`
  margin: 0;
  div { display: flex; gap: 12px; justify-content: space-between; padding: 4px 0; }
  dd { margin: 0; color: #ffb880; }
`
export const Inbox = styled.div<{ $conversation: boolean }>`
  display: flex; align-items: stretch; gap: 14px;
  > section:first-child { flex: 1 1 340px; }
  > section:last-child { flex: 2 1 560px; }
  @media(max-width: 760px) {
    > section:first-child { display: ${p => p.$conversation ? 'none' : 'flex'}; }
    > section:last-child { display: ${p => p.$conversation ? 'flex' : 'none'}; }
  }
`
export const QueueList = styled.ul`
  list-style: none; margin: 0; padding: 0; max-height: 440px; overflow-y: auto;
  li + li { border-top: 1px solid #3c3c42; }
  button { font: inherit; color: inherit; width: 100%; background: transparent; border: 0; text-align: left;
    display: flex; align-items: center; gap: 10px; padding: 10px; cursor: pointer; border-radius: 8px; }
  button[aria-pressed='true'] { background: #39393f; box-shadow: inset 3px 0 #ff6b00; }
  strong, small { display: block; overflow-wrap: anywhere; }
  small { color: #c7c7cf; }
  [data-priority='alta'], [data-priority='urgente'] { color: #ffae98; }
`
export const Avatar = styled.span`
  display: inline-flex; flex: 0 0 33px; height: 33px; align-items: center; justify-content: center;
  background: #3d3d45; color: #fde8db; border-radius: 50%; font-size: .75rem; font-weight: 750;
`
export const Messages = styled.ol`
  list-style: none; padding: 12px; margin: 0; border-radius: 9px; background: #18181b;
  display: flex; flex-direction: column; gap: 10px; max-height: 420px; overflow: auto;
  li { align-self: flex-start; max-width: min(87%, 540px); background: #303039; border-radius: 0 11px 11px;
    padding: 9px 12px; overflow-wrap: anywhere; }
  li[data-agent='true'] { align-self: flex-end; background: #41414a; border-right: 3px solid #ff6b00; border-radius: 11px 0 11px 11px; }
  time { display: block; color: #cccbd2; font-size: .76rem; }
`
export const MobileBack = styled.button`
  display: none;
  @media(max-width: 760px) { display: block; align-self: flex-start; }
`
export const TourCard = styled(Panel)`
  position: fixed; bottom: 14px; right: 14px; z-index: 5; width: min(410px, calc(100% - 28px));
`
