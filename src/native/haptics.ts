import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import type { Buzz } from '../device'

const FEELS: Record<Buzz, () => Promise<void>> = {
  ready: () => Haptics.impact({ style: ImpactStyle.Light }),
  made: () => Haptics.impact({ style: ImpactStyle.Medium }),
  good: () => Haptics.notification({ type: NotificationType.Success }),
  bad: () => Haptics.notification({ type: NotificationType.Warning }),
}

export const buzz = (kind: Buzz) => void FEELS[kind]().catch(() => {}) // some devices have none
