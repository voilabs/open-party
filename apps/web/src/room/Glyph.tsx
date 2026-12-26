import { useId } from 'react';

/** The room's own button icons: one solid family on a 24 px grid, readable over any picture. Lines are 2.2 thick with round ends. */
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const SPEAKER = 'M2.5 9.8v4.4c0 .8.6 1.4 1.4 1.4h3l4.7 4c.7.6 1.7.1 1.7-.8V5.2c0-.9-1-1.4-1.7-.8l-4.7 4h-3c-.8 0-1.4.6-1.4 1.4z';
const BUBBLE = 'M12 3.2c-5.5 0-9.8 3.6-9.8 8.2 0 2.4 1.2 4.6 3.1 6.1l-.7 2.7c-.2.7.5 1.2 1.1.9l3.6-1.8c.9.2 1.8.3 2.7.3 5.5 0 9.8-3.6 9.8-8.2S17.500 3.200 12 3.200z';
const CAM = <><rect x="1.8" y="5.2" width="14" height="13.600" rx="3.600" /><path d="M17.200 10.300l3.500-2.500c.7-.5 1.500 0 1.500.8v6.800c0 .8-.8 1.300-1.500.8l-3.500-2.500z" /></>;
const MIC = <><rect x="8.300" y="2.200" width="7.400" height="12.600" rx="3.700" /><path {...line} d="M4.900 11.600a7.100 7.100 0 0 0 14.200 0M12 18.700v3" /></>;
const SMILE = 'M12 2.200a9.800 9.800 0 1 0 0 19.600 9.800 9.800 0 0 0 0-19.600zM8.600 7.800a1.500 1.700 0 1 1 0 3.400 1.500 1.700 0 0 1 0-3.400zm6.800 0a1.500 1.700 0 1 1 0 3.400 1.500 1.700 0 0 1 0-3.400zM6.900 13.500c-.1-.5.3-.9.8-.9h8.600c.5 0 .9.4.8.9a5.200 5.200 0 0 1-10.200 0z';
const GEAR = [0, 45, 90, 135, 180, 225, 270, 315];

