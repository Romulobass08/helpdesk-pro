import { styled } from 'styled-components'

export const Button = styled.button`
  min-height: 46px;
  padding: 10px 18px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: ${({ theme }) => theme.brand};
  color: #18181B;
  font-weight: 650;
  cursor: pointer;
  &:hover { background: ${({ theme }) => theme.hover}; }
  &:disabled { opacity: .64; cursor: wait; }
`

export const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-weight: 600;
  input {
    min-height: 46px;
    padding: 10px 12px;
    border: 1px solid ${({ theme }) => theme.line};
    border-radius: 9px;
    color: ${({ theme }) => theme.ink};
    background: ${({ theme }) => theme.surface};
  }
`

export const Notice = styled.p`
  padding: 10px 12px;
  border-radius: 8px;
  color: ${({ theme }) => theme.danger};
  background: ${({ theme }) => theme.dangerBg};
`
