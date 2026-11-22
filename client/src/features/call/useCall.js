import { useContext } from 'react'
import { CallContext } from './callContext.js'

export function useCall() {
  const context = useContext(CallContext)
  return context
}

