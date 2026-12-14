import { useContext } from 'react'
import { DecisionContext } from '@/context/decisionContextObject'

export function useDecisionContext() {
  const ctx = useContext(DecisionContext)
  if (!ctx) {
    throw new Error('useDecisionContext must be used inside DecisionProvider')
  }
  return ctx
}
