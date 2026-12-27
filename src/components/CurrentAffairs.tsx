import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { fetchWithAuth } from '../lib/api';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Newspaper } from 'lucide-react';
import DailyEdition from './DailyEdition';
import PolicyBrief from './PolicyBrief';
import type { BriefPracticeRequest } from '../lib/practice-launch';
import type { DailyChallengeBrief } from '../lib/dailyChallenge';
import NewsSignalCard from './NewsSignalCard';
import { getArticleQuizCompletion, QUIZ_PROGRESS_EVENT } from '../lib/quiz-progress';
import NewsSignalGrid from './NewsSignalGrid';
import DailyBriefHeader, { DailyBriefFilters, type BriefTimePreset, type BriefTrustFilter, type BriefView } from './DailyBriefHeader';
import PibDigestDialog from './PibDigestDialog';
import { EmptyState } from './shared';
import { Button, ErrorBanner, FetchState, Skeleton, type FetchStatus } from './ui';
import { runWithTimeout } from '../lib/useAsyncData';
import { getStoredVulnerabilityIndex } from '../lib/vulnerabilityIndex';
import { EXAMINER_OPERATORS, type ExaminerOperatorType } from '../types';
import { resolveArticleExamInsights } from '../lib/article-exam-insights';
import { classifyArticle, isInternationalArticle } from '../lib/article-classification';
import { selectClassifiedPage } from '../lib/article-feed-selection';

import prsVaultDossiers from '../data/prs-vault-dossiers.json';
import type { CandidatePreferences } from '../types';
import { matchOptionalRelevance } from '../lib/candidatePreferences';
import {
  slugify,
  getArticleUrl,
  getCanonicalArticleUrl,
  updateDocumentMeta,
  ROUTE_META_DEFAULTS,
} from '../lib/seo';
import {
  type VerifiedClaim,
  type ContestedClaim,
} from './TrustUI';
import { GroundingExplainerModal } from './GroundingExplainerModal';

interface RevisionTargets {
  data_metric?: string;
  nodal_body?: string;
  statutory_legal?: string;
}

interface MainsAnalysis {
  context?: string;
  core_implications?: string;
  way_forward?: string;
}

interface StaticLinkage {
  concept: string;
  textbook_context: string;
}

interface ThematicPillar {
  title: string;
  description: string;
}

export interface CurrentAffairsItem {
  id?: string;
  source: string;
  ministry: string;
  headline: string;
  url: string;
  coverage_scope?: 'india' | 'domestic' | 'international' | 'cross_border' | 'unclassified';
  content_version?: number;
  source_published_at?: string;
  story_id?: string;
  primary_operator?: ExaminerOperatorType;
  node_id?: string;
  chain_id?: string;
  ring_depth?: number;
  entity_slugs?: string[];
  historical_twin?: {
    id: string;
    year: number;
    stem: string;
    primary_operator: ExaminerOperatorType;
    statutory_anchor?: string;
  };
  summary: {
    bullets: string[];
    significance?: number;
    tags?: string[];
    prelims?: string;
    mains?: string;
    sources?: string[];
    cluster_size?: number;
    edition_date?: string;
    has_quiz?: boolean;
    claims?: VerifiedClaim[];
    grounding?: number;
    verification_method?: 'live_cite_or_drop_v1';
    contested?: ContestedClaim;
    revision_targets?: RevisionTargets;
    thematic_pillars?: ThematicPillar[];
    mains_analysis?: MainsAnalysis;
    static_linkages?: StaticLinkage[];
    prelims_trap_radar?: string;
    prelims_relevance?: 'HIGH' | 'MEDIUM' | 'LOW';
    mains_relevance?: 'HIGH' | 'MEDIUM' | 'LOW';
    india_posture?: 'party_signatory' | 'party_ratified' | 'non_party_commentator' | 'observer' | 'disputed_unspecified';
    posture_evidence_span?: string;
    accepted_match_key?: string;
  };
  created_at?: string;
}

export function getDispatchOperator(item: CurrentAffairsItem): ExaminerOperatorType {
  if (item.primary_operator) return item.primary_operator;
  const text = `${item.headline} ${item.summary?.bullets?.join(' ') || ''}`.toLowerCase();

  // 1. PSY_05_SCOPE_MUTATE: Outlays, multi-year timelines (FY27-32), percentages, targets, numbers
  if (/\b(\d+|crore|percent|percentage|fy\s*\d{2}|\d{4}[-–]\d{2,4}|target|outlay|allocation|threshold|increased|decreased|growth|tenure)\b/i.test(text)) {
    return 'PSY_05_SCOPE_MUTATE';
  }

  // 2. PSY_03_LEGAL_TIER: Constitutional, Statutory, Executive Resolution, or Section-8 Society status
  if (/\b(constitution|constitutional|statutory|act|bill|ordinance|resolution|section[- ]?8|cabinet resolution|treaty|court|schedule|tribunal)\b/i.test(text)) {
    return 'PSY_03_LEGAL_TIER';
  }

  // 3. PSY_02_QUAL_POLARITY: Restrictive determiners (only, all, every, never, strictly, mandatory)
  if (/\b(only|all|every|never|strictly|exclusively|prohibition|mandatory|immediate mandatory|immediate|none)\b/i.test(text)) {
    return 'PSY_02_QUAL_POLARITY';
  }

  // 4. PSY_01_INST_SWAP: Reserve strictly for dispatches with non-obvious nodal agencies, inter-ministerial SPVs, or regulatory overlaps
  if (/\b(nodal agency|implementing agency|spv|special purpose vehicle|birac|npci|nfra|dri|cbn|ism|india semiconductor mission|sebi vs rbi|cci|cag|regulatory overlap)\b/i.test(text)) {
    return 'PSY_01_INST_SWAP';
  }

  return 'PSY_04_CAUSAL_INV';
}

