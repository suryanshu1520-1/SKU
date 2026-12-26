import { parseSyllabusTag, type CurrentAffairsItem, type ParsedSyllabusTag } from '../CurrentAffairs';
import { PolicyStory } from '../policy-story/PolicyStory';
import { policyFileFor } from '../../lib/policy-files';
import { EXAMINER_OPERATORS } from '../../types';
import { resolveArticleExamInsights } from '../../lib/article-exam-insights';
import { articleIssuerLabel, classifyArticle } from '../../lib/article-classification';

export interface BriefPrintContentProps {
  item: CurrentAffairsItem;
  syllabusTags?: ParsedSyllabusTag[];
  /** When rendering inside a multi-story compilation, hide redundant outer evidence details if desired. */
  showEvidenceSection?: boolean;
}

/**
 * Print-ready, expanded renderer for a full Policy Brief.
 * Renders all sections in full without scroll clipping or collapsed disclosures.
 */
export function BriefPrintContent({
  item,
  syllabusTags: providedSyllabusTags,
  showEvidenceSection = true,
}: BriefPrintContentProps) {
  const summary = item.summary;
  const classification = classifyArticle(item);
  const examInsights = resolveArticleExamInsights(item);
  const historicalTwin = item.historical_twin;
  const policyFile = policyFileFor(item);
  const syllabusTags =
    providedSyllabusTags ??
    (summary?.tags || []).map((tag) => parseSyllabusTag(tag)).filter((t) => t.full);

  const targets = [
    { label: 'Key figure', value: summary?.revision_targets?.data_metric },
    { label: 'Ministry or agency', value: summary?.revision_targets?.nodal_body },
    { label: 'Law or rule', value: summary?.revision_targets?.statutory_legal },
  ].filter((target) => target.value);

  const hasStudyNotes =
    (examInsights.status === 'ready' && examInsights.facts.length > 0) ||
    Boolean(item.primary_operator);

  return (
    <div>
      {/* Expanded Syllabus & Study Notes */}
      {(syllabusTags.length > 0 || hasStudyNotes) && (
        <section className="tark-print-section">
          {syllabusTags.length > 0 && (
            <div className="tark-print-note">
              <h4 className="tark-print-note-title">Syllabus</h4>
              <ul className="tark-print-list">
                {syllabusTags.map((tag, index) => (
                  <li key={index}>{tag.full}</li>
                ))}
              </ul>
            </div>
          )}

          {hasStudyNotes && (
            <div className="tark-print-note">
              <h4 className="tark-print-note-title">Study notes</h4>
              {examInsights.status === 'ready' && examInsights.facts.length > 0 ? (
                <>
                  <ul className="tark-print-list">
                    {examInsights.facts.map((fact) => (
                      <li key={fact.id}>
                        {fact.label && <strong>{fact.label}: </strong>}
                        <span>{fact.statement}</span>
                      </li>
                    ))}
                  </ul>
                  {examInsights.distinction && (
                    <div className="tark-print-callout">
                      <p>
                        <strong>Read carefully:</strong> {examInsights.distinction.statement}
                      </p>
                    </div>
                  )}
                </>
              ) : item.primary_operator ? (
                <p>
                  <strong>
                    {EXAMINER_OPERATORS[item.primary_operator]?.shortLabel || item.primary_operator}:
                  </strong>{' '}
                  {EXAMINER_OPERATORS[item.primary_operator]?.description}
                </p>
              ) : null}
            </div>
          )}
        </section>
      )}

      {/* Exam Notes */}
      <section className="tark-print-section">
        <h3 className="tark-print-section-title">Exam notes</h3>

        <div className="tark-print-note">
          <h4 className="tark-print-note-title">What happened</h4>
          {summary?.bullets?.length ? (
            <ul className="tark-print-list">
              {summary.bullets.map((bullet, index) => (
                <li key={index}>{bullet}</li>
              ))}
            </ul>
          ) : (
            <p>There is no summary for this one yet. The original is linked at the end.</p>
          )}
        </div>

        {targets.length > 0 && (
          <div className="tark-print-note">
            <h4 className="tark-print-note-title">Facts to remember</h4>
            <dl className="tark-print-dl">
              {targets.map((target) => (
                <div key={target.label} className="tark-print-dl-row">
                  <dt>{target.label}</dt>
                  <dd>{target.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {summary?.prelims && (
          <div className="tark-print-note">
            <h4 className="tark-print-note-title">For Prelims</h4>
            <p>{summary.prelims}</p>
          </div>
        )}

        {(summary?.prelims_trap_radar || historicalTwin) && (
          <aside className="tark-print-callout">
            <h4 className="tark-print-callout-title">Where the examiner could catch you</h4>
            {summary?.prelims_trap_radar && <p>{summary.prelims_trap_radar}</p>}
            {historicalTwin && (
              <div style={{ marginTop: 8 }}>
                <p>
                  <strong>Asked like this in {historicalTwin.year}:</strong>
                </p>
                <blockquote className="tark-print-quote">{historicalTwin.stem}</blockquote>
                {historicalTwin.statutory_anchor && (
                  <p>
                    <strong>Based on:</strong> {historicalTwin.statutory_anchor}
                  </p>
                )}
              </div>
            )}
          </aside>
        )}
      </section>

      {/* Story So Far */}
      {policyFile && (
        <section className="tark-print-section">
          <h3 className="tark-print-section-title">The story so far</h3>
          <PolicyStory file={policyFile} />
        </section>
      )}

      {/* Mains Analysis */}
      {(summary?.mains_analysis || summary?.mains) && (
        <section className="tark-print-section">
          <h3 className="tark-print-section-title">Mains analysis</h3>
          {summary?.mains_analysis ? (
            <>
              {summary.mains_analysis.context && (
                <div className="tark-print-note">
                  <h4 className="tark-print-note-title">Background</h4>
                  <p>{summary.mains_analysis.context}</p>
                </div>
              )}
              {summary.mains_analysis.core_implications && (
                <div className="tark-print-note">
                  <h4 className="tark-print-note-title">What it changes</h4>
                  <p>{summary.mains_analysis.core_implications}</p>
                </div>
              )}
              {summary.mains_analysis.way_forward && (
                <div className="tark-print-note">
                  <h4 className="tark-print-note-title">Way forward</h4>
                  <p>{summary.mains_analysis.way_forward}</p>
                </div>
              )}
              {summary.mains && (
                <div className="tark-print-note">
                  <h4 className="tark-print-note-title">A line you could argue</h4>
                  <p style={{ fontStyle: 'italic' }}>{summary.mains}</p>
                </div>
              )}
            </>
          ) : summary?.mains ? (
            <div className="tark-print-note">
              <h4 className="tark-print-note-title">For Mains</h4>
              <p>{summary.mains}</p>
            </div>
          ) : null}
        </section>
      )}

      {/* Connections */}
      {(summary?.static_linkages?.length || summary?.thematic_pillars?.length || classification.primary) && (
        <section className="tark-print-section">
          <h3 className="tark-print-section-title">Connections</h3>
          {summary?.static_linkages?.length ? (
            summary.static_linkages.map((link, index) => (
              <div key={index} className="tark-print-note">
                <h4 className="tark-print-note-title">{link.concept}</h4>
                <p>{link.textbook_context}</p>
              </div>
            ))
          ) : (
            <div className="tark-print-note">
              <h4 className="tark-print-note-title">Start here</h4>
              <p>
                {classification.primary
                  ? `${classification.primary.paper}, ${classification.primary.topic}.`
                  : 'Not matched to the syllabus yet.'}
              </p>
            </div>
          )}

          {!!summary?.thematic_pillars?.length && (
            <div className="tark-print-note">
              <h4 className="tark-print-note-title">Themes</h4>
              {summary.thematic_pillars.map((pillar, index) => (
                <div key={index} className="tark-print-note">
                  <p>
                    <strong>{pillar.title}:</strong> {pillar.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Evidence */}
      {showEvidenceSection && (
        <section className="tark-print-section">
          <h3 className="tark-print-section-title">
            Evidence
            {typeof summary?.grounding === 'number' ? ` (${summary.grounding}% grounded)` : ''}
          </h3>

          {summary?.bullets?.length ? (
            <ol className="tark-print-list tark-print-list--ordered">
              {summary.bullets.map((bullet, index) => {
                const claim =
                  (summary.claims || []).find((c) => c.text?.trim() === bullet?.trim()) ||
                  summary.claims?.[index];
                const hasVerifiedQuote =
                  claim?.verified &&
                  claim.verification_method === 'live_cite_or_drop_v1' &&
                  claim.quotes?.length > 0;
                return (
                  <li key={index}>
                    <p>{bullet}</p>
                    {hasVerifiedQuote && (
                      <blockquote className="tark-print-quote">
                        “{claim.quotes[0]}” — {claim.source}
                      </blockquote>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : null}

          {summary?.contested && (
            <div className="tark-print-callout">
              <h4 className="tark-print-callout-title">
                Contested figure: {summary.contested.entity} — {summary.contested.metric} ({summary.contested.period})
              </h4>
              <ul className="tark-print-list">
                {summary.contested.sides.map((side, idx) => (
                  <li key={idx}>
                    <strong>{side.source}:</strong> {side.value} — “{side.quote}”
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className="tark-print-dl">
            <div className="tark-print-dl-row">
              <dt>Source</dt>
              <dd>{[item.source, articleIssuerLabel(item)].filter(Boolean).join(' · ')}</dd>
            </div>
            <div className="tark-print-dl-row">
              <dt>Coverage</dt>
              <dd>
                {classification.coverage.label}. {classification.coverage.reason}
              </dd>
            </div>
            <div className="tark-print-dl-row">
              <dt>Filed under</dt>
              <dd>
                {classification.primary
                  ? `${classification.primary.paper}, ${classification.primary.topic}`
                  : 'Not matched yet'}
              </dd>
            </div>
            {summary?.india_posture && (
              <div className="tark-print-dl-row">
                <dt>India’s position</dt>
                <dd>{summary.india_posture.replace(/_/g, ' ')}</dd>
              </div>
            )}
          </dl>

          {item.url && <p className="tark-print-source-url">Original source: {item.url}</p>}
        </section>
      )}
    </div>
  );
}
