import { useEffect, useEffectEvent } from 'react'
import { observeCardVisibility } from './datingObservations.js'

export function useCardObservation(region, sender, presentation, enabled) {
  const key = presentation?.key
  const seen = useEffectEvent(() => sender?.record('card_impression', presentation))
  useEffect(() => {
    if (enabled && sender && key) return observeCardVisibility(region.current, seen)
  }, [region, enabled, sender, key])
}
