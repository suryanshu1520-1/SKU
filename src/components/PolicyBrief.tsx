import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Bookmark, CheckCircle2, ChevronDown, ExternalLink, Link2, Printer, ShieldCheck, Sparkles, X } from 'lucide-react';
import { type CurrentAffairsItem, type ParsedSyllabusTag } from './CurrentAffairs';
import { recordArticleQuizCompletion, type ArticleQuizCompletion } from '../lib/quiz-progress';
import type { BriefPracticeRequest } from '../lib/practice-launch';
import { PolicyStory } from './policy-story/PolicyStory';
import { policyFileFor } from '../lib/policy-files';
import { EXAMINER_OPERATORS } from '../types';
import { resolveArticleExamInsights } from '../lib/article-exam-insights';
import { articleIssuerLabel, classifyArticle } from '../lib/article-classification';
import { ContestedCard, SourceAnchor } from './TrustUI';
import { TheHinduLogo, PibLogo } from './SourceLogos';
import { getCanonicalArticleUrl } from '../lib/seo';
import { getArticleNodalSwapRisk, getStoredVulnerabilityIndex } from '../lib/vulnerabilityIndex';
import {
  PRINTING_BODY_CLASS,
  PrintSheet,
  formatFilenameDate,
  formatPrintDate,
  formatPrintFilename,
  usePrintSheet,
} from './print';
import { BriefPrintContent } from './print/BriefPrintContent';
import { supabase } from '../lib/supabase';
import { fetchWithAuth } from '../lib/api';
import { fetchArticleMcq, gradeBriefMcq, type BriefMcq, type BriefMcqMarking } from '../lib/brief-mcq';
import { AnswerOption } from './arena/AnswerOption';
import { ConceptInsightRenderer } from './shared';
import './PolicyBrief.css';

interface PolicyBriefProps {
  item: CurrentAffairsItem;
  syllabusTags: ParsedSyllabusTag[];
  saved: boolean;
  saving: boolean;
  practiced?: ArticleQuizCompletion | null;
  onClose: () => void;
  onSave: () => void;
  onShare: () => void;
  onPractice?: (request: BriefPracticeRequest) => void;
  onLaunchConveyor?: () => void;
  onInspectGrounding: () => void;
  onRequestLogin?: () => void;
}

const allSections = [
  { id: 'revision', label: 'Exam notes' },
  { id: 'story', label: 'Story so far' },
  { id: 'analysis', label: 'Mains analysis' },
  { id: 'connections', label: 'Connections' },
  { id: 'practice', label: 'Practice' },
  { id: 'evidence', label: 'Evidence' },
] as const;
type SectionId = typeof allSections[number]['id'];

const letterOf = (index: number) => String.fromCharCode(65 + index);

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