interface CurrentAffairsProps {
  userId: string;
  candidatePreferences?: CandidatePreferences;
  onLaunchPractice?: (request: string | BriefPracticeRequest) => void;
  onLaunchConveyor?: (brief?: DailyChallengeBrief) => void;
  onRequestLogin?: () => void;
}

const TOPICS: { id: string; label: string; subjectIds?: string[] }[] = [
  { id: 'ALL', label: 'All topics' },
  { id: 'Governance', label: 'Polity and governance', subjectIds: ['polity', 'governance', 'ethics'] },
  { id: 'Economy', label: 'Economy', subjectIds: ['banking', 'trade', 'economy', 'infrastructure'] },
  { id: 'SciTech', label: 'Science and defence', subjectIds: ['space', 'technology', 'security'] },
  { id: 'Environment', label: 'Environment and geography', subjectIds: ['environment', 'energy', 'agriculture', 'disaster', 'geography'] },
  { id: 'Social', label: 'Health, education and welfare', subjectIds: ['health', 'education', 'welfare'] },
];

const VIEW_PATH: Record<BriefView, string> = {
  latest: '/intelligence',
  track: '/intelligence',
  saved: '/intelligence',
  edition: '/daily-edition',
  international: '/intelligence/international',
  prs: '/prs',
};

const VIEW_META: Record<BriefView, string> = {
  latest: 'tracker', track: 'tracker', saved: 'tracker', edition: 'edition', international: 'international', prs: 'prs',
};

/** The dock names its tools after the actions, not the views. */
const DOCK_TOOL: Record<BriefView, string> = {
  latest: 'signals', track: 'signals', saved: 'saved', edition: 'edition', international: 'international', prs: 'prs',
};

const VIEW_KEY = 'tark_brief_view_mode';

function viewFromPath(path: string): BriefView | null {
  if (path.startsWith('/daily-edition')) return 'edition';
  if (path.startsWith('/prs')) return 'prs';
  if (/^\/(intelligence|news)\/international/.test(path)) return 'international';
  return null;
}

/** The topic and search words behind the paper and ministry landing pages. */
function filtersFromPath(path: string): { topic?: string; search?: string } {
  if (/\/gs-(2|ii)(\/|$)/.test(path)) return { topic: 'Governance' };
  if (/\/gs-(3|iii)(\/|$)/.test(path)) return { topic: 'Economy' };
  if (/\/gs-(4|iv)(\/|$)/.test(path)) return { search: 'Ethics' };
  if (/\/gs-(1|i)(\/|$)/.test(path)) return { search: 'GS-1' };
  const ministry = path.split('/ministry/')[1];
  const word = ministry?.split('-').find((part) => !['ministry', 'of', 'and', 'the', 'for'].includes(part));
  return word ? { search: word } : {};
}

const TOP_MINISTRIES = [
  'Ministry of Finance',
  'Ministry of Law and Justice',
  'Ministry of Electronics and Information Technology',
  'Ministry of Home Affairs',
  'Ministry of Defence',
  'Ministry of Environment, Forest and Climate Change',
  'Ministry of Health and Family Welfare',
  'Ministry of Commerce and Industry',
  'Ministry of Agriculture & Farmers Welfare',
  'Ministry of External Affairs',
];

export interface ParsedSyllabusTag {
  paper: string;
  topic: string;
  full: string;
}

