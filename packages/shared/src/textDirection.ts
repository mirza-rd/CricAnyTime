/**
 * Fallback: read a shot's direction from commentary words when the source has no wagon-wheel data.
 * Angles are for a right-handed batter (0 = straight, positive = off side). Mirror for left-handers.
 */
interface Rule {
  re: RegExp;
  position: string;
  angle: number;
  /** Typical distance as a share of the boundary. */
  distance: number;
}

// Order matters: more specific phrases first.
const RULES: Rule[] = [
  { re: /\bdeep[- ]backward[- ]square(?:[- ]leg)?\b/, position: 'deep backward square leg', angle: -115, distance: 1 },
  { re: /\bbackward[- ]square(?:[- ]leg)?\b/, position: 'backward square leg', angle: -115, distance: 0.6 },
  { re: /\bdeep[- ]square[- ]leg\b/, position: 'deep square leg', angle: -95, distance: 1 },
  { re: /\bsquare[- ]leg\b/, position: 'square leg', angle: -95, distance: 0.5 },
  { re: /\bshort[- ]fine(?:[- ]leg)?\b/, position: 'short fine leg', angle: -160, distance: 0.4 },
  { re: /\bfine[- ]leg\b/, position: 'fine leg', angle: -150, distance: 1 },
  { re: /\bdeep[- ]mid[- ]?wicket\b/, position: 'deep midwicket', angle: -65, distance: 1 },
  { re: /\bcow[- ]corner\b/, position: 'cow corner', angle: -50, distance: 1 },
  { re: /\bmid[- ]?wicket\b/, position: 'midwicket', angle: -70, distance: 0.55 },
  { re: /\blong[- ]on\b/, position: 'long-on', angle: -15, distance: 1 },
  { re: /\bmid[- ]on\b/, position: 'mid-on', angle: -25, distance: 0.45 },
  { re: /\blong[- ]off\b/, position: 'long-off', angle: 15, distance: 1 },
  { re: /\bmid[- ]off\b/, position: 'mid-off', angle: 25, distance: 0.45 },
  { re: /\bextra[- ]cover\b/, position: 'extra cover', angle: 50, distance: 0.6 },
  { re: /\bdeep[- ]cover\b/, position: 'deep cover', angle: 65, distance: 1 },
  { re: /\bcover[- ]point\b/, position: 'cover point', angle: 85, distance: 0.55 },
  { re: /\bcovers?\b/, position: 'cover', angle: 70, distance: 0.55 },
  { re: /\bdeep[- ]point\b/, position: 'deep point', angle: 95, distance: 1 },
  { re: /\bbackward[- ]point\b/, position: 'backward point', angle: 115, distance: 0.5 },
  { re: /\bpoint\b/, position: 'point', angle: 95, distance: 0.5 },
  { re: /\bshort[- ]third(?:[- ]man)?\b/, position: 'short third man', angle: 145, distance: 0.5 },
  { re: /\bthird[- ]man\b/, position: 'third man', angle: 150, distance: 1 },
  { re: /\bgully\b/, position: 'gully', angle: 130, distance: 0.25 },
  { re: /\bslips?\b/, position: 'slip', angle: 160, distance: 0.15 },
  { re: /\b(keeper|edged behind|behind the stumps)\b/, position: 'keeper', angle: 175, distance: 0.08 },
  { re: /\b(straight down the ground|down the ground|straight back|past the bowler)\b/, position: 'straight', angle: 0, distance: 1 },
];

const AIRBORNE = /\b(lofted|in the air|over (?:the )?(?:top|long|mid|cover|square|fine|deep|cow|point|third)|skied|top[- ]edge|launch|into the stands|six)\b/;

export interface TextDirection {
  position: string;
  angleDeg: number;
  distance: number;
  airborne: boolean;
}

export function directionFromText(text: string, leftHanded = false): TextDirection | null {
  const t = text.toLowerCase();
  for (const r of RULES) {
    if (r.re.test(t)) {
      return {
        position: r.position,
        angleDeg: leftHanded ? -r.angle : r.angle,
        distance: r.distance,
        airborne: AIRBORNE.test(t),
      };
    }
  }
  return null;
}
