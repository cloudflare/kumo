import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type {
  ArtifactsAuthor,
  ArtifactsAuthorsArgs,
  ArtifactsLoader,
  ArtifactsPerson,
} from "./artifacts-types";
interface Directory {
  getAuthor?: (person: ArtifactsPerson) => ArtifactsAuthor | undefined;
  loadAuthors?: ArtifactsLoader<
    Record<string, ArtifactsAuthor | undefined>,
    ArtifactsAuthorsArgs
  >;
}

export const AuthorDirectory = createContext<Directory>({});
const AuthorCache = createContext<ArtifactsAuthorStore | null>(null);

export function Authors({ children }: { children: ReactNode }) {
  const props = useContext(AuthorDirectory);
  const loadAuthors = useRef(props.loadAuthors);
  loadAuthors.current = props.loadAuthors;
  const [authors] = useState(() =>
    createAuthorStore(() => loadAuthors.current),
  );
  useEffect(() => () => authors.abort(), [authors]);
  return (
    <AuthorCache.Provider value={authors}>{children}</AuthorCache.Provider>
  );
}
type AuthorAnswer = ArtifactsAuthor | null | undefined;

const emailKey = (email: string) => email.trim().toLowerCase();

/**
 * One per root, so answers outlive navigation. People asked for in the same
 * render go out in one `loadAuthors` call on the next task.
 */
function createAuthorStore(
  getLoader: () => Directory["loadAuthors"] | undefined,
) {
  const answers = new Map<string, ArtifactsAuthor | null>();
  const queued = new Map<string, ArtifactsPerson>();
  const asked = new Set<string>();
  const listeners = new Set<() => void>();
  const controllers = new Set<AbortController>();
  let scheduled = false;

  const flush = () => {
    scheduled = false;
    const loader = getLoader();
    const people = [...queued.values()];
    queued.clear();
    if (!loader || people.length === 0) return;
    const keys = people.map((person) => emailKey(person.email));
    keys.forEach((key) => asked.add(key));
    const controller = new AbortController();
    controllers.add(controller);
    const settle = (found: Record<string, ArtifactsAuthor | undefined>) => {
      controllers.delete(controller);
      if (controller.signal.aborted) return;
      people.forEach((person, index) => {
        const key = keys[index]!;
        asked.delete(key);
        answers.set(key, found[person.email] ?? found[key] ?? null);
      });
      listeners.forEach((listener) => listener());
    };
    loader({ people }, { signal: controller.signal }).then(
      (found) => settle(found ?? {}),
      // Avatars are decoration: a failed lookup keeps the initials.
      () => settle({}),
    );
  };

  return {
    get: (email: string): AuthorAnswer => answers.get(emailKey(email)),
    request: (person: ArtifactsPerson) => {
      const key = emailKey(person.email);
      if (answers.has(key) || asked.has(key) || queued.has(key)) return;
      queued.set(key, person);
      if (!scheduled) {
        scheduled = true;
        setTimeout(flush, 0);
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Drops calls in flight; their people can be asked for again. */
    abort: () => {
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
      queued.clear();
      asked.clear();
    },
  };
}

export type ArtifactsAuthorStore = ReturnType<typeof createAuthorStore>;

/** An author as the block shows them, every field filled in. */
export interface ArtifactsShownAuthor {
  name: string;
  avatarUrl?: string | undefined;
  agent: boolean;
  href?: string | undefined;
}

/** `dependabot[bot]`-style names and emails, the git convention for bots. */
const looksLikeBot = (person: ArtifactsPerson) =>
  /\[bot\]/i.test(person.name) || /\[bot\]@/i.test(person.email);

/**
 * How the block shows `person`: `getAuthor` first, then what `loadAuthors`
 * answered, then the git name and the `[bot]` check. Asks `loadAuthors` only
 * when `getAuthor` gave neither a photo nor an agent flag.
 */
export function useAuthor(person: ArtifactsPerson): ArtifactsShownAuthor {
  const props = useContext(AuthorDirectory);
  const authors = useContext(AuthorCache)!;
  const own = props.getAuthor?.(person);
  const ask = Boolean(props.loadAuthors) && !own?.avatarUrl && !own?.agent;
  useEffect(() => {
    if (ask) authors.request(person);
    // A person is their email and name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, authors, person.email, person.name]);
  const loaded = useSyncExternalStore(
    authors.subscribe,
    () => (ask ? authors.get(person.email) : undefined),
    // The server never asks, so it renders what `getAuthor` gives.
    () => undefined,
  );
  return {
    name: own?.name ?? loaded?.name ?? person.name,
    avatarUrl: own?.avatarUrl ?? loaded?.avatarUrl,
    agent: own?.agent ?? loaded?.agent ?? looksLikeBot(person),
    href: own?.href ?? loaded?.href,
  };
}
