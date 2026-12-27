import { POLICY_FILES, type PolicyFile } from '../data/policy-files.js';

interface Story {
  headline: string;
  coverage_scope?: string;
  summary?: { bullets?: string[] } | null;
}

interface Matcher {
  /** The policy's own name. In the headline it is enough by itself. */
  names: RegExp;
  /** A broad word in the headline counts only when the summary also has one of `alongside`. */
  subject?: RegExp;
  alongside?: RegExp;
  /** Set when even two mentions in the summary can be about something else, such as a rally. */
  headlineOnly?: boolean;
}

/**
 * One loose word used to be enough to file a story, which put 199 stories under
 * one bank rate. These ask for the policy's own name.
 */
const MATCHERS: Record<string, Matcher> = {
  'dpdp-act': {
    // Europe has a Data Protection Board too, and health records have consent managers.
    names: /\bDPDP\b|digital personal data protection|(?<!European )data protection board|डीपीडीपी|डिजिटल व्यक्तिगत डेटा संरक्षण/i,
    subject: /consent managers?\b|data protection|personal data/i,
    alongside: /\bDPDP\b|digital personal data protection|data protection board of india/i,
  },
  'green-hydrogen': {
    names: /green hydrogen|हरित हाइड्रोजन|ग्रीन हाइड्रोजन/i,
  },
  semicon: {
    names: /semicon (?:india|2\.0|mission)|india semiconductor mission|semiconductor mission|सेमीकॉन|सेमीकंडक्टर मिशन/i,
    subject: /semiconductor|\bchip(?:s|making)?\b|सेमीकंडक्टर/i,
    alongside: /\bOSAT\b|outsourced semiconductor assembly|\bATMP\b|\bfabs?\b|semicon (?:india|2\.0)|semiconductor mission/i,
  },
  'womens-reservation': {
    // “Nari Shakti” alone is also the name of rallies, awards and a youth event.
    names: /delimitation|women[’']?s[’']? reservation|nari shakti vandan|परिसीमन|महिला आरक्षण|नारी शक्ति वंदन/i,
    headlineOnly: true,
    subject: /\bwom[ae]n\b|\bbills?\b/i,
    alongside: /delimitation|women[’']?s[’']? reservation|nari shakti vandan|one[- ]third (?:of )?(?:the )?(?:seats|reservation)/i,
  },
  'labour-codes': {
    names: /labour codes?\b|code on wages|industrial relations code|code on social security|श्रम संहिता/i,
  },
  pmgsy: {
    names: /\bPMGSY\b|gram sadak yojana|ग्राम सड़क योजना/i,
  },
  pesa: {
    // Capitals only: “pesa” is money in Hindi.
    names: /\bPESA\b|Panchayats? \(?Extension to (?:the )?Scheduled Areas|पेसा (?:अधिनियम|कानून|नियम)/,
  },
  treds: {
    names: /\bTReDS\b|trade receivables (?:e-)?discounting/i,
  },
  'electric-cars': {
    names: /\bSPMEPCI\b|scheme to promote (?:the )?manufactur\w+ of electric passenger cars/i,
    subject: /electric (?:passenger )?cars?\b/i,
    alongside: /\bSPMEPCI\b|4,?150 crore/i,
  },
  namaste: {
    // Capitals, because the greeting is a word too. “Namaste Scheme” is safe either way.
    names: /\bNAMASTE\b|\b[Nn]amaste[’'”"]? [Ss]cheme|mechani[sz]ed sanitation ecosystem|नमस्ते योजना/,
    subject: /septic|sewer|sanitation workers?/i,
    alongside: /\bNAMASTE\b|manual scaveng|hazardous cleaning/,
  },
  caqm: {
    // Some briefs shorten the name to AQMC.
    names: /\bCAQM\b|\bAQMC\b|commission for air quality management|graded response action plan|वायु गुणवत्ता प्रबंधन आयोग/i,
    subject: /\bGRAP\b|air (?:quality|pollution)/,
    alongside: /\bCAQM\b|commission for air quality management/i,
  },
  'rural-jobs': {
    names: /G[ .-]?RAM[ .-]?G\b|guarantee for rozgar and ajeevika|जी[ -]राम[ -]जी/i,
    subject: /MGNREGA?S?\b|rural (?:jobs|employment)/i,
    alongside: /G[ .-]?RAM[ .-]?G\b|guarantee for rozgar and ajeevika/i,
  },
};

const FOREIGN = /^international$/i;

/** The policy file a story belongs to, or null. Null is the usual answer. */
export function policyFileFor(story: Story): PolicyFile | null {
  if (FOREIGN.test(story.coverage_scope ?? '')) return null;
  const headline = story.headline ?? '';
  const bullets = (story.summary?.bullets ?? []).filter((bullet): bullet is string => typeof bullet === 'string');
  for (const file of POLICY_FILES) {
    const matcher = MATCHERS[file.id];
    if (!matcher) continue;
    // A name in one line of the summary is a passing mention. In two, the story is about it.
    const named = matcher.names.test(headline)
      || (!matcher.headlineOnly && bullets.filter((bullet) => matcher.names.test(bullet)).length >= 2);
    const implied = matcher.subject?.test(headline) && bullets.some((bullet) => matcher.alongside?.test(bullet));
    if (named || implied) return file;
  }
  return null;
}

/** UPSC's "how many of the above" answer for a three-statement question. */
export function howManyCorrect(truth: boolean[]): 'Only one' | 'Only two' | 'All three' | 'None' {
  const count = truth.filter(Boolean).length;
  return (['None', 'Only one', 'Only two', 'All three'] as const)[count];
}

export function formatStepDate(date: string): string {
  if (date.length === 4) return date;
  const monthOnly = date.length === 7;
  return new Date(`${date}${monthOnly ? '-01' : ''}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: monthOnly ? undefined : 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}
