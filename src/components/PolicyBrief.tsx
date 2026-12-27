import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Bookmark, ChevronDown, ExternalLink, Link2, ShieldCheck, X } from 'lucide-react';
import { type CurrentAffairsItem, type ParsedSyllabusTag } from './CurrentAffairs';
import { PolicyStory } from './policy-story/PolicyStory';
import { policyFileFor } from '../lib/policy-files';
import { EXAMINER_OPERATORS } from '../types';
import { resolveArticleExamInsights } from '../lib/article-exam-insights';
import { articleIssuerLabel, classifyArticle } from '../lib/article-classification';
import { ContestedCard, SourceAnchor } from './TrustUI';
import { TheHinduLogo, PibLogo } from './SourceLogos';
import { getCanonicalArticleUrl } from '../lib/seo';
import { getArticleNodalSwapRisk, getStoredVulnerabilityIndex } from '../lib/vulnerabilityIndex';
import { supabase } from '../lib/supabase';
import { fetchWithAuth } from '../lib/api';
import { normalizeMcqOptions, resolveBriefCanonicalNodeId } from '../lib/policy-brief-practice';
import { AnswerOption } from './arena/AnswerOption';
import { ConceptInsightRenderer } from './shared';
import './PolicyBrief.css';

interface InlineBriefMcq {
  id: string;
  affair_url?: string;
  headline?: string;
  question: string;
  options: unknown;
  explanation?: string;
  subject?: string;
  edition_date?: string;
}

interface LinkedPrelimsPyq {
  id: string;
  year: number;
  paper?: string;
  questionNum?: number;
  stem: string;
  statements?: string[];
}

interface PolicyBriefProps {
  item: CurrentAffairsItem;
  syllabusTags: ParsedSyllabusTag[];
  saved: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
  onShare: () => void;
  onPractice?: () => void;
  onLaunchConveyor?: () => void;
  onInspectGrounding: () => void;
}

const allSections = [
  { id: 'revision', label: 'Exam notes' },
  { id: 'practice', label: 'Practice check' },
  { id: 'story', label: 'Story so far' },
  { id: 'analysis', label: 'Mains analysis' },
  { id: 'connections', label: 'Connections' },
  { id: 'evidence', label: 'Evidence' },
] as const;
type SectionId = typeof allSections[number]['id'];

function NoteSection({ id, title, children }: { id: SectionId; title: string; children: ReactNode }) {
  return (
    <section id={`brief-${id}`} className="brief-section" aria-labelledby={`brief-${id}-heading`}>
      <h3 id={`brief-${id}-heading`} tabIndex={-1}>{title}</h3>
      {children}
    </section>
  );
}

function Note({ title, children }: { title: string; children: ReactNode }) {
  return <div className="brief-note"><h4>{title}</h4>{children}</div>;
}