export default function PolicyBrief({ item, syllabusTags, saved, saving, practiced, onClose, onSave, onShare, onPractice, onLaunchConveyor, onInspectGrounding, onRequestLogin }: PolicyBriefProps) {
  const summary = item.summary;
  const classification = classifyArticle(item);
  const hasArticleQuiz = Boolean(summary?.has_quiz);
  const primaryNodeId = classification.primary?.nodeId || item.node_id || 'CURRENT_AFFAIRS';
  const primaryTopicLabel = classification.primary?.topic;
  const reducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeCallback = useRef(onClose);
  closeCallback.current = onClose;
  const [activeSection, setActiveSection] = useState<SectionId>('revision');
  const { isPrinting, triggerPrint } = usePrintSheet();
  const [mcq, setMcq] = useState<BriefMcq | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [struck, setStruck] = useState<Set<string>>(new Set());
  const [marking, setMarking] = useState<BriefMcqMarking | null>(null);
  const [checking, setChecking] = useState(false);
  const [gradeError, setGradeError] = useState<'auth' | 'network' | null>(null);
  const canonicalUrl = getCanonicalArticleUrl(item);
  const examInsights = resolveArticleExamInsights(item);
  const historicalTwin = item.historical_twin;
  const nodalRisk = getArticleNodalSwapRisk(item, getStoredVulnerabilityIndex());
  const policyFile = policyFileFor(item);
  const sections = allSections.filter(section => {
    if (section.id === 'story') return Boolean(policyFile);
    if (section.id === 'practice') return Boolean(mcq);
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
    document.body.classList.add('tark-brief-open');
    closeRef.current?.focus({ preventScroll: true });

    let autoOpenedDetails: HTMLDetailsElement[] = [];
    const handleBeforePrint = () => {
      if (document.body.classList.contains(PRINTING_BODY_CLASS)) return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      autoOpenedDetails = [];
      dialog.querySelectorAll<HTMLDetailsElement>('details.brief-disclosure').forEach((el) => {
        if (!el.open) {
          el.open = true;
          autoOpenedDetails.push(el);
        }
      });
    };
    const handleAfterPrint = () => {
      for (const el of autoOpenedDetails) {
        el.open = false;
      }
      autoOpenedDetails = [];
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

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
      document.body.classList.remove('tark-brief-open');
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      document.removeEventListener('keydown', handleKey);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    setMcq(null);
    setPicked(null);
    setStruck(new Set());
    setMarking(null);
    setChecking(false);
    setGradeError(null);
    if (!summary?.has_quiz) return;
    let alive = true;
    void fetchArticleMcq(supabase, { url: item.url, headline: item.headline }).then(found => {
      if (alive && found) setMcq(found);
    });
    return () => {
      alive = false;
    };
  }, [item.url, item.headline, summary?.has_quiz]);

  const verifyAnswer = async (mcqId: string, answer: string) => {
    setChecking(true);
    setGradeError(null);
    const result = await gradeBriefMcq(mcqId, fetchWithAuth);
    if (result.ok) {
      setMarking(result.marking);
      const right = result.marking.correct_option === answer;
      recordArticleQuizCompletion({ affairUrl: item.url, questionId: `ca_${mcqId}`, correct: right ? 1 : 0, total: 1, articleCorrect: right });
    } else if ('reason' in result) {
      setGradeError(result.reason);
    }
    setChecking(false);
  };

  const chooseOption = (key: string) => {
    if (picked || !mcq) return;
    setPicked(key);
    void verifyAnswer(mcq.id, key);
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
    if (reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 2) {
      current = sections[sections.length - 1]?.id || 'evidence';
    }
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

  const handleExportPdf = () => {
    const dateSlug = formatFilenameDate(validDate);
    const filename = formatPrintFilename(['Tark Brief', item.headline, dateSlug]);
    triggerPrint(filename);
  };

  const printSubtitle = [item.source, articleIssuerLabel(item), formatPrintDate(validDate)]
    .filter(Boolean)
    .join(' · ');
  const printMeta = [
    summary?.prelims_relevance ? `Prelims: ${summary.prelims_relevance}` : null,
    summary?.mains_relevance ? `Mains: ${summary.mains_relevance}` : null,
    classification.primary ? `${classification.primary.paper} · ${classification.primary.topic}` : null,
  ];

  return (
    <>
      {createPortal(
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
                <button type="button" className="brief-action" onClick={handleExportPdf} title="Print or save as PDF">
                  <Printer size={16} aria-hidden="true" /><span>Export PDF</span>
                </button>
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
              {hasArticleQuiz && (
                <span className="brief-quiz-badge" data-testid="brief-quiz-ready-badge">
                  <Sparkles size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Question on this story</span>
                </span>
              )}
              {practiced && (
                <span className="brief-practiced-badge" data-testid="brief-practiced-badge">
                  <CheckCircle2 size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Practised{practiced.total > 0 ? ` · ${practiced.correct}/${practiced.total}` : ''}</span>
                </span>
              )}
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
            </NoteSection>

            {mcq && (
              <NoteSection id="practice" title="Practice">
                <p className="brief-section-context">Check your Prelims recall on this brief.</p>
                <div className="brief-mcq">
                  <p id="brief-mcq-question" className="brief-mcq-question">{mcq.question}</p>
                  <div role="radiogroup" aria-labelledby="brief-mcq-question" className="brief-mcq-options">
                    {mcq.options.map((option, index) => {
                      const key = letterOf(index);
                      return (
                        <AnswerOption
                          key={key}
                          optionKey={key}
                          optionVal={option}
                          isSelected={picked === key}
                          isQuestionLocked={picked !== null}
                          isOptionCorrect={marking?.correct_option ? marking.correct_option === key : undefined}
                          isStruck={struck.has(key)}
                          onSelect={chooseOption}
                          onToggleStrike={id => setStruck(prev => {
                            const next = new Set(prev);
                            if (next.has(id)) next.delete(id);
                            else next.add(id);
                            return next;
                          })}
                        />
                      );
                    })}
                  </div>
                  {picked && (
                    <div className="brief-mcq-feedback" role="status" aria-live="polite">
                      {checking ? (
                        <p className="brief-mcq-status">Checking your answer…</p>
                      ) : marking ? (
                        <>
                          <p className={`brief-mcq-verdict ${marking.correct_option === picked ? 'is-right' : 'is-wrong'}`}>
                            {marking.correct_option === picked
                              ? 'Right.'
                              : `Not this one. The answer is ${marking.correct_option}.`}
                          </p>
                          {marking.explanation && (
                            <div className="brief-mcq-explanation">
                              <ConceptInsightRenderer content={marking.explanation} showBadges={false} />
                            </div>
                          )}
                        </>
                      ) : gradeError ? (
                        <div className="brief-mcq-error">
                          <p className="brief-mcq-status">
                            {gradeError === 'auth'
                              ? 'Sign in to check your answer and see the explanation.'
                              : 'We could not check your answer right now. Check your connection and try again.'}
                          </p>
                          {gradeError === 'auth' && onRequestLogin ? (
                            <button type="button" className="brief-mcq-retry" onClick={onRequestLogin}>Sign in</button>
                          ) : (
                            <button type="button" className="brief-mcq-retry" onClick={() => void verifyAnswer(mcq.id, picked)}>Try again</button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </NoteSection>
            )}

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
            {onPractice && <button
              type="button"
              className="brief-practice"
              onClick={() => onPractice({
                affair_url: item.url,
                headline: item.headline,
                has_quiz: hasArticleQuiz,
                nodeId: primaryNodeId,
                topicLabel: primaryTopicLabel,
                edition_date: summary?.edition_date,
              })}
            >
              {hasArticleQuiz ? 'Practise this brief' : 'Practise this topic'}
            </button>}
            {onLaunchConveyor && <button type="button" className={`brief-practice${onPractice ? ' brief-practice--secondary' : ''}`} title="Eight questions, 60 seconds each. Right answer: +2 marks. Wrong answer: −0.66 marks." onClick={onLaunchConveyor}>
              {hasArticleQuiz ? 'Trap drill on this brief' : 'Today’s 8-minute drill'}
            </button>}
          </div>
        </footer>
          </motion.div>
        </motion.div>,
        document.body,
      )}
      <PrintSheet
        active={isPrinting}
        kind="Policy Brief"
        title={item.headline}
        subtitle={printSubtitle}
        meta={printMeta}
        footerNote={canonicalUrl}
      >
        <BriefPrintContent item={item} syllabusTags={syllabusTags} />
      </PrintSheet>
    </>
  );
}
