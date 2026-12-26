import './react.js';
export const EXAMINER_OPERATORS = {
    PSY_01_INST_SWAP: {
        code: 'PSY_01',
        label: 'Nodal / Authority Swap',
        shortLabel: 'Ministry / Nodal Swap',
        description: 'Swaps implementing Ministry, regulator, or appointing authority.',
    },
    PSY_02_QUAL_POLARITY: {
        code: 'PSY_02',
        label: 'Extreme Qualifier Trap',
        shortLabel: 'Extreme Qualifier',
        description: 'Injects absolute determiners (only, all, never, drastically) into conditional rules.',
    },
    PSY_03_LEGAL_TIER: {
        code: 'PSY_03',
        label: 'Legal Tier Shift',
        shortLabel: 'Legal Tier Shift',
        description: 'Misattributes legal origin across Constitutional, Statutory, Executive, or Judicial tiers.',
    },
    PSY_04_CAUSAL_INV: {
        code: 'PSY_04',
        label: 'Causal / Schedule Inversion',
        shortLabel: 'Schedule / Causal Inversion',
        description: 'Inverts schedule references, mechanisms, or proportional relationships.',
    },
    PSY_05_SCOPE_MUTATE: {
        code: 'PSY_05',
        label: 'Scope / Trend Mutation',
        shortLabel: 'Scope / Trend Mutation',
        description: 'Mutates numerical thresholds, tenures, eligibility bounds, or monotonic trends.',
    },
    PSY_06_PAIR_DECOY: {
        code: 'PSY_06',
        label: 'Pair-Matrix Neutralizer',
        shortLabel: 'Pair Matrix Decoy',
        description: 'Pair-matching structure (only one pair / two pairs) that neutralizes 50:50 elimination.',
    },
    PSY_07_TRUE_NON_CAUSAL: {
        code: 'PSY_07',
        label: 'True-Fact Non-Causal Decoy',
        shortLabel: 'Non-Causal Decoy',
        description: 'Both statements are factually true, but Statement-II is not the causal explanation.',
    },
};