export function parseSyllabusTag(rawTag: string): ParsedSyllabusTag {
  const clean = (rawTag || '').trim();
  if (!clean) return { paper: 'UPSC', topic: 'General Studies', full: clean };

  const match = clean.match(/^(GS[- ]?(?:I{1,3}|IV|[1-4])|CSAT|ESSAY|PRELIMS|MAINS)[:\s-]*(.*)/i);

  if (match) {
    let paper = match[1].toUpperCase().replace(/\s+/, '-');
    paper = paper
      .replace(/GS-?1\b/i, 'GS-I')
      .replace(/GS-?2\b/i, 'GS-II')
      .replace(/GS-?3\b/i, 'GS-III')
      .replace(/GS-?4\b/i, 'GS-IV');

    const remainder = match[2].trim();
    let topic = remainder;

    if (/SOCIAL SECTOR|HEALTH|EDUCATION|HUMAN RESOURCES/i.test(remainder)) {
      topic = 'Health & Social Sector';
    } else if (/SCIENCE AND TECHNOLOGY|APPLICATIONS IN EVERYDAY LIFE/i.test(remainder)) {
      topic = 'Science & Technology';
    } else if (/ENVIRONMENT|POLLUTION|BIODIVERSITY|CONSERVATION/i.test(remainder)) {
      topic = 'Ecology & Environment';
    } else if (/INDIAN CONSTITUTION|POLITY|PARLIAMENT|FEDERALISM/i.test(remainder)) {
      topic = 'Polity & Governance';
    } else if (/ECONOMIC DEVELOPMENT|INFLATION|GROWTH|FISCAL|AGRICULTURE/i.test(remainder)) {
      topic = 'Economy & Agriculture';
    } else if (/INTERNAL SECURITY|SECURITY CHALLENGES|DEFENCE|CYBER/i.test(remainder)) {
      topic = 'Internal Security';
    } else if (/INTERNATIONAL RELATIONS|BILATERAL|GLOBAL/i.test(remainder)) {
      topic = 'International Relations';
    } else if (/ETHICS|INTEGRITY|APTITUDE/i.test(remainder)) {
      topic = 'Ethics & Integrity';
    } else if (/DISASTER|DISASTER MANAGEMENT/i.test(remainder)) {
      topic = 'Disaster Management';
    } else if (remainder) {
      const firstChunk = remainder.split(/[-–;,]/)[0].trim();
      let formatted = firstChunk;
      if (formatted === formatted.toUpperCase() && formatted.length > 3) {
        formatted = formatted
          .toLowerCase()
          .split(' ')
          .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
          .join(' ');
      }
      topic = formatted.length > 24 ? formatted.slice(0, 22) + '…' : formatted;
    } else {
      topic = 'General Studies';
    }

    return { paper, topic, full: clean };
  }

  let formatted = clean;
  if (formatted === formatted.toUpperCase() && formatted.length > 3) {
    formatted = formatted
      .toLowerCase()
      .split(' ')
      .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(' ');
  }
  if (formatted.length > 22) formatted = formatted.slice(0, 20) + '…';

  return { paper: 'UPSC', topic: formatted, full: clean };
}

