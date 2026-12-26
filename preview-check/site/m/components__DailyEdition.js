import './react.js';
import { useState, useEffect, useMemo, useCallback } from './react.js';
import { supabase } from './lib__supabase.js';
import { fetchWithAuth } from './lib__api.js';
import { ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck } from './lucide.js';
import { PolicyStoryLink } from './components__policy-story__PolicyStory.js';
import { SourceAnchor, GroundingBadge, ContestedCard } from './components__TrustUI.js';
import { ConceptInsightRenderer, EmptyState } from './components__shared__index.js';
import { AnswerOption } from './components__arena__AnswerOption.js';
import { Badge, Button, Dialog, IconButton, Notice, Panel, Segmented, Skeleton } from './components__ui__index.js';
import { updateDocumentMeta } from './lib__seo.js';
import { articleIssuerLabel, classifyArticle } from './lib__article-classification.js';
// Max stories in a finite daily edition (low-cortisol: completable, not infinite).
const EDITION_CAP = 10;
/** Today's date in IST (UTC+5:30) as YYYY-MM-DD. */
function istToday() {
    const now = new Date();
    const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60_000);
    return `${ist.getFullYear()}-${String(ist.getMonth() + 1).padStart(2, '0')}-${String(ist.getDate()).padStart(2, '0')}`;
}
function readingMinutes(items) {
    const words = items.reduce((n, it) => n + (it.summary.bullets || []).join(' ').split(/\s+/).filter(Boolean).length, 0);
    return Math.max(1, Math.round(words / 200));
}
export default function DailyEdition({ onOpenArenaQuiz, onBrowse }) {
    const today = useMemo(istToday, []);
    const initialDate = useMemo(() => {
        if (typeof window === 'undefined')
            return today;
        const match = window.location.pathname.match(/\/daily-edition\/(\d{4}-\d{2}-\d{2})/);
        return match ? match[1] : today;
    }, [today]);
    const [currentDate, setCurrentDate] = useState(initialDate);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [readUrls, setReadUrls] = useState(new Set());
    const [compact, setCompact] = useState(false);
    const [opened, setOpened] = useState(new Set());
    // Listen to popstate for back/forward date navigation
    useEffect(() => {
        if (typeof window === 'undefined')
            return;
        const handlePop = () => {
            const match = window.location.pathname.match(/\/daily-edition\/(\d{4}-\d{2}-\d{2})/);
            if (match && match[1]) {
                setCurrentDate(match[1]);
            }
            else if (window.location.pathname === '/daily-edition') {
                setCurrentDate(today);
            }
        };
        window.addEventListener('popstate', handlePop);
        return () => window.removeEventListener('popstate', handlePop);
    }, [today]);
    // Quiz state
    const [quizOpen, setQuizOpen] = useState(false);
    const [mcqs, setMcqs] = useState([]);
    const [quizLoading, setQuizLoading] = useState(false);
    const readKey = `tark_edition_read_${currentDate}`;
    // Restore per-day read state
    useEffect(() => {
        try {
            const raw = localStorage.getItem(readKey);
            if (raw)
                setReadUrls(new Set(JSON.parse(raw)));
            else
                setReadUrls(new Set());
        }
        catch {
            /* ignore */
        }
    }, [readKey]);
    // Synchronize Daily Edition URL and SEO meta
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const isRoot = window.location.pathname === '/daily-edition';
            const editionUrl = isRoot ? '/daily-edition' : `/daily-edition/${currentDate}`;
            if (!isRoot && window.location.pathname !== editionUrl && !window.location.search.includes('id=')) {
                window.history.pushState(null, '', editionUrl);
            }
            updateDocumentMeta({
                title: `PIB & Daily Current Affairs Edition (${currentDate}) | Tark Intelligence`,
                description: `Verified daily government policy brief and PIB digests for UPSC CSE preparation. Curated on ${currentDate}.`,
                canonicalPath: editionUrl,
            });
        }
    }, [currentDate]);
    const persistRead = useCallback((next) => {
        setReadUrls(next);
        try {
            localStorage.setItem(readKey, JSON.stringify([...next]));
        }
        catch {
            /* ignore */
        }
    }, [readKey]);
    // Fetch edition items for currentDate
    useEffect(() => {
        let alive = true;
        (async () => {
            setLoading(true);
            try {
                let query = supabase
                    .from('current_affairs')
                    .select('*')
                    .neq('source', 'PIB_Digest')
                    .neq('source', 'PRS');
                if (currentDate === today) {
                    const since = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
                    query = query.gte('created_at', since);
                }
                else {
                    query = query.or(`created_at.like.${currentDate}%,published_at.like.${currentDate}%`);
                }
                const { data, error } = await query
                    .order('created_at', { ascending: false })
                    .limit(120);
                if (error)
                    throw error;
                if (!alive)
                    return;
                const scored = (data || [])
                    .filter((it) => typeof it.summary?.significance === 'number')
                    .sort((a, b) => (b.summary.significance || 0) - (a.summary.significance || 0))
                    .slice(0, EDITION_CAP);
                setItems(scored);
            }
            catch (err) {
                console.error('[DailyEdition] fetch failed:', err);
                if (alive)
                    setItems([]);
            }
            finally {
                if (alive)
                    setLoading(false);
            }
        })();
        return () => {
            alive = false;
        };
    }, [currentDate, today]);
    const toggleRead = (url) => {
        const next = new Set(readUrls);
        next.has(url) ? next.delete(url) : next.add(url);
        persistRead(next);
    };
    const toggleOpened = (url) => {
        setOpened((prev) => {
            const next = new Set(prev);
            next.has(url) ? next.delete(url) : next.add(url);
            return next;
        });
    };
    const openQuiz = async () => {
        setQuizOpen(true);
        if (mcqs.length > 0)
            return;
        setQuizLoading(true);
        try {
            const urls = items.map((i) => i.url);
            const { data } = await supabase
                .from('current_affairs_mcqs')
                .select('id, affair_url, headline, question, options, subject, edition_date, created_at')
                .in('affair_url', urls);
            setMcqs(data || []);
        }
        catch (err) {
            console.error('[DailyEdition] quiz fetch failed:', err);
            setMcqs([]);
        }
        finally {
            setQuizLoading(false);
        }
    };
    const prevDate = useMemo(() => {
        const d = new Date(currentDate);
        d.setDate(d.getDate() - 1);
        return d.toISOString().split('T')[0];
    }, [currentDate]);
    const nextDate = useMemo(() => {
        const d = new Date(currentDate);
        d.setDate(d.getDate() + 1);
        const nextStr = d.toISOString().split('T')[0];
        return nextStr <= today ? nextStr : null;
    }, [currentDate, today]);
    const doneCount = items.filter((i) => readUrls.has(i.url)).length;
    const allDone = items.length > 0 && doneCount === items.length;
    const quizCount = items.filter((i) => i.summary.has_quiz).length;
    const isToday = currentDate === today;
    const dateLabel = new Date(currentDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    return (React.createElement("section", { className: "mx-auto w-full max-w-3xl" },
        React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-x-6 gap-y-3" },
            React.createElement("div", { className: "flex items-center gap-1" },
                React.createElement(IconButton, { label: "Day before", icon: ChevronLeft, onClick: () => setCurrentDate(prevDate), className: "-ml-2.5" }),
                React.createElement("h2", { className: "text-lg font-semibold tabular-nums text-ink" }, isToday ? 'Today' : dateLabel),
                React.createElement(IconButton, { label: "Day after", icon: ChevronRight, disabled: !nextDate, onClick: () => nextDate && setCurrentDate(nextDate) }),
                !isToday && React.createElement(Button, { size: "sm", variant: "quiet", onClick: () => setCurrentDate(today) }, "Back to today")),
            items.length > 0 && !loading && (React.createElement("div", { className: "flex items-center gap-2" },
                React.createElement(Segmented, { label: "How much to show", value: compact ? 'short' : 'full', onChange: (id) => setCompact(id === 'short'), items: [{ id: 'full', label: 'Full' }, { id: 'short', label: 'Headlines' }] }),
                quizCount > 0 && React.createElement(Button, { size: "sm", onClick: openQuiz }, "Quiz me")))),
        loading ? (React.createElement("div", { className: "mt-6 space-y-4", "aria-label": "Loading the edition" }, [0, 1, 2].map((n) => React.createElement(Skeleton, { key: n, className: "h-44 w-full rounded-lg" })))) : items.length === 0 ? (React.createElement("div", { className: "mt-6" },
            React.createElement(EmptyState, { icon: CalendarDays, title: isToday ? "Today's edition isn't out yet" : 'No edition for this day', description: isToday ? 'It is put together as the ministries publish. Yesterday’s is one step back.' : 'Try the day before, or browse all the briefs.', actionText: "Browse all briefs", onAction: onBrowse }))) : (React.createElement(React.Fragment, null,
            React.createElement("div", { className: "mt-4" },
                React.createElement("div", { className: "flex justify-between text-ui tabular-nums text-ink-3" },
                    React.createElement("span", null,
                        doneCount,
                        " of ",
                        items.length,
                        " read"),
                    React.createElement("span", null,
                        "About ",
                        readingMinutes(items),
                        " min in all")),
                React.createElement("div", { className: "mt-2 h-1 overflow-hidden rounded-full bg-raised" },
                    React.createElement("div", { className: `h-full rounded-full transition-[width] duration-200 ease-out-quint ${allDone ? 'bg-good' : 'bg-gold'}`, style: { width: `${(doneCount / items.length) * 100}%` } }))),
            React.createElement("div", { role: "list", className: "mt-6 space-y-4" }, items.map((item) => {
                const s = item.summary;
                const classification = classifyArticle({ ...item, summary: { ...s } });
                const isRead = readUrls.has(item.url);
                const isOpen = !compact || opened.has(item.url);
                const others = (s.cluster_size || (s.sources?.length ?? 1)) - 1;
                return (React.createElement(Panel, { key: item.url, role: "listitem", className: "px-5 py-4 md:px-6 md:py-5" },
                    React.createElement("div", { className: "flex flex-wrap items-center gap-x-2 gap-y-1.5 text-ui text-ink-3" },
                        React.createElement("span", { className: "text-ink-2" }, articleIssuerLabel(item)),
                        React.createElement("span", null, item.source),
                        classification.primary && React.createElement("span", null,
                            classification.primary.paper,
                            ", ",
                            classification.primary.topic),
                        others > 0 && React.createElement(Badge, null, others === 1 ? '1 more source' : `${others} more sources`),
                        React.createElement(GroundingBadge, { grounding: s.grounding, verificationMethod: s.verification_method, source: item.source, sourceUrl: item.url })),
                    React.createElement("h3", { className: `mt-2 font-serif text-xl font-medium leading-snug text-balance ${isRead ? 'text-ink-2' : 'text-ink'}` }, compact ? (React.createElement("button", { type: "button", "aria-expanded": isOpen, onClick: () => toggleOpened(item.url), className: "flex w-full items-start justify-between gap-3 text-left cursor-pointer" },
                        item.headline,
                        React.createElement(ChevronDown, { className: `mt-1 size-4 shrink-0 text-ink-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}` }))) : item.headline),
                    isOpen && (React.createElement(React.Fragment, null,
                        React.createElement("ul", { className: "mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-ink-2 marker:text-ink-3" }, (s.bullets || []).slice(0, 3).map((bullet, i) => {
                            const claim = (s.claims || []).find((c) => c.text?.trim() === bullet?.trim()) || (s.claims || [])[i];
                            return React.createElement("li", { key: i },
                                bullet,
                                claim && React.createElement(SourceAnchor, { claim: claim }));
                        })),
                        React.createElement(ContestedCard, { contested: s.contested }),
                        (s.prelims || s.mains) && (React.createElement("dl", { className: "mt-4 grid gap-4 border-t border-line pt-4 text-sm leading-relaxed sm:grid-cols-2 sm:gap-6" },
                            s.prelims && React.createElement("div", null,
                                React.createElement("dt", { className: "font-semibold text-ink" }, "For Prelims"),
                                React.createElement("dd", { className: "mt-0.5 text-ink-2" }, s.prelims)),
                            s.mains && React.createElement("div", null,
                                React.createElement("dt", { className: "font-semibold text-ink" }, "For Mains"),
                                React.createElement("dd", { className: "mt-0.5 text-ink-2" }, s.mains)))))),
                    React.createElement("div", { className: "mt-4 flex items-center justify-between gap-3" },
                        React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                            React.createElement(Button, { size: "sm", variant: isRead ? 'quiet' : 'secondary', icon: Check, "aria-pressed": isRead, onClick: () => toggleRead(item.url), className: isRead ? '-ml-3 text-good' : '' }, isRead ? 'Read' : 'Mark as read'),
                            React.createElement(PolicyStoryLink, { item: item })),
                        item.url && (React.createElement("a", { href: item.url, target: "_blank", rel: "noopener noreferrer", className: "tap inline-flex items-center gap-1 text-ui" },
                            "Original ",
                            React.createElement(ArrowUpRight, { className: "size-3.5" }))))));
            })),
            allDone && (React.createElement(Notice, { tone: "good", icon: CircleCheck, className: "mt-6" },
                React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-3" },
                    React.createElement("span", null,
                        React.createElement("strong", { className: "font-semibold text-ink" }, "That is the whole edition."),
                        " A few questions now will help it stick."),
                    React.createElement("div", { className: "flex gap-2" },
                        quizCount > 0 && React.createElement(Button, { size: "sm", onClick: openQuiz }, "Quiz me"),
                        onOpenArenaQuiz && React.createElement(Button, { size: "sm", variant: "primary", onClick: onOpenArenaQuiz }, "Timed drill"))))))),
        React.createElement(EditionQuiz, { isOpen: quizOpen, mcqs: mcqs, loading: quizLoading, onClose: () => setQuizOpen(false) })));
}
const letterOf = (index) => String.fromCharCode(65 + index);
/** Practice questions written from the day's stories. Nothing here is ranked. */
function EditionQuiz({ isOpen, mcqs, loading, onClose }) {
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState(null);
    const [struck, setStruck] = useState(new Set());
    const [marking, setMarking] = useState(null);
    const [checking, setChecking] = useState(false);
    const [score, setScore] = useState(0);
    const question = mcqs[index];
    const finished = mcqs.length > 0 && index >= mcqs.length;
    const reset = () => {
        setPicked(null);
        setMarking(null);
        setStruck(new Set());
    };
    useEffect(() => {
        if (!isOpen)
            return;
        setIndex(0);
        setScore(0);
        reset();
    }, [isOpen]);
    const choose = async (key) => {
        if (picked || !question)
            return;
        setPicked(key);
        setChecking(true);
        try {
            const res = await fetchWithAuth('/api/explanation', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: `ca_${question.id}` }),
            });
            if (res.ok) {
                const data = await res.json();
                setMarking(data);
                if (data.correct_option === key)
                    setScore((n) => n + 1);
            }
        }
        catch (err) {
            console.warn('Failed to verify answer:', err);
        }
        finally {
            setChecking(false);
        }
    };
    return (React.createElement(Dialog, { isOpen: isOpen, onClose: onClose, size: "md", scrollKey: index, title: finished ? `You got ${score} of ${mcqs.length}` : 'Quiz on this edition', description: finished ? (score === mcqs.length ? 'All of them right.' : 'Go back over the stories you missed while they are fresh.') : question ? `Question ${index + 1} of ${mcqs.length}` : undefined, footer: finished || (!loading && mcqs.length === 0)
            ? React.createElement(Button, { variant: "primary", onClick: onClose }, "Done")
            : question && React.createElement(Button, { variant: "primary", disabled: !picked || checking, onClick: () => { reset(); setIndex(index + 1); } }, index + 1 === mcqs.length ? 'See your score' : 'Next question') }, loading ? (React.createElement("div", { className: "space-y-3 py-2" },
        React.createElement(Skeleton, { className: "h-5 w-4/5" }),
        [0, 1, 2, 3].map((n) => React.createElement(Skeleton, { key: n, className: "h-12" })))) : mcqs.length === 0 ? (React.createElement("p", { className: "py-2 text-sm text-ink-2" }, "There are no questions for this edition yet.")) : question ? (React.createElement(React.Fragment, null,
        React.createElement("p", { id: "edition-question", className: "whitespace-pre-line font-serif text-xl leading-snug text-ink" }, question.question),
        React.createElement("div", { role: "radiogroup", "aria-labelledby": "edition-question", className: "mt-4 space-y-2" }, question.options.map((option, i) => {
            const key = letterOf(i);
            return (React.createElement(AnswerOption, { key: key, optionKey: key, optionVal: option, isSelected: picked === key, isQuestionLocked: picked !== null, isOptionCorrect: marking?.correct_option ? marking.correct_option === key : undefined, isStruck: struck.has(key), onSelect: choose, onToggleStrike: (id) => setStruck((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; }) }));
        })),
        picked && !checking && (React.createElement("div", { className: "mt-5 border-t border-line pt-4", role: "status" }, marking ? (React.createElement(React.Fragment, null,
            React.createElement("p", { className: `mb-2 text-sm font-semibold ${marking.correct_option === picked ? 'text-good' : 'text-bad'}` }, marking.correct_option === picked ? 'Right.' : `Not this one. The answer is ${marking.correct_option}.`),
            React.createElement(ConceptInsightRenderer, { content: marking.explanation || question.explanation, showBadges: false }))) : (React.createElement("p", { className: "text-sm text-ink-2" }, "We could not mark this answer. Sign in, or check your connection.")))))) : null));
}