export default function PolicyBrief({ item, syllabusTags, saved, saving, onClose, onSave, onShare, onPractice, onLaunchConveyor, onInspectGrounding }: PolicyBriefProps) {
  const summary = item.summary;
  const classification = classifyArticle(item);
  const reducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeCallback = useRef(onClose);
  closeCallback.current = onClose;
  const [activeSection, setActiveSection] = useState<SectionId>('revision');
  const [inlineMcq, setInlineMcq] = useState<InlineBriefMcq | null>(null);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [struckOptions, setStruckOptions] = useState<Set<string>>(new Set());
  const [marking, setMarking] = useState<{ correct_option?: string; explanation?: string; is_correct?: boolean } | null>(null);
  const [checkingAnswer, setCheckingAnswer] = useState(false);
  const [linkedPyqs, setLinkedPyqs] = useState<LinkedPrelimsPyq[]>([]);
  const mcqLoadedAtRef = useRef<number>(Date.now());
  const canonicalUrl = getCanonicalArticleUrl(item);
  const examInsights = resolveArticleExamInsights(item);
  const historicalTwin = item.historical_twin;
  const nodalRisk = getArticleNodalSwapRisk(item, getStoredVulnerabilityIndex());
  const policyFile = policyFileFor(item);
  const canonicalNodeId = resolveBriefCanonicalNodeId(item, classification.primary?.nodeId);
  const normalizedMcqOptions = inlineMcq ? normalizeMcqOptions(inlineMcq.options) : [];
  const hasInlineMcq = Boolean(inlineMcq && inlineMcq.question && normalizedMcqOptions.length >= 2);
  const sections = allSections.filter(section => {
    if (section.id === 'practice') return hasInlineMcq;
    if (section.id === 'story') return Boolean(policyFile);
    return true;
  });
  const syllabusPapers = Array.from(new Set(syllabusTags.map(tag => tag.paper)));
  const singleSyllabusTopic = syllabusTags.length === 1 ? `${syllabusTags[0].paper}, ${syllabusTags[0].topic}` : '';
  const syllabusOverview = singleSyllabusTopic && singleSyllabusTopic.length <= 48
    ? singleSyllabusTopic
    : `${syllabusTags.length} ${syllabusTags.length === 1 ? 'topic' : 'topics'} in ${syllabusPapers.join(', ')}`;
  const articleDate = item.created_at ? new Date(item.created_at) : null;
  const validDate = articleDate && Number.isFinite(articleDate.getTime()) ? articleDate : null;
  const targets = [
    { label: 'Key figure', value: summary?.revision_targets?.data_metric },
    { label: 'Ministry or agency', value: summary?.revision_targets?.nodal_body },
    { label: 'Law or rule', value: summary?.revision_targets?.statutory_legal },
  ].filter(target => target.value);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    const handleKey = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      // Source popovers and the grounding explainer have their own focus scope.
      if (!dialog || !dialog.contains(document.activeElement)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCallback.current();
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), summary, [tabindex="0"]',
      )).filter(element => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  // Fetch matching current_affairs_mcqs row asynchronously after dialog open (no unrelated fallback).
  useEffect(() => {
    let cancelled = false;
    setInlineMcq(null);
    setPickedOption(null);
    setStruckOptions(new Set());
    setMarking(null);
    setCheckingAnswer(false);

    const loadMatchingMcq = async () => {
      try {
        let found: InlineBriefMcq | null = null;
        if (item.url) {
          const { data } = await supabase
            .from('current_affairs_mcqs')
            .select('id, affair_url, headline, question, options, explanation, subject, edition_date')
            .eq('affair_url', item.url)
            .limit(1)
            .maybeSingle();
          if (data) found = data as InlineBriefMcq;
        }
        if (!found && item.headline) {
          const { data } = await supabase
            .from('current_affairs_mcqs')
            .select('id, affair_url, headline, question, options, explanation, subject, edition_date')
            .eq('headline', item.headline)
            .limit(1)
            .maybeSingle();
          if (data) found = data as InlineBriefMcq;
        }
        if (!cancelled && found && found.question && normalizeMcqOptions(found.options).length >= 2) {
          mcqLoadedAtRef.current = Date.now();
          setInlineMcq(found);
        }
      } catch {
        // Omit inline MCQ cleanly on lookup failure without console noise.
      }
    };

    void loadMatchingMcq();
    return () => {
      cancelled = true;
    };
  }, [item.url, item.headline]);

  // Fetch up to three verified prelims PYQs when the brief maps to a valid canonical syllabus node.
  useEffect(() => {
    setLinkedPyqs([]);
    if (!canonicalNodeId) return;

    const controller = new AbortController();
    const loadLinkedPyqs = async () => {
      try {
        const res = await fetch(
          `/api/syllabus/nodes/${encodeURIComponent(canonicalNodeId)}/questions?stage=prelims&page=1&pageSize=3`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const payload = await res.json();
        if (!controller.signal.aborted && payload?.success && Array.isArray(payload.questions)) {
          const verified = (payload.questions as LinkedPrelimsPyq[])
            .filter((pyq) => Boolean(pyq && typeof pyq.stem === 'string' && pyq.stem.trim().length > 0))
            .slice(0, 3);
          setLinkedPyqs(verified);
        }
      } catch {
        // Ignore abort/network errors cleanly; Connections section stays uncluttered.
      }
    };

    void loadLinkedPyqs();
    return () => controller.abort();
  }, [canonicalNodeId]);

  const handleSelectInlineOption = async (key: string) => {
    if (pickedOption || !inlineMcq) return;
    setPickedOption(key);
    setCheckingAnswer(true);
    const timeSpentSeconds = Math.max(0, Math.round((Date.now() - mcqLoadedAtRef.current) / 1000));
    try {
      const res = await fetchWithAuth('/api/explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: `ca_${inlineMcq.id}`,
          answer: key,
          recordAttempt: true,
          timeSpentSeconds,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMarking(data);
      }
    } catch {
      // Handled gracefully by the feedback block below.
    } finally {
      setCheckingAnswer(false);
    }
  };

  const handleToggleInlineStrike = (key: string) => {
    setStruckOptions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // With five sections the row is wider than a phone, so keep the current one in sight.
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2, behavior: reducedMotion ? 'instant' : 'smooth' });
  }, [activeSection, reducedMotion]);

  const updateActiveSection = () => {
    const reader = readerRef.current;
    if (!reader) return;
    const threshold = reader.getBoundingClientRect().top + (navRef.current?.offsetHeight || 0) + 48;
    let current: SectionId = 'revision';
    for (const section of sections) {
      const element = reader.querySelector(`#brief-${section.id}`);
      if (element && element.getBoundingClientRect().top <= threshold) current = section.id;
    }
    if (reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 2) current = 'evidence';
    setActiveSection(current);
  };

  const jumpTo = (id: SectionId) => {
    const reader = readerRef.current;
    const section = reader?.querySelector<HTMLElement>(`#brief-${id}`);
    if (!reader || !section) return;
    const top = section.getBoundingClientRect().top - reader.getBoundingClientRect().top
      + reader.scrollTop - (navRef.current?.offsetHeight || 0) - 24;
    section.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
    reader.scrollTo({ top, behavior: reducedMotion ? 'instant' : 'smooth' });
    setActiveSection(id);
  };

  return createPortal(
    <motion.div
      className="brief-backdrop"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog" aria-modal="true" aria-labelledby="brief-title"
        className="policy-brief"
        initial={reducedMotion ? { opacity: 0 } : { x: '100%' }}
        animate={{ x: 0, opacity: 1 }}
        exit={reducedMotion ? { opacity: 0 } : { x: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 36 }}
      >
        <div className="brief-toolbar">
          <span className="brief-toolbar-title">Brief</span>
          <div className="brief-toolbar-actions">
            <button type="button" className="brief-action" onClick={onShare}>
              <Link2 size={16} aria-hidden="true" /><span>Copy link</span>
            </button>
            <button ref={closeRef} type="button" className="brief-icon-action" onClick={onClose} aria-label="Close brief">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div ref={readerRef} className="brief-reader" onScroll={updateActiveSection}>
          <header className="brief-header">
            <div className="brief-byline">
              {item.source?.toUpperCase().includes('HINDU') ? (
                <span title="The Hindu"><TheHinduLogo height={15} color="var(--text-primary)" /></span>
              ) : item.source?.toUpperCase().includes('PIB') ? (
                <span className="brief-source"><PibLogo size={18} /> PIB</span>
              ) : <span className="brief-source">{item.source}</span>}
              {validDate && <time dateTime={validDate.toISOString()}>{validDate.toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
              })}</time>}
            </div>
            <h2 id="brief-title">{item.headline}</h2>
            {articleIssuerLabel(item) && <p className="brief-ministry">{articleIssuerLabel(item)}</p>}

            <div className="brief-study-meta">
              {(summary?.prelims_relevance || summary?.mains_relevance) && <dl className="brief-relevance" aria-label="Exam relevance">
                {summary.prelims_relevance && <div><dt>Prelims</dt><dd>{summary.prelims_relevance.toLowerCase()}</dd></div>}
                {summary.mains_relevance && <div><dt>Mains</dt><dd>{summary.mains_relevance.toLowerCase()}</dd></div>}
              </dl>}
              <button type="button" className="brief-evidence-access" onClick={onInspectGrounding}>
                <ShieldCheck size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>How this was checked</span>
                <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>

            {syllabusTags.length > 0 && (
              <details className="brief-disclosure brief-syllabus">
                <summary>
                  <span className="brief-disclosure-label">Syllabus</span>
                  <span className="brief-disclosure-preview">{syllabusOverview}</span>
                  <ChevronDown size={16} strokeWidth={1.6} aria-hidden="true" />
                </summary>
                <div className="brief-syllabus-full">
                  <ul>{syllabusTags.map((tag, index) => <li key={index}>{tag.full}</li>)}</ul>
                </div>
              </details>
            )}

            <details className="brief-disclosure brief-study-connections">
              <summary>
                <span className="brief-disclosure-label">Study notes</span>
                <span className="brief-disclosure-preview">
                  {examInsights.status === 'ready'
                    ? 'What to remember'
                    : item.primary_operator
                    ? 'Exam focus'
                    : 'Nothing yet'}
                </span>
                <ChevronDown size={16} strokeWidth={1.6} aria-hidden="true" />
              </summary>
              <dl className="brief-connection-list">
                {examInsights.status === 'ready' && examInsights.facts.length > 0 ? (
                  <div>
                    <dt>What to remember</dt>
                    <dd>
                      <ul className="brief-insights-list">
                        {examInsights.facts.map((fact) => (
                          <li key={fact.id}>
                            {fact.label && <strong>{fact.label}: </strong>}
                            <span>{fact.statement}</span>
                          </li>
                        ))}
                      </ul>
                      {examInsights.distinction && (
                        <p className="brief-distinction-note">
                          <strong>Read carefully:</strong> {examInsights.distinction.statement}
                        </p>
                      )}
                    </dd>
                  </div>
                ) : item.primary_operator ? (
                  <div>
                    <dt>Exam focus</dt>
                    <dd>
                      <strong>{EXAMINER_OPERATORS[item.primary_operator]?.shortLabel || item.primary_operator}</strong>
                      <p>{EXAMINER_OPERATORS[item.primary_operator]?.description}</p>
                    </dd>
                  </div>
                ) : null}
              </dl>
            </details>
          </header>

          <nav ref={navRef} className="brief-navigation" aria-label="Jump to brief section">
            {sections.map(section => <button key={section.id} type="button"
              aria-current={activeSection === section.id ? 'location' : undefined}
              onClick={() => jumpTo(section.id)}>{section.label}</button>)}
          </nav>

          <article className="brief-content">
            <NoteSection id="revision" title="Exam notes">
              <Note title="What happened">
                {summary?.bullets?.length ? (
                  <ul className="brief-takeaways">{summary.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}</ul>
                ) : <p className="brief-secondary">There is no summary for this one yet. The original is linked at the end.</p>}
              </Note>
              {targets.length > 0 && <Note title="Facts to remember">
                <dl className="brief-facts">{targets.map(target => <div key={target.label}>
                  <dt>{target.label}</dt>
                  <dd>
                    {target.value}
                    {target.label === 'Ministry or agency' && nodalRisk && target.value?.trim().toLowerCase() === nodalRisk.agency.trim().toLowerCase() && <span className="brief-agency-check">
                      <strong>You mix these up</strong>
                      Across {nodalRisk.attemptedCount} questions about who does what, you are at {nodalRisk.netMarks.toFixed(2)} marks.
                      <button type="button" className="brief-fact-source" onClick={() => jumpTo('evidence')}>See the source <ArrowUpRight size={14} aria-hidden="true" /></button>
                    </span>}
                  </dd>
                </div>)}</dl>
              </Note>}
              {summary?.prelims && <Note title="For Prelims"><p>{summary.prelims}</p></Note>}
              {(summary?.prelims_trap_radar || historicalTwin) && <aside className="brief-pitfall" aria-labelledby="brief-pitfall-title">
                <h4 id="brief-pitfall-title">
                  Where the examiner could catch you
                </h4>
                {summary?.prelims_trap_radar && <p>{summary.prelims_trap_radar}</p>}
                {historicalTwin && <div className="brief-historical-example">
                  <h5>Asked like this in {historicalTwin.year}</h5>
                  <blockquote>{historicalTwin.stem}</blockquote>
                  {historicalTwin.statutory_anchor && <p className="brief-historical-anchor"><strong>Based on:</strong> {historicalTwin.statutory_anchor}</p>}
                </div>}
              </aside>}
            </NoteSection>

            {hasInlineMcq && inlineMcq && (
              <NoteSection id="practice" title="Practice check">
                <p className="brief-section-context">Unranked recall check from this brief. Right-click or use the strike button to rule out options.</p>
                <div className="brief-practice-check">
                  <p id="brief-practice-question" className="brief-practice-question">{inlineMcq.question}</p>
                  <div role="radiogroup" aria-labelledby="brief-practice-question" className="brief-practice-options">
                    {normalizedMcqOptions.map((option) => (
                      <AnswerOption
                        key={option.key}
                        optionKey={option.key}
                        optionVal={option.value}
                        isSelected={pickedOption === option.key}
                        isQuestionLocked={pickedOption !== null}
                        isOptionCorrect={marking?.correct_option ? marking.correct_option === option.key : undefined}
                        isStruck={struckOptions.has(option.key)}
                        onSelect={handleSelectInlineOption}
                        onToggleStrike={handleToggleInlineStrike}
                      />
                    ))}
                  </div>
                  {pickedOption && (
                    <div className="brief-practice-feedback" role="status">
                      {checkingAnswer ? (
                        <p className="brief-practice-status">Checking your answer…</p>
                      ) : marking?.correct_option ? (
                        <>
                          <p className={`brief-practice-verdict ${marking.correct_option === pickedOption ? 'is-correct' : 'is-wrong'}`}>
                            {marking.correct_option === pickedOption ? 'Right.' : `Not this one. The answer is ${marking.correct_option}.`}
                          </p>
                          <ConceptInsightRenderer content={marking.explanation || inlineMcq.explanation} showBadges={false} />
                        </>
                      ) : (
                        <p className="brief-practice-status">We could not mark this answer. Sign in, or check your connection.</p>
                      )}
                    </div>
                  )}
                </div>
              </NoteSection>
            )}

            {policyFile && <NoteSection id="story" title="The story so far"><PolicyStory file={policyFile} /></NoteSection>}

            <NoteSection id="analysis" title="Mains analysis">
              {summary?.mains_analysis ? <>
                {summary.mains_analysis.context && <Note title="Background"><p>{summary.mains_analysis.context}</p></Note>}
                {summary.mains_analysis.core_implications && <Note title="What it changes"><p>{summary.mains_analysis.core_implications}</p></Note>}
                {summary.mains_analysis.way_forward && <Note title="Way forward"><p>{summary.mains_analysis.way_forward}</p></Note>}
              </> : summary?.mains ? <Note title="For Mains"><p>{summary.mains}</p></Note> : (
                <p className="brief-secondary">There is no Mains analysis for this one yet.</p>
              )}
              {summary?.mains && summary?.mains_analysis && <Note title="A line you could argue"><p className="brief-thesis">{summary.mains}</p></Note>}
            </NoteSection>

            <NoteSection id="connections" title="Connections">
              <p className="brief-section-context">Where this meets what you already study in NCERT and Laxmikanth.</p>
              {summary?.static_linkages?.length ? summary.static_linkages.map((link, index) => (
                <Note key={index} title={link.concept}><p>{link.textbook_context}</p></Note>
              )) : <Note title="Start here"><p>{classification.primary ? `${classification.primary.paper}, ${classification.primary.topic}.` : 'We have not matched this to the syllabus yet.'}</p></Note>}
              {!!summary?.thematic_pillars?.length && <div className="brief-themes">
                <h4>Themes</h4>
                {summary.thematic_pillars.map((pillar, index) => <Note key={index} title={pillar.title}><p>{pillar.description}</p></Note>)}
              </div>}
              {linkedPyqs.length > 0 && (
                <div className="brief-pyq-rail" aria-labelledby="brief-linked-pyqs-heading">
                  <h4 id="brief-linked-pyqs-heading">Linked past UPSC questions</h4>
                  <p className="brief-pyq-intro">Verified Prelims questions from this syllabus topic.</p>
                  <ol className="brief-pyq-list">
                    {linkedPyqs.map((pyq) => (
                      <li key={pyq.id} className="brief-pyq-item">
                        <div className="brief-pyq-meta">
                          <span>UPSC Prelims {pyq.year}</span>
                          {pyq.paper && <span>{pyq.paper}</span>}
                        </div>
                        <p className="brief-pyq-stem">{pyq.stem}</p>
                        {Array.isArray(pyq.statements) && pyq.statements.length > 0 && (
                          <ul className="brief-pyq-statements">
                            {pyq.statements.map((stmt, idx) => (
                              <li key={idx}>{stmt}</li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </NoteSection>

            <NoteSection id="evidence" title="Evidence">
              <div className="brief-evidence-intro">
                <p className="brief-section-context">Each line, with the sentence it came from.</p>
                {typeof summary?.grounding === 'number' && <span className="brief-verified">{summary.grounding}% of the draft held up</span>}
              </div>
              <ol className="brief-evidence-list">{summary?.bullets?.map((bullet, index) => {
                const claim = (summary.claims || []).find(candidate => candidate.text?.trim() === bullet?.trim()) || summary.claims?.[index];
                return <li key={index}><p>{bullet}{claim && <SourceAnchor claim={claim} />}</p></li>;
              })}</ol>
              <ContestedCard contested={summary?.contested} />
              <dl className="brief-source-record">
                <div><dt>Source</dt><dd>{item.source}</dd></div>
                <div><dt>Coverage</dt><dd>{classification.coverage.label}. {classification.coverage.reason}</dd></div>
                <div><dt>Filed under</dt><dd>{classification.primary ? `${classification.primary.paper}, ${classification.primary.topic}` : 'Not matched yet'}</dd></div>
                {summary?.india_posture && (
                  <div><dt>India’s position</dt><dd>{summary.india_posture.replace(/_/g, ' ')}</dd></div>
                )}
              </dl>
              {item.url && <a className="brief-source-link" href={item.url} target="_blank" rel="noopener noreferrer">
                Read the original <ExternalLink size={16} aria-hidden="true" />
              </a>}
              <div className="brief-share-links" aria-label="Share this brief">
                <span>Share this brief</span>
                <a href={`https://t.me/share/url?url=${encodeURIComponent(canonicalUrl)}&text=${encodeURIComponent(item.headline + ' — UPSC Policy Analysis on Tark')}`} target="_blank" rel="noopener noreferrer">Telegram <ExternalLink size={13} aria-hidden="true" /></a>
                <a href={`https://api.whatsapp.com/send?text=${encodeURIComponent(item.headline + '\n\n' + canonicalUrl)}`} target="_blank" rel="noopener noreferrer">WhatsApp <ExternalLink size={13} aria-hidden="true" /></a>
              </div>
            </NoteSection>
          </article>
        </div>

        <footer className="brief-footer">
          <button type="button" className={`brief-save ${saved ? 'is-saved' : ''}`} onClick={onSave} disabled={saving} aria-pressed={saved}>
            <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
            {saving ? 'Saving…' : saved ? 'Saved' : 'Save'}
          </button>
          <div className="brief-practice-actions">
            {onPractice && <button type="button" className={`brief-practice${onLaunchConveyor ? ' brief-practice--secondary' : ''}`} onClick={onPractice}>
              Practise this topic
            </button>}
            {onLaunchConveyor && <button type="button" className="brief-practice" title="Correct answer: +2 marks. Incorrect answer: −0.66 marks." onClick={onLaunchConveyor}>
              Eight-minute trap drill
            </button>}
          </div>
        </footer>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
