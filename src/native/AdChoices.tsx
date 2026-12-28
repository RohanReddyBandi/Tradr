import { useEffect, useState } from 'react'
import { Ads } from './ads'

// In places where people are asked about ads, a link for changing the answer.
export default function AdChoices({ className }: { className: string }) {
  const [canChange, setCanChange] = useState(false)
  useEffect(() => {
    void Ads.choices().then((c) => setCanChange(c.canChange), () => {})
  }, [])

  if (!canChange) return null
  return (
    <button type="button" onClick={() => void Ads.changeChoices().catch(() => {})} className={className}>
      Ad choices
    </button>
  )
}
