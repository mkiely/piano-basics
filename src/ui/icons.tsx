import type { ReactNode } from 'react'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

/** Three sliders, as on a mixing desk. */
export const MixerIcon = () => <Icon><path d="M5 3v9M5 16v5M12 3v3M12 10v11M19 3v11M19 18v3" /><circle cx="5" cy="14" r="2" /><circle cx="12" cy="8" r="2" /><circle cx="19" cy="16" r="2" /></Icon>
export const DiskIcon = () => <Icon><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8V3M7 21v-7h10v7" /></Icon>
const TEETH = Array.from({ length: 8 }, (_, i) => {
  const at = (r: number) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)].map((v) => (12 + r * v).toFixed(2)).join(' ')
  return `M${at(7)}L${at(9.8)}`
}).join('')
export const GearIcon = () => <Icon><circle cx="12" cy="12" r="6.6" /><circle cx="12" cy="12" r="2.4" /><path d={TEETH} strokeWidth="3.4" strokeLinecap="butt" /></Icon>
export const PersonIcon = () => <Icon><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7" /></Icon>
export const ClockIcon = () => <Icon><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5" /></Icon>
export const KeysIcon = () => <Icon><rect x="2.5" y="5" width="19" height="14" rx="1.5" /><path d="M8.8 12.5V19M15.2 12.5V19" /><path d="M8.8 5.5v6M15.2 5.5v6" strokeWidth="3.6" strokeLinecap="butt" /></Icon>
