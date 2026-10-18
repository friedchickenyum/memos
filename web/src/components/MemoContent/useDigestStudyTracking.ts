import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

const SCIENCE_API = "http://127.0.0.1:8001/api";
const ACTIVE_FLUSH_SECONDS = 15;
const ACTIVE_SESSION_CAP_SECONDS = 600;

export type StudyInteractionType = "summary_expand" | "active_reading" | "pubmed_open" | "return_visit" | "color_flag" | "toc_select";

interface StudyFeatureStatus {
  interaction_tracking_enabled: boolean;
}

interface UseDigestStudyTrackingOptions {
  articleIds: string[];
  containerRef: RefObject<HTMLDivElement | null>;
  digestDate?: string;
}

const uniqueId = (): string => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const useDigestStudyTracking = ({ articleIds, containerRef, digestDate = "" }: UseDigestStudyTrackingOptions) => {
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);
  const sessionId = useRef(uniqueId());
  const expandedIds = useRef(new Set<string>());
  const visibleIds = useRef(new Set<string>());
  const pendingSeconds = useRef(new Map<string, number>());
  const totalSeconds = useRef(new Map<string, number>());
  const returnedThisSession = useRef(new Set<string>());
  const lastActivityAt = useRef(Date.now());
  const articleKey = articleIds.join("|");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${SCIENCE_API}/study-features`, { signal: controller.signal, credentials: "omit" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Study feature status could not be loaded");
        return (await response.json()) as StudyFeatureStatus;
      })
      .then((status) => {
        enabledRef.current = status.interaction_tracking_enabled;
        setEnabled(status.interaction_tracking_enabled);
      })
      .catch(() => {
        enabledRef.current = false;
        setEnabled(false);
      });
    return () => controller.abort();
  }, []);

  const postEvent = useCallback(
    (pmid: string, eventType: StudyInteractionType, value = 1) => {
      if (!enabledRef.current) return Promise.resolve();
      return fetch(`${SCIENCE_API}/interactions`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pmid,
          digest_date: digestDate,
          event_type: eventType,
          value,
          session_id: sessionId.current,
          event_key: uniqueId(),
        }),
      })
        .then(() => undefined)
        .catch(() => undefined);
    },
    [digestDate],
  );

  const record = useCallback(
    (pmid: string, eventType: Exclude<StudyInteractionType, "active_reading" | "return_visit">, value = 1) => {
      if (!enabledRef.current) return;
      try {
        const seenKey = `ternwise-study-seen:${digestDate}:${pmid}`;
        const previousSession = window.localStorage.getItem(seenKey);
        if (previousSession && previousSession !== sessionId.current && !returnedThisSession.current.has(pmid)) {
          returnedThisSession.current.add(pmid);
          void postEvent(pmid, "return_visit");
        }
        window.localStorage.setItem(seenKey, sessionId.current);
      } catch {
        // Tracking remains usable if private browsing blocks local storage.
      }
      void postEvent(pmid, eventType, value);
    },
    [digestDate, postEvent],
  );

  const flushActiveReading = useCallback(
    (pmid?: string) => {
      const ids = pmid ? [pmid] : Array.from(pendingSeconds.current.keys());
      for (const id of ids) {
        const seconds = pendingSeconds.current.get(id) || 0;
        if (seconds <= 0) continue;
        pendingSeconds.current.set(id, 0);
        void postEvent(id, "active_reading", seconds);
      }
    },
    [postEvent],
  );

  const setExpanded = useCallback(
    (pmid: string, expanded: boolean) => {
      if (expanded) {
        expandedIds.current.add(pmid);
        record(pmid, "summary_expand");
      } else {
        expandedIds.current.delete(pmid);
        flushActiveReading(pmid);
      }
    },
    [flushActiveReading, record],
  );

  useEffect(() => {
    if (!enabled || !containerRef.current) return;
    const root = containerRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.digestArticleId;
          if (!id) continue;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) visibleIds.current.add(id);
          else visibleIds.current.delete(id);
        }
      },
      { threshold: [0, 0.5, 1] },
    );
    for (const element of root.querySelectorAll<HTMLElement>("[data-digest-article-id]")) observer.observe(element);

    const noteActivity = () => {
      lastActivityAt.current = Date.now();
    };
    window.addEventListener("pointerdown", noteActivity, { passive: true });
    window.addEventListener("keydown", noteActivity);
    window.addEventListener("scroll", noteActivity, { passive: true });

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - lastActivityAt.current >= 30_000) return;
      for (const id of expandedIds.current) {
        if (!visibleIds.current.has(id)) continue;
        const total = totalSeconds.current.get(id) || 0;
        if (total >= ACTIVE_SESSION_CAP_SECONDS) continue;
        totalSeconds.current.set(id, total + 1);
        const pending = (pendingSeconds.current.get(id) || 0) + 1;
        pendingSeconds.current.set(id, pending);
        if (pending >= ACTIVE_FLUSH_SECONDS) flushActiveReading(id);
      }
    }, 1000);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", noteActivity);
      window.removeEventListener("keydown", noteActivity);
      window.removeEventListener("scroll", noteActivity);
      flushActiveReading();
    };
  }, [articleKey, containerRef, enabled, flushActiveReading]);

  return { enabled, record, setExpanded };
};