/** `cut` is drawn in black: it takes that shape out of the solid one. */
const SHAPES: Record<string, { body: React.ReactNode; cut?: React.ReactNode; over?: React.ReactNode }> = {
  volume: { body: <><path d={SPEAKER} /><path {...line} d="M16.600 8.900a4.600 4.600 0 0 1 0 6.200M19.300 6a8.600 8.600 0 0 1 0 12" /></> },
  volumeLow: { body: <><path d={SPEAKER} /><path {...line} d="M16.600 8.900a4.600 4.600 0 0 1 0 6.200" /></> },
  muted: { body: <><path d={SPEAKER} /><path {...line} d="M16.800 9.500l5 5M21.800 9.500l-5 5" /></> },
  smile: { body: <path fillRule="evenodd" d={SMILE} /> },
  chat: { body: <path d={BUBBLE} />, cut: <path {...line} strokeWidth={1.900} d="M8 9.700h8M8 13.200h5" /> },
  chatOff: { body: <path d={BUBBLE} />, cut: <path {...line} strokeWidth={6} d="M3.500 2.800l17 18" />, over: <path {...line} d="M3.500 2.800l17 18" /> },
  more: { body: <><circle cx="4.800" cy="12" r="2.100" /><circle cx="12" cy="12" r="2.100" /><circle cx="19.200" cy="12" r="2.100" /></> },
  theatre: { body: <rect {...line} x="2.200" y="6" width="19.600" height="12" rx="3" /> },
  theatreOn: { body: <rect x="1.500" y="5.200" width="21" height="13.600" rx="3.600" />, cut: <rect x="5" y="8.700" width="14" height="6.600" rx="1.500" /> },
  full: { body: <path {...line} strokeWidth={2.500} d="M3.500 9V6a2.500 2.500 0 0 1 2.500-2.500h3M15 3.500h3A2.500 2.500 0 0 1 20.500 6v3M20.500 15v3a2.500 2.500 0 0 1-2.500 2.500h-3M9 20.500H6A2.500 2.500 0 0 1 3.500 18v-3" /> },
  fullExit: { body: <path {...line} strokeWidth={2.500} d="M9 3.500v3A2.500 2.500 0 0 1 6.500 9h-3M15 3.500v3A2.500 2.500 0 0 0 17.500 9h3M20.500 15h-3a2.500 2.500 0 0 0-2.500 2.500v3M3.500 15h3A2.500 2.500 0 0 1 9 17.500v3" /> },
  mouseLock: { body: <path d="M4.300 1.800C3.200 1.400 1.900 2.600 2.300 3.800l5.200 14.800c.4 1.200 2.100 1.200 2.500 0l2-5.900c.2-.4.500-.7.900-.9l5.900-2c1.200-.4 1.200-2.100 0-2.500z" />, cut: <rect x="9.900" y="9.600" width="14" height="14.400" rx="3.400" />, over: <><rect x="11.900" y="15.300" width="10.600" height="7.400" rx="2.200" /><path {...line} strokeWidth={2} d="M14.500 15.500v-1.400a2.700 2.700 0 0 1 5.400 0v1.400" /></> },
  pointer: { body: <path d="M4.700 2.900C3.700 2.500 2.500 3.600 2.900 4.700l5.600 15.700c.4 1.200 2.100 1.200 2.500 0l2.200-6.300c.2-.4.500-.7.900-.9l6.300-2.200c1.200-.4 1.200-2.100 0-2.500z" /> },
  keyboard: { body: <rect x="1.500" y="4.800" width="21" height="14.400" rx="3.600" />, cut: <path {...line} strokeWidth={2} d="M6 9.200h.01M10 9.200h.01M14 9.200h.01M18 9.200h.01M6 14.800h.01M18 14.800h.01M10 14.800h4" /> },
  touchpad: { body: <rect x="2" y="3.500" width="20" height="17" rx="4" />, cut: <path {...line} strokeWidth={1.900} d="M2 14.500h20M12 14.500v7" /> },
  headphones: { body: <><path {...line} d="M3.700 15v-2.700a8.300 8.300 0 0 1 16.600 0V15" /><rect x="2.200" y="13" width="6" height="8.600" rx="2.600" /><rect x="15.800" y="13" width="6" height="8.600" rx="2.600" /></> },
  mic: { body: MIC },
  micOff: { body: MIC, cut: <path {...line} strokeWidth={6} d="M3.500 2.800l17 18" />, over: <path {...line} d="M3.500 2.800l17 18" /> },
  cam: { body: CAM },
  camOff: { body: CAM, cut: <path {...line} strokeWidth={6} d="M3.500 2.800l17 18" />, over: <path {...line} d="M3.500 2.800l17 18" /> },
  hang: { body: <path d="M12 7.800c3.900 0 7.400 1.200 9.700 3.200.8.700 1.100 1.800.7 2.800l-.7 1.700c-.4 1-1.500 1.500-2.500 1.200l-2.700-.8c-.9-.3-1.500-1.100-1.500-2v-1.500a13 13 0 0 0-6 0v1.500c0 .9-.6 1.700-1.500 2l-2.700.8c-1 .3-2.100-.2-2.500-1.200l-.7-1.700c-.4-1-.1-2.100.7-2.800C4.600 9 8.100 7.800 12 7.800z" /> },
  settings: { body: <><circle cx="12" cy="12" r="7.600" />{GEAR.map((a) => <rect key={a} x="9.900" y="1.600" width="4.200" height="5" rx="1.500" transform={`rotate(${a} 12 12)`} />)}</>, cut: <circle cx="12" cy="12" r="3.200" /> },
  invite: { body: <><circle cx="9.200" cy="7.300" r="4.500" /><path d="M1.500 19.300c0-3.500 3.400-6 7.700-6s7.700 2.500 7.700 6c0 1-.8 1.800-1.800 1.800H3.300c-1 0-1.800-.8-1.800-1.800z" /><path {...line} d="M19.700 6.200v6M16.700 9.200h6" /></> },
  leave: { body: <><path d="M10.500 2.500H6.200A3.700 3.700 0 0 0 2.500 6.200v11.600a3.700 3.700 0 0 0 3.700 3.700h4.300c.7 0 1.200-.5 1.200-1.200V3.700c0-.7-.5-1.200-1.200-1.200z" /><path {...line} strokeWidth={2.400} d="M15.500 12h6M18.300 8.300L22 12l-3.700 3.700" /></> },
  crown: { body: <path d="M3.300 7.300c-.2-1.100 1-1.800 1.900-1.200l3 2.100 2.700-4.200c.5-.8 1.700-.8 2.200 0l2.700 4.200 3-2.100c.9-.6 2.100.1 1.900 1.200l-1.700 9.600c-.1.700-.7 1.200-1.400 1.200H6.400c-.7 0-1.300-.5-1.400-1.200zM6 19.700h12a1.100 1.100 0 0 1 0 2.200H6a1.100 1.100 0 0 1 0-2.200z" /> },
  bookmark: { body: <path d="M8 2.200h8a3.500 3.500 0 0 1 3.500 3.500v14.600c0 1.200-1.300 1.900-2.300 1.200L12 17.900l-5.200 3.600c-1 .7-2.300 0-2.300-1.200V5.700A3.500 3.500 0 0 1 8 2.200z" /> },
  help: { body: <circle cx="12" cy="12" r="9.800" />, cut: <path {...line} strokeWidth={2.100} d="M9.200 9.400a2.900 2.900 0 1 1 4.400 2.500c-1 .6-1.600 1.100-1.600 2.100M12 17.200h.01" /> },
};
export type GlyphName = 'volume' | 'volumeLow' | 'muted' | 'smile' | 'chat' | 'chatOff' | 'more' | 'theatre' | 'theatreOn' | 'full' | 'fullExit' | 'mouseLock' | 'pointer' | 'keyboard' | 'touchpad' | 'headphones' | 'mic' | 'micOff' | 'cam' | 'camOff' | 'hang' | 'settings' | 'invite' | 'leave' | 'help' | 'crown' | 'bookmark';

export function Glyph({ name, size = 21, className }: { name: GlyphName; size?: number; className?: string }) {
  const id = useId(); const { body, cut, over } = SHAPES[name];
  return <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={className}>
    {cut ? <><mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff" /><g fill="#000" color="#000">{cut}</g></mask><g mask={`url(#${id})`}>{body}</g></> : body}
    {over}
  </svg>;
}
