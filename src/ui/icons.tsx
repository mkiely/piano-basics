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
export const MetronomeIcon = () => <Icon><path d="M9 3h6l4 18H5zM6.5 15h11M12 15l6-9" /></Icon>
export const EyeIcon = () => <Icon><path d="M2 12c2.4-4.4 5.7-6.6 10-6.6s7.6 2.2 10 6.6c-2.4 4.4-5.7 6.6-10 6.6S4.4 16.4 2 12z" /><circle cx="12" cy="12" r="3" /></Icon>
export const SpeakerIcon = () => <Icon><path d="M3.5 9.5v5H7.5l5 4.5V5l-5 4.5zM16 9.2a4.2 4.2 0 0 1 0 5.6M18.7 6.5a8 8 0 0 1 0 11" /></Icon>
export const SkipIcon = () => <Icon><path d="M5 5l10.5 7L5 19zM19 5v14" /></Icon>
export const PlayIcon = () => <Icon><path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" /></Icon>
export const PauseIcon = () => <Icon><path d="M8 5v14M16 5v14" strokeWidth="4" strokeLinecap="butt" /></Icon>
export const StopIcon = () => <Icon><rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor" /></Icon>
export const RestartIcon = () => <Icon><path d="M5 5v14M19 5L9 12l10 7z" /></Icon>
export const FingersIcon = () => <Icon><path d="M8 13V6M11.3 12V3.5M14.6 12V4.5M18 13.5V7.5M18 13.5v2c0 3.5-2.2 5.5-5 5.5-2.6 0-4.3-1.1-5.6-3.2L4 12.8M8 13v3" /></Icon>
export const ChartIcon = () => <Icon><path d="M4 4v16h16M8 15l4-4 3 2.5L20 8" /></Icon>
export const MoreIcon = () => <Icon><path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.6" /></Icon>
/** Staff lines with a letter on them. */
export const ReferenceIcon = () => (
  <Icon><path d="M2 5h20M2 12h3M19 12h3M2 19h20" /><text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="currentColor" stroke="none">G</text></Icon>
)
