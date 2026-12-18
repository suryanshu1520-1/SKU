import type { PhenomenonRecord } from '../../data/earth-systems/phenomenaCatalogue';

/** Which "Show me" a phenomenon gets: the real tool, or just the place and season. */
export function showMeKind(p: PhenomenonRecord): 'tool' | 'scene' {
  if (p.tool === 'sail_it_yourself') return 'tool';
  if (p.tool === 'phase_dial') {
    const dial = p.show_me_preset.tool_params.dial;
    return dial === 'enso' || dial === 'iod' ? 'tool' : 'scene';
  }
  return 'scene';
}