export default function CurrentAffairs({ userId, candidatePreferences, onLaunchPractice, onLaunchConveyor, onRequestLogin }: CurrentAffairsProps) {
  const [, setQuizProgressTick] = useState(0);
  useEffect(() => {
    const onUpdate = () => setQuizProgressTick((n) => n + 1);
    window.addEventListener(QUIZ_PROGRESS_EVENT, onUpdate);
    return () => window.removeEventListener(QUIZ_PROGRESS_EVENT, onUpdate);
  }, []);
  const [items, setItems] = useState<CurrentAffairsItem[]>([]);
  const vulnerabilityIndex = useMemo(() => getStoredVulnerabilityIndex(), []);
  const [feedStatus, setFeedStatus] = useState<FetchStatus>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 45;

  const [view, setView] = useState<BriefView>(() => {
    const fromPath = viewFromPath(window.location.pathname);
    if (fromPath) return fromPath;
    try {
      return window.location.pathname === '/intelligence' && localStorage.getItem(VIEW_KEY) === 'edition' ? 'edition' : 'latest';
    } catch {
      return 'latest';
    }
  });
  const [searchQuery, setSearchQuery] = useState(() => filtersFromPath(window.location.pathname).search ?? '');
  const [topic, setTopic] = useState(() => filtersFromPath(window.location.pathname).topic ?? 'ALL');
  const [selectedMinistry, setSelectedMinistry] = useState<string>('ALL');
  const [selectedSource, setSelectedSource] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [timePreset, setTimePreset] = useState<BriefTimePreset>('ALL');
  const [trustFilter, setTrustFilter] = useState<BriefTrustFilter>('ALL');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [expandedContextIds, setExpandedContextIds] = useState<Set<string>>(() => new Set());
  interface UserTelemetrySummary {
    totalAttempts: number;
    worstOperatorBleed: number;
    worstBleedOperator: ExaminerOperatorType | null;
  }
  const [userTelemetry, setUserTelemetry] = useState<UserTelemetrySummary | null>(null);

  // Load candidate psyche autopsy for personal trap radar
  useEffect(() => {
    if (userId && userId !== 'guest' && userId !== '00000000-0000-0000-0000-000000000000') {
      fetchWithAuth(`/api/analytics/examiner-psyche/user-autopsy/${userId}`)
        .then((res) => res.json())
        .then((json) => {
          if (json.success && json.data) {
            const wb = json.data.worstBleedOperator;
            setUserTelemetry({
              totalAttempts: json.data.totalAttempts || 0,
              worstOperatorBleed: wb ? -Math.abs(wb.totalBleedMarks) : 0,
              worstBleedOperator: wb?.operator || null,
            });
          }
        })
        .catch(() => {});
    }
  }, [userId]);

  const hasSufficientTelemetry =
    Boolean(userTelemetry) &&
    (userTelemetry?.totalAttempts ?? 0) >= 3 &&
    (userTelemetry?.worstOperatorBleed ?? 0) < 0;

  const isPersonalBlindSpot = (operator?: ExaminerOperatorType | null) =>
    hasSufficientTelemetry &&
    Boolean(operator) &&
    userTelemetry?.worstBleedOperator === operator;

  // Remember whether they prefer the day's edition, and tell the dock which view is showing.
  useEffect(() => {
    try {
      if (view === 'edition' || view === 'latest') localStorage.setItem(VIEW_KEY, view === 'edition' ? 'edition' : 'signals');
    } catch {
      /* private browsing */
    }
    window.dispatchEvent(new CustomEvent('tark:brief-state', { detail: DOCK_TOOL[view] }));
  }, [view]);
  useEffect(() => () => {
    window.dispatchEvent(new CustomEvent('tark:brief-state', { detail: null }));
  }, []);

  const showView = useCallback((next: BriefView) => {
    if (window.location.pathname !== VIEW_PATH[next]) window.history.pushState(null, '', VIEW_PATH[next]);
    updateDocumentMeta(ROUTE_META_DEFAULTS[VIEW_META[next]]);
    setSelectedDossier(null);
    setPage(0);
    setView(next);
  }, []);

  const applyTimePreset = (preset: BriefTimePreset) => {
    setTimePreset(preset);
    const now = new Date();
    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'TODAY') {
      const todayStr = now.toISOString().split('T')[0];
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'WEEK') {
      const pastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      setStartDate(pastWeek.toISOString().split('T')[0]);
      setEndDate(now.toISOString().split('T')[0]);
    } else if (preset === 'MONTH') {
      const pastMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      setStartDate(pastMonth.toISOString().split('T')[0]);
      setEndDate(now.toISOString().split('T')[0]);
    }
  };

  // Available options
  const [ministries, setMinistries] = useState<string[]>([]);
  const [sources, setSources] = useState<string[]>([]);

  // Bookmarking State
  const [savedArticleIds, setSavedArticleIds] = useState<Set<string>>(new Set());
  const [savingArticleIds, setSavingArticleIds] = useState<Set<string>>(new Set());
  const [toastMsg, setToastMsg] = useState('');

  // Active Dossier Modal
  const [selectedDossier, setSelectedDossier] = useState<CurrentAffairsItem | null>(null);
  const hasInitialMounted = useRef(false);

  // The Back button moves between views, and out of an open brief.
  useEffect(() => {
    const onPopState = () => {
      const { pathname, search } = window.location;
      if (!/^\/(intelligence|news|daily-edition|prs)/.test(pathname)) return;
      const params = new URLSearchParams(search);
      const isBrief = params.has('id') || /^\/prs\/./.test(pathname) || /^\/(intelligence|news)\/(?!international|gs-|ministry\/)./.test(pathname);
      if (isBrief) return;
      setSelectedDossier(null);
      setView(viewFromPath(pathname) ?? 'latest');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Open the brief named in the address
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const pathname = window.location.pathname;
      const params = new URLSearchParams(window.location.search);
      const targetId = params.get('id') || params.get('article');

      let resolvedId = targetId;
      if (!resolvedId && pathname.startsWith('/prs/')) {
        const seg = pathname.split('/')[2];
        if (seg) resolvedId = seg;
      } else if (!resolvedId && (pathname.startsWith('/intelligence/') || pathname.startsWith('/news/'))) {
        const seg = pathname.split('/')[2]?.split('?')[0];
        if (seg && !seg.startsWith('gs-') && seg !== 'ministry' && seg !== 'international') {
          resolvedId = seg;
        }
      }

      // Canonical clean-path URLs embed the uuid as `slug--uuid`.
      if (resolvedId) {
        const embedded = resolvedId.match(/--([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
        if (embedded) resolvedId = embedded[1];
      }

      if (resolvedId && !selectedDossier) {
        // First check PRS Vault
        const matchedPrs = (prsVaultDossiers as unknown as CurrentAffairsItem[]).find(
          (p) => p.id === resolvedId || slugify(p.headline) === resolvedId || slugify(p.id || '') === resolvedId
        );
        if (matchedPrs) {
          setSelectedDossier(matchedPrs);
          return;
        }

        // Check if already in items
        const matchedItem = items.find(
          (it) => it.id === resolvedId || slugify(it.headline) === resolvedId || slugify(it.id || '') === resolvedId
        );
        if (matchedItem) {
          setSelectedDossier(matchedItem);
          return;
        }

        // Fetch directly from Supabase
        (async () => {
          try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedId);
            let matchedData: CurrentAffairsItem | null = null;
            if (isUuid) {
              const { data, error } = await supabase
                .from('current_affairs')
                .select('*')
                .eq('id', resolvedId)
                .maybeSingle();
              if (!error && data) matchedData = data as CurrentAffairsItem;
            }
            if (!matchedData) {
              const { data, error } = await supabase
                .from('current_affairs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(200);
              if (!error && data) {
                const found = data.find((d: any) => slugify(d.headline) === resolvedId || d.id === resolvedId);
                if (found) matchedData = found as CurrentAffairsItem;
              }
            }
            if (matchedData) {
              setSelectedDossier(matchedData);
            }
          } catch (fetchErr) {
            console.warn('Failed to resolve deep-link dossier:', fetchErr);
          }
        })();
      }
    } catch {
      // ignore
    }
  }, [items]);

  // Synchronize browser URL bar and meta tags when a dossier opens or closes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (selectedDossier) {
      hasInitialMounted.current = true;
      const artUrl = getArticleUrl(selectedDossier);
      if (window.location.pathname + window.location.search !== artUrl) {
        window.history.pushState(null, '', artUrl);
      }
      updateDocumentMeta({
        title: `${selectedDossier.headline} — UPSC Policy Intelligence & Prelims Analysis | Tark`,
        description: (selectedDossier.summary?.bullets || []).slice(0, 2).join(' ') || selectedDossier.summary?.prelims || selectedDossier.headline,
        canonicalPath: artUrl,
      });
    } else {
      // Only rewrite URL if the user previously had a dossier open and closed it
      if (!hasInitialMounted.current) {
        hasInitialMounted.current = true;
        return;
      }
      const isSubRoute = window.location.pathname.startsWith('/intelligence/gs-') || 
                         window.location.pathname.startsWith('/intelligence/ministry/') ||
                         window.location.pathname.startsWith('/intelligence/international') ||
                         window.location.pathname.startsWith('/daily-edition');
      if (isSubRoute) return;

      if (window.location.pathname.startsWith('/intelligence/') || window.location.pathname.startsWith('/prs/')) {
        window.history.pushState(null, '', VIEW_PATH[view]);
        updateDocumentMeta(ROUTE_META_DEFAULTS[VIEW_META[view]]);
      }
    }
  }, [selectedDossier?.id]);

  const handleShareArticle = async (item: CurrentAffairsItem, e?: React.MouseEvent, copyOnly = false) => {
    if (e) e.stopPropagation();
    const shareUrl = getCanonicalArticleUrl(item);
    const shareText = `${item.headline} (${item.source} · ${item.ministry})\nRead high-yield Prelims pointers and Mains analysis on Tark:`;

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setToastMsg('Link copied');
      } catch {
        // fallback
      }
    }

    if (navigator.share && !copyOnly) {
      try {
        await navigator.share({
          title: item.headline,
          text: shareText,
          url: shareUrl,
        });
      } catch {
        // ignore share cancellation
      }
    }
  };

  const [showGrounding, setShowGrounding] = useState(false);

  const [showPibModal, setShowPibModal] = useState(false);

  // Toast Auto-dismiss
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(''), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Fetch saved bookmarks
  useEffect(() => {
    if (!userId || userId === 'guest') return;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('saved_articles')
          .select('article_id')
          .eq('user_id', userId);

        if (!error && data) {
          setSavedArticleIds(new Set(data.map((row) => row.article_id)));
        }
      } catch (err) {
        console.warn('Error fetching saved article IDs:', err);
      }
    })();
  }, [userId]);

  // The feed has three sources of rows: everything but PRS, PRS alone, and international stories.
  const scope = view === 'prs' || view === 'international' ? view : 'feed';
  const latestRequest = useRef(0);
  const activeControllerRef = useRef<AbortController | null>(null);
  const fetchPolicyData = useCallback(async (
    showSkeleton = true,
    filterStartDate?: string,
    filterEndDate?: string,
    pageIndex = 0,
    filterMinistry = 'ALL',
    filterSource = 'ALL'
  ) => {
    const request = ++latestRequest.current;
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    if (pageIndex === 0) {
      setLoadingMore(false);
      setLoadMoreFailed(false);
      if (showSkeleton) setFeedStatus('loading');
    } else {
      setLoadingMore(true);
      setLoadMoreFailed(false);
    }

    try {
      const { data, more } = await runWithTimeout(
        async (signal) => {
          const makeQuery = () => {
            let query = supabase
              .from('current_affairs')
              .select('*')
              .neq('source', 'PIB_Digest');

            if (scope === 'prs') {
              // Strictly fetch PRS Legislative Research items only
              query = query.eq('source', 'PRS');
            } else if (scope === 'international') {
              if (filterSource !== 'ALL') query = query.eq('source', filterSource);
            } else {
              // Daily current affairs feed NEVER contains PRS
              if (filterSource === 'ALL') {
                query = query.neq('source', 'PRS');
              } else {
                query = query.eq('source', filterSource);
              }
            }

            if (filterMinistry !== 'ALL') {
              query = query.eq('ministry', filterMinistry);
            }
            if (filterStartDate) {
              query = query.gte('created_at', filterStartDate);
            }
            if (filterEndDate) {
              const endInclusive = new Date(filterEndDate);
              endInclusive.setDate(endInclusive.getDate() + 1);
              query = query.lt('created_at', endInclusive.toISOString().split('T')[0]);
            }
            return query
              .order('created_at', { ascending: false })
              .order('id', { ascending: false })
              .abortSignal(signal);
          };

          const from = pageIndex * PAGE_SIZE;
          const to = from + PAGE_SIZE - 1;

          if (scope === 'international') {
            const pageResult = await selectClassifiedPage<CurrentAffairsItem>({
              scope: 'international',
              offset: from,
              limit: PAGE_SIZE,
              fetchBatch: async (offset, size) => {
                const result = await makeQuery().range(offset, offset + size - 1);
                if (result.error) throw result.error;
                return result.data || [];
              },
            });
            return { data: pageResult.items, more: pageResult.hasMore };
          }

          const result = await makeQuery().range(from, to);
          if (result.error) throw result.error;
          const rows = (result.data || []) as CurrentAffairsItem[];
          return { data: rows, more: rows.length === PAGE_SIZE };
        },
        { signal: controller.signal }
      );

      if (request !== latestRequest.current) return;

      let finalData = data;
      if (scope === 'prs' && pageIndex === 0) {
        const liveUrls = new Set(data.map((d: any) => d.url));
        const supplementary = (prsVaultDossiers as unknown as CurrentAffairsItem[]).filter(
          (item) => !liveUrls.has(item.url)
        );
        finalData = [...data, ...supplementary];
      }

      if (pageIndex === 0) {
        setItems(finalData);
      } else {
        setItems((prev) => [...prev, ...finalData]);
      }

      setHasMore(more);
      setFeedStatus('success');

      const uniqueMinistries = Array.from(new Set(finalData.map((item: any) => item.ministry).filter(Boolean))) as string[];
      const uniqueSources = Array.from(new Set(finalData.map((item: any) => item.source).filter(Boolean))) as string[];

      if (pageIndex === 0 && filterMinistry === 'ALL' && filterSource === 'ALL' && !filterStartDate && !filterEndDate) {
        setMinistries(uniqueMinistries.sort());
        setSources(uniqueSources.sort());
      } else {
        setMinistries((prev) => Array.from(new Set([...prev, ...uniqueMinistries])).sort());
        setSources((prev) => Array.from(new Set([...prev, ...uniqueSources])).sort());
      }
    } catch (err: any) {
      if (request !== latestRequest.current) return;
      console.error('Error fetching current affairs:', err);
      if (pageIndex === 0) {
        setFeedStatus('error');
      } else {
        setLoadMoreFailed(true);
      }
    } finally {
      if (request === latestRequest.current) {
        setLoadingMore(false);
      }
    }
  }, [scope]);

  useEffect(() => {
    void fetchPolicyData(true, startDate || undefined, endDate || undefined, page, selectedMinistry, selectedSource);
    return () => {
      activeControllerRef.current?.abort();
    };
  }, [fetchPolicyData, startDate, endDate, page, selectedMinistry, selectedSource]);

  const retryFeed = useCallback(() => {
    void fetchPolicyData(true, startDate || undefined, endDate || undefined, page, selectedMinistry, selectedSource);
  }, [fetchPolicyData, startDate, endDate, page, selectedMinistry, selectedSource]);

  const loading = feedStatus === 'loading';

  // Toggle Bookmark
  const toggleBookmark = async (articleId: string) => {
    if (!articleId) return;
    if (!userId || userId === 'guest') {
      setToastMsg('Sign in to save briefs.');
      return;
    }

    const isSaved = savedArticleIds.has(articleId);
    let resolvedUserId = userId;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) resolvedUserId = session.user.id;
    } catch {
      // fallback
    }

    // Optimistic Update
    setSavedArticleIds((prev) => {
      const next = new Set(prev);
      if (isSaved) next.delete(articleId);
      else next.add(articleId);
      return next;
    });

    setSavingArticleIds((prev) => new Set(prev).add(articleId));

    try {
      if (isSaved) {
        const { error } = await supabase
          .from('saved_articles')
          .delete()
          .eq('user_id', resolvedUserId)
          .eq('article_id', articleId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('saved_articles')
          .insert({ user_id: resolvedUserId, article_id: articleId });
        if (error) throw error;
        setToastMsg('Saved. Find it in your profile.');
      }
    } catch (err) {
      console.error('Bookmark error:', err);
      setSavedArticleIds((prev) => {
        const next = new Set(prev);
        if (isSaved) next.add(articleId);
        else next.delete(articleId);
        return next;
      });
      setToastMsg(isSaved ? 'Could not remove bookmark. Please try again.' : 'Could not save brief. Please try again.');
    } finally {
      setSavingArticleIds((prev) => {
        const next = new Set(prev);
        next.delete(articleId);
        return next;
      });
    }
  };

  // Filter & Search computation
  const displayedItems = useMemo(() => {
    let list = items;

    if (view === 'saved') {
      list = list.filter((item) => item.id && savedArticleIds.has(item.id));
    } else if (view === 'prs') {
      list = list.filter((item) => item.source === 'PRS');
    } else if (view === 'international') {
      list = list.filter(isInternationalArticle);
    } else if (view === 'track' && candidatePreferences) {
      list = list.filter((item) => {
        const syn = matchOptionalRelevance(item.headline, item.summary?.bullets, candidatePreferences.optionalSubject);
        if (syn.matches) return true;
        const papers: Record<string, 'gs1' | 'gs2' | 'gs3' | 'gs4'> = { 'GS-I': 'gs1', 'GS-II': 'gs2', 'GS-III': 'gs3', 'GS-IV': 'gs4' };
        const classification = classifyArticle(item);
        return [classification.primary, ...classification.secondary].some(subject => subject && candidatePreferences.focusPillars?.includes(papers[subject.paper]));
      });
    }

    const subjectIds = TOPICS.find((option) => option.id === topic)?.subjectIds;
    if (subjectIds) {
      list = list.filter((item) => {
        const classification = classifyArticle(item);
        return [classification.primary, ...classification.secondary].some((subject) => subject && subjectIds.includes(subject.id));
      });
    }

    // 2. Trust / Grounding Filter
    if (trustFilter === 'HIGH_GROUNDING') {
      list = list.filter((item) => (item.summary?.grounding ?? 0) >= 90);
    } else if (trustFilter === 'CONTESTED') {
      list = list.filter((item) => !!item.summary?.contested);
    }

    // 3. Source Filter
    if (view !== 'prs' && selectedSource !== 'ALL') {
      list = list.filter((item) => item.source?.toUpperCase() === selectedSource.toUpperCase());
    }

    // 4. Ministry Filter
    if (selectedMinistry !== 'ALL') {
      list = list.filter((item) => item.ministry === selectedMinistry);
    }

    // 5. Search Query Filtering
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (item) =>
          item.headline?.toLowerCase().includes(q) ||
          item.ministry?.toLowerCase().includes(q) ||
          item.source?.toLowerCase().includes(q) ||
          item.summary?.bullets?.some((b) => b.toLowerCase().includes(q))
      );
    }

    return list;
  }, [items, view, topic, candidatePreferences, searchQuery, trustFilter, selectedSource, selectedMinistry, savedArticleIds]);

  const leadItem = displayedItems[0] || null;
  const standardItems = displayedItems.slice(1);

  const resetAllFilters = () => {
    setSelectedMinistry('ALL');
    setSelectedSource('ALL');
    setTimePreset('ALL');
    setTrustFilter('ALL');
    setStartDate('');
    setEndDate('');
    setTopic('ALL');
    setSearchQuery('');
    setPage(0);
  };

  // The dock's Daily Brief tools
  useEffect(() => {
    const handleBriefAction = (event: Event) => {
      const action = (event as CustomEvent<string>).detail;
      if (action === 'pib') setShowPibModal(true);
      else if (action === 'signals') showView('latest');
      else if (action === 'filters') {
        if (view === 'edition') showView('latest');
        setSelectedDossier(null);
        setIsFilterDrawerOpen((open) => !open);
      } else if (action in VIEW_PATH) showView(action as BriefView);
    };
    window.addEventListener('tark:brief-action', handleBriefAction);
    return () => window.removeEventListener('tark:brief-action', handleBriefAction);
  }, [showView, view]);

  const renderSignalCard = (item: CurrentAffairsItem, articleId: string, lead = false) => {
    const operator = getDispatchOperator(item);
    const operatorMeta = EXAMINER_OPERATORS[operator];
    const twin = item.historical_twin;
    const statutoryAnchor = twin?.statutory_anchor;
    const optional = candidatePreferences
      ? matchOptionalRelevance(item.headline, item.summary?.bullets, candidatePreferences.optionalSubject)
      : null;
    const examInsights = resolveArticleExamInsights(item);

    return (
      <NewsSignalCard
        key={articleId}
        item={item}
        articleId={articleId}
        lead={lead}
        saved={savedArticleIds.has(item.id || '')}
        saving={savingArticleIds.has(item.id || '')}
        practiced={getArticleQuizCompletion(item.url)}
        contextOpen={expandedContextIds.has(articleId)}
        onToggleContext={() => setExpandedContextIds((current) => {
          const next = new Set(current);
          if (next.has(articleId)) next.delete(articleId);
          else next.add(articleId);
          return next;
        })}
        onOpen={() => setSelectedDossier(item)}
        onSave={() => { void toggleBookmark(item.id || ''); }}
        onShare={(event) => { void handleShareArticle(item, event); }}
        onGrounding={() => setShowGrounding(true)}
        examContext={(
          <div className="news-signal__exam-details">
            <dl className="news-signal__facts">
              {examInsights.status === 'ready' && examInsights.facts.length > 0 ? (
                <div>
                  <dt>What to remember</dt>
                  <dd>
                    <ul className="news-signal__insights-list">
                      {examInsights.facts.map((fact) => (
                        <li key={fact.id} className="news-signal__insight-item">
                          {fact.label && <strong className="news-signal__insight-label">{fact.label}: </strong>}
                          <span>{fact.statement}</span>
                          {fact.evidence?.length > 0 && fact.evidence[0].quote && (
                            <span
                              className="news-signal__evidence-tag"
                              title={`Source excerpt: "${fact.evidence[0].quote}"`}
                            >
                              In the source
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                    {examInsights.distinction && (
                      <div className="news-signal__insight-distinction">
                        <strong>Read carefully:</strong> {examInsights.distinction.statement}
                      </div>
                    )}
                  </dd>
                </div>
              ) : item.primary_operator ? (
                <div>
                  <dt>Exam focus</dt>
                  <dd>
                    <strong>{operatorMeta.label}</strong>{isPersonalBlindSpot(operator) && <>. You lose the most marks here.</>}
                  </dd>
                </div>
              ) : null}
              {optional?.matches && <div><dt>Optional subject</dt><dd>{optional.optionalName}, Paper 2</dd></div>}
            </dl>
            {twin && (
              <section className="news-signal__historical">
                <h4>Asked like this in Prelims {twin.year}</h4>
                <blockquote>{twin.stem}</blockquote>
                {statutoryAnchor && <p><strong>Based on:</strong> {statutoryAnchor}</p>}
              </section>
            )}
          </div>
        )}
      />
    );
  };

  const filtered = topic !== 'ALL' || selectedMinistry !== 'ALL' || selectedSource !== 'ALL' || timePreset !== 'ALL' || trustFilter !== 'ALL' || searchQuery.trim() !== '';

  return (
    <div className="w-full">
      <DailyBriefHeader
        view={view}
        showTrack={Boolean(candidatePreferences)}
        metrics={vulnerabilityIndex}
        onView={showView}
        onInspectGrounding={() => setShowGrounding(true)}
        onOpenPib={() => setShowPibModal(true)}
        onLaunchPractice={onLaunchPractice ? () => onLaunchPractice('CURRENT_AFFAIRS') : undefined}
        onLaunchConveyor={onLaunchConveyor ? () => onLaunchConveyor() : undefined}
      />

      {view === 'edition' ? (
        <DailyEdition userId={userId} onOpenArenaQuiz={() => onLaunchPractice?.('CURRENT_AFFAIRS')} onBrowse={() => showView('latest')} onRequestLogin={onRequestLogin} />
      ) : (
        <>
          <DailyBriefFilters
            topics={TOPICS}
            ministries={[...TOP_MINISTRIES, ...ministries]}
            ministryCounts={items.reduce<Record<string, number>>((counts, item) => {
              counts[item.ministry] = (counts[item.ministry] || 0) + 1;
              return counts;
            }, {})}
            sources={sources}
            topic={topic}
            source={selectedSource}
            fixedSource={view === 'prs'}
            ministry={selectedMinistry}
            time={timePreset}
            trust={trustFilter}
            startDate={startDate}
            endDate={endDate}
            search={searchQuery}
            open={isFilterDrawerOpen}
            resultCount={displayedItems.length}
            loading={loading}
            onTopic={(value) => { setTopic(value); setPage(0); }}
            onSource={(value) => { setSelectedSource(value); setPage(0); }}
            onMinistry={(value) => { setSelectedMinistry(value); setPage(0); }}
            onTime={(value) => { applyTimePreset(value); setPage(0); }}
            onTrust={setTrustFilter}
            onStartDate={(value) => { setStartDate(value); setPage(0); }}
            onEndDate={(value) => { setEndDate(value); setPage(0); }}
            onSearch={setSearchQuery}
            onToggle={() => setIsFilterDrawerOpen(!isFilterDrawerOpen)}
            onReset={resetAllFilters}
          />

          <FetchState
            status={feedStatus}
            className="mb-6"
            loading={
              <div className="space-y-5" role="status" aria-label="Loading briefs">
                <span className="sr-only">Loading briefs</span>
                <Skeleton className="h-56 w-full rounded-lg" />
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {[0, 1, 2].map((n) => <Skeleton key={n} className="h-52 rounded-lg" />)}
                </div>
              </div>
            }
            errorMessage="The briefs didn't load. Check your connection and try again."
            onRetry={retryFeed}
            isEmpty={displayedItems.length === 0}
            empty={
              <EmptyState
                icon={view === 'saved' && !filtered ? Bookmark : Newspaper}
                title={filtered ? 'Nothing matches' : view === 'saved' ? 'Nothing saved yet' : 'No briefs yet'}
                description={
                  filtered
                    ? 'Try a different search, or clear the filters.'
                    : view === 'saved'
                      ? 'Use the bookmark on any brief to keep it here.'
                      : view === 'track'
                        ? 'None of the recent stories touch your papers. New ones arrive through the day.'
                        : 'New stories arrive through the day.'
                }
                actionText={filtered ? 'Clear the filters' : view === 'latest' ? undefined : 'See the latest briefs'}
                onAction={filtered ? resetAllFilters : () => showView('latest')}
              />
            }
          >
            <div className="news-signal-stream">
              {leadItem && renderSignalCard(leadItem, leadItem.id || leadItem.url || 'lead', true)}
              {standardItems.length > 0 && (
                <NewsSignalGrid>
                  {standardItems.map((item, index) => renderSignalCard(item, item.id || item.url || `item-${index}`))}
                </NewsSignalGrid>
              )}
              {loadMoreFailed && (
                <ErrorBanner
                  className="mt-4"
                  message="Older briefs didn't load. Check your connection and try again."
                  onRetry={retryFeed}
                />
              )}
              {hasMore && !loadMoreFailed && (
                <div className="flex justify-center pt-4">
                  <Button loading={loadingMore} onClick={() => setPage((prev) => prev + 1)}>Show older briefs</Button>
                </div>
              )}
            </div>
          </FetchState>
        </>
      )}

      {/* Full brief: a continuous, navigable study note. */}
      <AnimatePresence>
        {selectedDossier && (
          <PolicyBrief
            key={selectedDossier.id || selectedDossier.url}
            item={selectedDossier}
            syllabusTags={(() => {
              const { primary, secondary } = classifyArticle(selectedDossier);
              return [primary, ...secondary].filter(subject => subject !== null).map(subject => ({ paper: subject.paper, topic: subject.topic, full: `${subject.paper} · ${subject.topic}` }));
            })()}
            saved={savedArticleIds.has(selectedDossier.id || '')}
            saving={savingArticleIds.has(selectedDossier.id || '')}
            practiced={getArticleQuizCompletion(selectedDossier.url)}
            onClose={() => setSelectedDossier(null)}
            onSave={() => toggleBookmark(selectedDossier.id || '')}
            onShare={() => handleShareArticle(selectedDossier, undefined, true)}
            onPractice={onLaunchPractice ? (payload) => {
              setSelectedDossier(null);
              onLaunchPractice(payload);
            } : undefined}
            onLaunchConveyor={onLaunchConveyor ? () => {
              const { id, url, headline, summary } = selectedDossier;
              setSelectedDossier(null);
              onLaunchConveyor(summary?.has_quiz ? { articleId: id, url, headline } : undefined);
            } : undefined}
            onInspectGrounding={() => setShowGrounding(true)}
            onRequestLogin={onRequestLogin}
          />
        )}
      </AnimatePresence>
      <PibDigestDialog isOpen={showPibModal} onClose={() => setShowPibModal(false)} />

      {/* ── Toast Notifications ── */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            className="fixed inset-x-0 bottom-24 z-[700] mx-auto w-max max-w-[calc(100vw-2rem)] rounded-md border border-line-strong bg-raised px-4 py-2.5 text-sm text-ink shadow-pop md:bottom-8"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <GroundingExplainerModal
        isOpen={showGrounding}
        onClose={() => setShowGrounding(false)}
      />

    </div>
  );
}
