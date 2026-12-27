export const QUIZ_PROGRESS_STORAGE_KEY = 'tark_ca_quiz_progress_v1';
export const QUIZ_PROGRESS_EVENT = 'tark:quiz-progress-updated';

export interface ArticleQuizCompletion {
  affairUrl: string;
  questionId?: string;
  completedAt: string;
  correct: number;
  total: number;
  articleCorrect?: boolean;
}

export interface EditionQuizCompletion {
  editionDate: string;
  completedAt: string;
  correct: number;
  total: number;
}

export interface QuizProgressStore {
  articles: Record<string, ArticleQuizCompletion>;
  editions: Record<string, EditionQuizCompletion>;
}

const EMPTY_STORE: QuizProgressStore = { articles: {}, editions: {} };

export function normalizeArticleProgressKey(affairUrl?: string | null): string {
  return (affairUrl || '').trim().replace(/\/+$/, '').toLowerCase();
}

function getStorage(storage?: Pick<Storage, 'getItem' | 'setItem'>): Pick<Storage, 'getItem' | 'setItem'> | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

export function loadQuizProgress(storage?: Pick<Storage, 'getItem' | 'setItem'>): QuizProgressStore {
  const store = getStorage(storage);
  if (!store) return { articles: {}, editions: {} };
  try {
    const raw = store.getItem(QUIZ_PROGRESS_STORAGE_KEY);
    if (!raw) return { articles: {}, editions: {} };
    const parsed = JSON.parse(raw);
    return {
      articles: parsed?.articles && typeof parsed.articles === 'object' ? parsed.articles : {},
      editions: parsed?.editions && typeof parsed.editions === 'object' ? parsed.editions : {},
    };
  } catch {
    return { ...EMPTY_STORE, articles: {}, editions: {} };
  }
}

function saveQuizProgress(next: QuizProgressStore, storage?: Pick<Storage, 'getItem' | 'setItem'>): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(QUIZ_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(QUIZ_PROGRESS_EVENT));
    }
  } catch {
    /* ignore storage quota errors */
  }
}

export function recordArticleQuizCompletion(
  entry: Omit<ArticleQuizCompletion, 'completedAt'> & { completedAt?: string },
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): QuizProgressStore {
  const key = normalizeArticleProgressKey(entry.affairUrl);
  const current = loadQuizProgress(storage);
  if (!key) return current;

  const next: QuizProgressStore = {
    ...current,
    articles: {
      ...current.articles,
      [key]: {
        affairUrl: entry.affairUrl,
        questionId: entry.questionId,
        completedAt: entry.completedAt || new Date().toISOString(),
        correct: entry.correct,
        total: entry.total,
        articleCorrect: entry.articleCorrect,
      },
    },
  };
  saveQuizProgress(next, storage);
  return next;
}

export function recordEditionQuizCompletion(
  entry: Omit<EditionQuizCompletion, 'completedAt'> & { completedAt?: string },
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): QuizProgressStore {
  const dateKey = (entry.editionDate || '').trim();
  const current = loadQuizProgress(storage);
  if (!dateKey) return current;

  const next: QuizProgressStore = {
    ...current,
    editions: {
      ...current.editions,
      [dateKey]: {
        editionDate: dateKey,
        completedAt: entry.completedAt || new Date().toISOString(),
        correct: entry.correct,
        total: entry.total,
      },
    },
  };
  saveQuizProgress(next, storage);
  return next;
}

export function getArticleQuizCompletion(
  affairUrl?: string | null,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): ArticleQuizCompletion | null {
  const key = normalizeArticleProgressKey(affairUrl);
  if (!key) return null;
  const store = loadQuizProgress(storage);
  return store.articles[key] || null;
}

export function getEditionQuizCompletion(
  editionDate?: string | null,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): EditionQuizCompletion | null {
  const dateKey = (editionDate || '').trim();
  if (!dateKey) return null;
  const store = loadQuizProgress(storage);
  return store.editions[dateKey] || null;
}
