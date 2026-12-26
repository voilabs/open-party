// Role badges: a small filled icon beside a name in chat. The keys match BADGES in the server's plans.ts; each icon keeps its own colour.
import { loc } from '@/i18n';
import { Alien, Anchor, Balloon, Bug, Butterfly, Cake, Camera, Cat, Cherries, Clover, Code, Coffee, Crown, Diamond, DiamondsFour, Dog, Feather, FilmSlate, Fire, Flag, Flower, GameController, Ghost, Gift, GraduationCap, Headphones, Heart, Leaf, Lightbulb, Lightning, MagicWand, Medal, MedalMilitary, Microphone, Moon, MusicNotes, PaintBrush, PawPrint, Pizza, Planet, Popcorn, PuzzlePiece, Robot, RocketLaunch, SealCheck, ShieldStar, Siren, Skull, Smiley, Snowflake, Sparkle, Star, Sun, Sword, Target, ThumbsUp, Ticket, Trophy, Wrench } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

type P = { size?: number; weight?: 'fill'; color?: string };
export const BADGES: Record<string, [React.ComponentType<P>, string]> = {
  crown: [Crown, '#F5B301'],
  star: [Star, '#F5B301'],
  shield: [ShieldStar, '#3B82F6'],
  diamond: [Diamond, '#22D3EE'],
  fire: [Fire, '#F97316'],
  heart: [Heart, '#F43F5E'],
  flash: [Lightning, '#EAB308'],
  rocket: [RocketLaunch, '#8B5CF6'],
  wand: [MagicWand, '#A855F7'],
  sparkles: [Sparkle, '#EC4899'],
  award: [MedalMilitary, '#F59E0B'],
  medal: [Medal, '#F59E0B'],
  trophy: [Trophy, '#EAB308'],
  leaf: [Leaf, '#22C55E'],
  music: [MusicNotes, '#06B6D4'],
  game: [GameController, '#6366F1'],
  film: [FilmSlate, '#64748B'],
  coffee: [Coffee, '#A16207'],
  ghost: [Ghost, '#94A3B8'],
  moon: [Moon, '#818CF8'],
  sun: [Sun, '#F59E0B'],
  puzzle: [PuzzlePiece, '#10B981'],
  cap: [GraduationCap, '#0EA5E9'],
  brush: [PaintBrush, '#EC4899'],
  code: [Code, '#14B8A6'],
  bug: [Bug, '#84CC16'],
  wrench: [Wrench, '#78716C'],
  verified: [SealCheck, '#4F97C8'],
  police: [Siren, '#2563EB'],
  flag: [Flag, '#EF4444'],
  gem: [DiamondsFour, '#D946EF'],
  target: [Target, '#EF4444'],
  mic: [Microphone, '#F43F5E'],
  camera: [Camera, '#64748B'],
  balloons: [Balloon, '#F472B6'],
  thumb: [ThumbsUp, '#3B82F6'],
  headphones: [Headphones, '#8B5CF6'],
  ticket: [Ticket, '#F97316'],
  clover: [Clover, '#22C55E'],
  snow: [Snowflake, '#38BDF8'],
  cupcake: [Cake, '#F472B6'],
  pizza: [Pizza, '#F97316'],
  popcorn: [Popcorn, '#EAB308'],
  cat: [Cat, '#F59E0B'],
  dog: [Dog, '#A16207'],
  paw: [PawPrint, '#78716C'],
  butterfly: [Butterfly, '#A855F7'],
  planet: [Planet, '#6366F1'],
  skull: [Skull, '#94A3B8'],
  alien: [Alien, '#22C55E'],
  robot: [Robot, '#64748B'],
  bulb: [Lightbulb, '#EAB308'],
  flower: [Flower, '#EC4899'],
  cherries: [Cherries, '#E11D48'],
  gift: [Gift, '#EF4444'],
  smiley: [Smiley, '#F5B301'],
  sword: [Sword, '#94A3B8'],
  anchor: [Anchor, '#0EA5E9'],
  feather: [Feather, '#14B8A6'],
};
export const BADGE_KEYS = Object.keys(BADGES);

/** One badge: its filled icon in its colour; the role's name on hover and for screen readers. */
/** A stored badge is 'crown' (its own colour) or 'crown:#rrggbb' (a colour the admin chose). */
export const badgeOf = (v: string | null | undefined): { key: string; color: string; own: string } | null => { if (!v) return null; const [key, c] = v.split(':'); const b = BADGES[key]; if (!b) return null; return { key, own: b[1], color: c && /^#[0-9a-f]{6}$/i.test(c) ? c : b[1] }; };
export const withColor = (v: string, color: string | null) => { const b = badgeOf(v); if (!b) return v; return !color || color.toLowerCase() === b.own.toLowerCase() ? b.key : `${b.key}:${color}`; };
/** Colours offered for a badge, besides its own. */
export const BADGE_COLORS = ['#F5B301', '#F97316', '#EF4444', '#F43F5E', '#EC4899', '#A855F7', '#6366F1', '#3B82F6', '#0EA5E9', '#14B8A6', '#22C55E', '#84CC16', '#94A3B8', '#E5E7EB'];
export function Badge({ k, title, size = 14, className }: { k: string; title?: string; size?: number; className?: string }) {
  const b = badgeOf(k); if (!b) return null; const I = BADGES[b.key][0];
  title = title && loc(title);
  return <span title={title} aria-label={title} role={title ? 'img' : undefined} className={cn('inline-flex shrink-0 items-center', className)}><I size={size} weight="fill" color={b.color} /></span>;
}
/** A person's badges in a row, as chat shows them after the name. */
export const Badges = ({ list, size = 14 }: { list?: [string, string][] | null; size?: number }) => list?.length ? <span className="inline-flex items-center gap-0.5 align-[-2px]">{list.map(([k, n]) => <Badge key={k + n} k={k} title={n} size={size} />)}</span> : null;
