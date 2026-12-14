import type { ConcreteStyleId, LyricStyleDefinition } from '../types';
import { BoldPopStyle } from './BoldPopStyle';
import { EditorialHighlightStyle } from './EditorialHighlightStyle';
import { KineticStackStyle } from './KineticStackStyle';
import { GlitchPulseStyle } from './GlitchPulseStyle';
import { MaskRevealStyle } from './MaskRevealStyle';
import { ScaleToFillStyle } from './ScaleToFillStyle';
import { HyperOrbitStyle } from './HyperOrbitStyle';
import { LiquidPrismStyle } from './LiquidPrismStyle';
import { BrutalistPosterStyle } from './BrutalistPosterStyle';
import { WarpTunnelStyle } from './WarpTunnelStyle';
import { QuantumShatterStyle } from './QuantumShatterStyle';
import { KineticCylinderStyle } from './KineticCylinderStyle';
import { LaserOscilloscopeStyle } from './LaserOscilloscopeStyle';
import { CDDeckStyle } from './CDDeckStyle';
import { CassetteTapeStyle } from './CassetteTapeStyle';
import { SplitFlapStyle } from './SplitFlapStyle';
import { Sharpie3DStyle } from './Sharpie3DStyle';
import { AICodeArtStyle } from './AICodeArtStyle';
import { RhymeXRayStyle } from './RhymeXRayStyle';
import { PhysicsStageStyle } from './PhysicsStageStyle';
import { ConcertJumbotronStyle } from './ConcertJumbotronStyle';
import { SpiderVerseStyle } from './SpiderVerseStyle';

export const LYRIC_STYLES: LyricStyleDefinition[] = [
  BoldPopStyle,
  EditorialHighlightStyle,
  KineticStackStyle,
  GlitchPulseStyle,
  MaskRevealStyle,
  ScaleToFillStyle,
  HyperOrbitStyle,
  LiquidPrismStyle,
  BrutalistPosterStyle,
  WarpTunnelStyle,
  QuantumShatterStyle,
  KineticCylinderStyle,
  LaserOscilloscopeStyle,
  CDDeckStyle,
  CassetteTapeStyle,
  SplitFlapStyle,
  Sharpie3DStyle,
  AICodeArtStyle,
  RhymeXRayStyle,
  PhysicsStageStyle,
  ConcertJumbotronStyle,
  SpiderVerseStyle,
];

export const STYLE_MAP: Record<ConcreteStyleId, LyricStyleDefinition> = {
  'bold-pop': BoldPopStyle,
  'editorial-highlight': EditorialHighlightStyle,
  'kinetic-stack': KineticStackStyle,
  'glitch-pulse': GlitchPulseStyle,
  'mask-reveal': MaskRevealStyle,
  'scale-to-fill': ScaleToFillStyle,
  'hyper-orbit': HyperOrbitStyle,
  'liquid-prism': LiquidPrismStyle,
  'brutalist-poster': BrutalistPosterStyle,
  'warp-tunnel': WarpTunnelStyle,
  'quantum-shatter': QuantumShatterStyle,
  'kinetic-cylinder': KineticCylinderStyle,
  'laser-oscilloscope': LaserOscilloscopeStyle,
  'cd-deck': CDDeckStyle,
  'cassette-tape': CassetteTapeStyle,
  'split-flap': SplitFlapStyle,
  'sharpie-3d': Sharpie3DStyle,
  'ai-code-art': AICodeArtStyle,
  'rhyme-xray': RhymeXRayStyle,
  'physics-stage': PhysicsStageStyle,
  'concert-jumbotron': ConcertJumbotronStyle,
  'spider-verse': SpiderVerseStyle,
};

export function getStyleById(id: ConcreteStyleId): LyricStyleDefinition {
  return STYLE_MAP[id] ?? BoldPopStyle;
}
