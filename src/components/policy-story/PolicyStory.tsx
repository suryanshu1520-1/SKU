import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronRight, History } from 'lucide-react';
import { POLICY_FILES, type PolicyFile, type PolicySource } from '../../data/policy-files';
import { formatStepDate, howManyCorrect, policyFileFor } from '../../lib/policy-files';
import { Button, Dialog } from '../ui';
import './PolicyStory.css';

function Source({ source }: { source: PolicySource }) {
  return (
    <a className="story-source" href={source.url} target="_blank" rel="noopener noreferrer">
      {source.label}<ArrowUpRight size={13} aria-hidden="true" />
    </a>
  );
}

/** The dated history of one policy. Reads the same inside a brief and in its own dialog. */
export function PolicyStory({ file, titled = true }: { file: PolicyFile; titled?: boolean }) {
  const [answered, setAnswered] = useState(false);
  const { question } = file;

  return (
    <div className="story">
      {titled && <h4 className="story-name">{file.name}</h4>}
      <p>{file.about}</p>

      <h4>Who is in charge</h4>
      <dl className="story-facts">
        {file.inCharge.map((row) => <div key={row.role}><dt>{row.role}</dt><dd>{row.text}</dd></div>)}
        <div><dt>Rests on</dt><dd>{file.restsOn}</dd></div>
      </dl>

      <h4>What happened, in order</h4>
      <ol className="story-steps">
        {file.steps.map((step) => (
          <li key={step.date + step.text}>
            <time dateTime={step.date}>{formatStepDate(step.date)}</time>
            <div><span>{step.text}</span><Source source={step.source} /></div>
          </li>
        ))}
      </ol>

      <h4>Not seen yet</h4>
      <ul className="story-list">{file.notSeenYet.map((line) => <li key={line}>{line}</li>)}</ul>

      {file.changed.map((change) => (
        <div key={change.what}>
          <h4>{change.conflict ? 'Where official figures differ' : 'What changed'}</h4>
          <p>{change.what}</p>
          <dl className="story-facts">
            <div><dt>{change.conflict ? 'One figure' : 'Before'}</dt><dd>{change.before}</dd></div>
            <div><dt>{change.conflict ? 'Another' : 'Now'}</dt><dd>{change.after}</dd></div>
          </dl>
          {change.note && <p className="story-note">{change.note}</p>}
          <div className="story-sources">{change.sources.map((source) => <Source key={source.url} source={source} />)}</div>
        </div>
      ))}

      <section className="story-question" aria-label="Practice question">
        <h4>Try one</h4>
        <p>With reference to {question.about}, consider the following statements:</p>
        <ol>
          {question.statements.map((statement, index) => (
            <li key={statement}>
              {statement}
              {answered && <span className="story-reason"><strong>{question.truth[index] ? 'Correct.' : 'Not correct.'}</strong> {question.reasons[index]}</span>}
            </li>
          ))}
        </ol>
        <p>How many of the statements given above are correct?</p>
        <div aria-live="polite">
          {answered && <p className="story-answer">{howManyCorrect(question.truth)}.</p>}
        </div>
        <Button size="sm" onClick={() => setAnswered((shown) => !shown)}>{answered ? 'Hide the answer' : 'Show the answer'}</Button>
      </section>

      <p className="story-note">Sources last checked on {formatStepDate(file.checkedOn)}. Later steps may be missing.</p>
    </div>
  );
}

/** One line on a story card that opens the policy's history. Shows nothing when no file fits. */
export function PolicyStoryLink({ item }: { item: Parameters<typeof policyFileFor>[0] }) {
  const [open, setOpen] = useState(false);
  const file = policyFileFor(item);
  if (!file) return null;
  return (
    <>
      <Button size="sm" icon={History} aria-haspopup="dialog" onClick={() => setOpen(true)}>The story so far</Button>
      <Dialog isOpen={open} onClose={() => setOpen(false)} title={file.name} description="The story so far" size="lg">
        <PolicyStory file={file} titled={false} />
      </Dialog>
    </>
  );
}

const latestStep = (file: PolicyFile) => file.steps[file.steps.length - 1];
const BY_LATEST = [...POLICY_FILES].sort((a, b) => latestStep(b).date.localeCompare(latestStep(a).date));

/** Every policy history in one place, the most recently changed first. */
export function PolicyStoryIndex() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<PolicyFile | null>(null);
  const show = () => { setFile(null); setOpen(true); };

  return (
    <>
      <Button icon={History} className="max-md:px-2 max-md:text-ui max-md:[&>svg]:hidden" aria-haspopup="dialog" onClick={show}>Policy stories</Button>
      <Dialog
        isOpen={open}
        onClose={() => setOpen(false)}
        title={file ? file.name : 'Policy stories'}
        description={file ? 'The story so far' : `The story so far on ${POLICY_FILES.length} policies: what happened, in order, with a source for each step.`}
        size="lg"
        scrollKey={file?.id ?? 'all'}
      >
        {file ? (
          <>
            <Button size="sm" variant="quiet" icon={ArrowLeft} className="-ml-3 mb-3" onClick={() => setFile(null)}>All policies</Button>
            <PolicyStory file={file} titled={false} />
          </>
        ) : (
          <ul className="story-index">
            {BY_LATEST.map((entry) => (
              <li key={entry.id}>
                <button type="button" onClick={() => setFile(entry)}>
                  <span>
                    <strong>{entry.name}</strong>
                    <span>{formatStepDate(latestStep(entry).date)}: {latestStep(entry).text}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </>
  );
}
