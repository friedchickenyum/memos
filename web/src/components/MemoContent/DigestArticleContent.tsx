import { ChevronDownIcon, FlagIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Attachment } from "@/types/proto/api/v1/attachment_service_pb";
import { DigestArticleFilterContext } from "./DigestArticleFilterContext";
import { MemoMarkdownRenderer } from "./MemoMarkdownRenderer";
import { UserRatingStars } from "./UserRatingStars";
import { useDigestStudyTracking } from "./useDigestStudyTracking";

const ARTICLE_START = /<!--\s*digest-article:start:([^\s]+)\s*-->/g;
const ARTICLE_END = "<!-- digest-article:end -->";
const DIGEST_DATE = /<!--\s*ternwise-digest-date:(\d{4}-\d{2}-\d{2})\s*-->/;
const TAG_PATTERN = /(?:^|\s)#([\p{L}\p{N}_-]+)/gu;
const LEGACY_STAR_RATING = /[★⯪☆]+\s+((?:[0-5](?:\.5)?)\/5)/g;
const SIMPLE_RELEVANCE_EXPLANATION =
  "<small data-digest-relevance-note><strong>How relevance was determined:</strong> Relevance reflects how closely each article's abstract matches your research interests. Your highest-priority keywords and articles with useful findings or methods receive more weight. Articles below 1.5/5 are excluded. Full text is used to improve summaries when available; otherwise the abstract is used.</small>";

export interface DigestArticle {
  id: string;
  content: string;
  tags: string[];
}

export interface ParsedDigestContent {
  preamble: string;
  articles: DigestArticle[];
  footer: string;
  digestDate?: string;
}

interface ArticleMarker {
  flagged: boolean;
  color: string;
}

export interface SplitArticleContent {
  title: string;
  metadata: string;
  details: string;
}

interface DigestArticleContentProps {
  parsed: ParsedDigestContent;
  attachments?: Attachment[];
  resolvedMentionUsernames: Set<string>;
  memoName?: string;
  compact?: boolean;
}

const MARKER_COLORS = [
  { name: "Blue", value: "#285c7e" },
  { name: "Teal", value: "#0f766e" },
  { name: "Coral", value: "#c2413a" },
  { name: "Green", value: "#16a34a" },
  { name: "Plum", value: "#7e3f8f" },
];

const tagsIn = (content: string): string[] => {
  const tags = new Set<string>();
  for (const match of content.matchAll(TAG_PATTERN)) tags.add(match[1]);
  return Array.from(tags);
};

const titleIn = (content: string): string => {
  const heading = content.match(/^###\s+(.+)$/m)?.[1]?.trim() || "Untitled article";
  return heading
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .trim();
};

export const splitArticleContent = (content: string): SplitArticleContent => {
  const lines = content.trim().split("\n");
  const titleIndex = lines.findIndex((line) => /^###\s+/.test(line.trim()));
  if (titleIndex < 0) return { title: "", metadata: "", details: content.trim() };

  const title = lines[titleIndex].trim();
  const relevanceIndex = lines.findIndex((line, index) => index > titleIndex && /^\*\*Research relevance:\*\*/.test(line.trim()));
  const publicationIndex = lines.findIndex((line, index) => index > titleIndex && /^\*\*Published:\*\*/.test(line.trim()));
  const metadataEnd = relevanceIndex >= 0 ? relevanceIndex : publicationIndex;
  if (metadataEnd < 0) {
    return {
      title,
      metadata: "",
      details: lines
        .slice(titleIndex + 1)
        .join("\n")
        .trim(),
    };
  }
  return {
    title,
    metadata: lines
      .slice(titleIndex + 1, metadataEnd + 1)
      .join("\n")
      .trim(),
    details: lines
      .slice(metadataEnd + 1)
      .join("\n")
      .trim(),
  };
};

const articleDomId = (id: string): string => `digest-article-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;

const normalizeArticleContent = (content: string): string =>
  content
    .replace(LEGACY_STAR_RATING, (_match, rating: string) => {
      const score = Math.round(Number.parseFloat(rating) * 2);
      return `<span data-relevance-score="${score}"></span> ${rating}`;
    })
    .replace(/^\*\*(Key findings|Key numbers|Methods|Limitations)\*\*$/gm, "#### $1");

const normalizeDigestFooter = (footer: string): string => {
  if (footer.includes("data-digest-relevance-note")) return footer;
  return footer.replace(/<small><strong>How relevance was determined:<\/strong>[\s\S]*?<\/small>/, SIMPLE_RELEVANCE_EXPLANATION);
};

export const parseDigestArticleContent = (content: string): ParsedDigestContent | undefined => {
  ARTICLE_START.lastIndex = 0;
  const first = ARTICLE_START.exec(content);
  if (!first) return undefined;

  const digestDate = content.match(DIGEST_DATE)?.[1];
  let preamble = content.slice(0, first.index).replace(DIGEST_DATE, "").trim();
  let selectionSummary = "";
  preamble = preamble
    .split("\n")
    .filter((line) => {
      if (!line.trim().startsWith("PubMed returned ")) return true;
      selectionSummary = `<small data-digest-selection-note>${line.trim()}</small>`;
      return false;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const articles: DigestArticle[] = [];
  let match: RegExpExecArray | null = first;
  let footerStart = first.index;

  while (match) {
    const bodyStart = match.index + match[0].length;
    const bodyEnd = content.indexOf(ARTICLE_END, bodyStart);
    if (bodyEnd < 0) return undefined;
    const articleContent = normalizeArticleContent(content.slice(bodyStart, bodyEnd).trim());
    articles.push({ id: match[1], content: articleContent, tags: tagsIn(articleContent) });
    footerStart = bodyEnd + ARTICLE_END.length;
    ARTICLE_START.lastIndex = footerStart;
    match = ARTICLE_START.exec(content);
  }

  return {
    preamble,
    articles,
    footer: [selectionSummary, normalizeDigestFooter(content.slice(footerStart).trim())].filter(Boolean).join("\n\n"),
    digestDate,
  };
};

export const DigestArticleContent = ({ parsed, attachments, resolvedMentionUsernames, memoName, compact }: DigestArticleContentProps) => {
  const [activeTag, setActiveTag] = useState("");
  const [expandedArticles, setExpandedArticles] = useState<Set<string>>(new Set());
  const [markers, setMarkers] = useState<Record<string, ArticleMarker>>({});
  const storageKey = `digest-article-markers:${memoName || "preview"}`;
  const digestContentRef = useRef<HTMLDivElement>(null);
  const studyTracking = useDigestStudyTracking({
    articleIds: parsed.articles.map((article) => article.id),
    containerRef: digestContentRef,
    digestDate: parsed.digestDate,
  });

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setMarkers(JSON.parse(saved) as Record<string, ArticleMarker>);
    } catch {
      setMarkers({});
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(markers));
    } catch {
      // Digest remains usable when browser storage is unavailable.
    }
  }, [markers, storageKey]);

  const allTags = useMemo(
    () => Array.from(new Set(parsed.articles.flatMap((article) => article.tags))).sort((a, b) => a.localeCompare(b)),
    [parsed.articles],
  );
  const visibleArticles = activeTag ? parsed.articles.filter((article) => article.tags.includes(activeTag)) : parsed.articles;

  const updateMarker = (id: string, marker: ArticleMarker) => {
    setMarkers((current) => ({ ...current, [id]: marker }));
    studyTracking.record(id, "color_flag", marker.flagged ? 1 : 0);
  };

  const setArticleExpanded = (id: string, expanded: boolean) => {
    setExpandedArticles((current) => {
      const next = new Set(current);
      if (expanded) next.add(id);
      else next.delete(id);
      return next;
    });
    studyTracking.setExpanded(id, expanded);
  };

  const jumpToArticle = (id: string) => {
    studyTracking.record(id, "toc_select");
    setArticleExpanded(id, true);
    window.requestAnimationFrame(() => {
      const target = document.getElementById(articleDomId(id));
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      target.focus({ preventScroll: true });
    });
  };

  const renderer = (content: string) => (
    <MemoMarkdownRenderer
      content={content}
      attachments={attachments}
      resolvedMentionUsernames={resolvedMentionUsernames}
      memoName={memoName}
      compact={compact}
    />
  );

  return (
    <div
      ref={digestContentRef}
      className="w-full space-y-5 text-base leading-7 [&_[data-digest-search-window]]:mt-1 [&_[data-digest-search-window]]:text-base [&_[data-digest-search-window]]:font-medium [&_[data-digest-fallback-note]]:mt-1 [&_[data-digest-fallback-note]]:block [&_[data-digest-fallback-note]]:text-xs [&_[data-digest-fallback-note]]:leading-5 [&_[data-digest-fallback-note]]:text-muted-foreground [&_[data-digest-relevance-note]]:mt-2 [&_[data-digest-relevance-note]]:block [&_[data-digest-relevance-note]]:text-xs [&_[data-digest-relevance-note]]:leading-5 [&_[data-digest-relevance-note]]:text-muted-foreground [&_[data-digest-selection-note]]:block [&_[data-digest-selection-note]]:text-right [&_[data-digest-selection-note]]:text-xs [&_[data-digest-selection-note]]:leading-5 [&_[data-digest-selection-note]]:text-muted-foreground"
      data-digest-content
    >
      {parsed.preamble && renderer(parsed.preamble)}
      {allTags.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/55 p-3.5"
          data-digest-article-filters
        >
          <span className="mr-1 text-sm font-semibold text-foreground">Filter by topic</span>
          <button
            type="button"
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTag === "" ? "border-primary bg-primary text-primary-foreground shadow-xs" : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"}`}
            onClick={(event) => {
              event.stopPropagation();
              setActiveTag("");
            }}
          >
            All ({parsed.articles.length})
          </button>
          {allTags.map((tag) => (
            <button
              type="button"
              key={tag}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTag === tag ? "border-primary bg-primary text-primary-foreground shadow-xs" : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"}`}
              onClick={(event) => {
                event.stopPropagation();
                setActiveTag(activeTag === tag ? "" : tag);
              }}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
      <nav className="rounded-xl border border-border bg-accent/55 p-4" aria-label="Articles in this digest" data-digest-article-navigation>
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <strong className="text-sm text-primary">In this digest</strong>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            {visibleArticles.length} {visibleArticles.length === 1 ? "article" : "articles"}
          </span>
        </div>
        <ol className="grid gap-1.5">
          {visibleArticles.map((article) => {
            const articleNumber = parsed.articles.findIndex((candidate) => candidate.id === article.id) + 1;
            return (
              <li key={article.id}>
                <button
                  type="button"
                  className="group flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left text-sm leading-5 text-foreground transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={(event) => {
                    event.stopPropagation();
                    jumpToArticle(article.id);
                  }}
                >
                  <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {articleNumber}
                  </span>
                  <span className="font-medium group-hover:text-primary">{titleIn(article.content)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="space-y-5" data-digest-articles>
        {visibleArticles.map((article) => {
          const marker = markers[article.id] || { flagged: false, color: MARKER_COLORS[0].value };
          const articleNumber = parsed.articles.findIndex((candidate) => candidate.id === article.id) + 1;
          const expanded = expandedArticles.has(article.id);
          const sections = splitArticleContent(article.content);
          return (
            <DigestArticleFilterContext.Provider
              key={article.id}
              value={{ activeTag, selectTag: (tag) => setActiveTag(activeTag === tag ? "" : tag) }}
            >
              <article
                id={articleDomId(article.id)}
                tabIndex={-1}
                className="relative scroll-mt-5 overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_h3]:mb-3 [&_h3]:mt-0 [&_h3]:text-[1.45rem] [&_h3]:font-bold [&_h3]:leading-[1.28] [&_h3]:tracking-[-0.018em] [&_h3]:text-primary [&_h4]:mb-1.5 [&_h4]:mt-5 [&_h4]:text-base [&_h4]:font-bold [&_h4]:text-foreground [&_li]:leading-6 [&_p]:leading-6"
                style={{ borderLeftColor: marker.flagged ? marker.color : undefined, borderLeftWidth: marker.flagged ? 4 : undefined }}
                data-digest-article-id={article.id}
                onClick={(event) => {
                  const target = event.target as HTMLElement;
                  const link = target.closest<HTMLAnchorElement>('a[href*="pubmed.ncbi.nlm.nih.gov"]');
                  if (link) studyTracking.record(article.id, "pubmed_open");
                }}
              >
                <div className="-mx-6 -mt-6 mb-5 border-b border-border bg-muted/30 px-4 py-2.5">
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-secondary-foreground">
                    Article {articleNumber} of {parsed.articles.length}
                  </span>
                </div>
                <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
                  <div>
                    {sections.title && renderer(sections.title)}
                    {sections.metadata && renderer(sections.metadata)}
                  </div>
                  <UserRatingStars pmid={article.id} digestDate={parsed.digestDate} />
                </div>
                {sections.details && (
                  <button
                    type="button"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-sm font-semibold text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-expanded={expanded}
                    onClick={(event) => {
                      event.stopPropagation();
                      setArticleExpanded(article.id, !expanded);
                    }}
                  >
                    <ChevronDownIcon className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
                    {expanded ? "Hide summary" : "Expand summary"}
                  </button>
                )}
                {expanded && (
                  <div className="mt-3 border-t border-border pt-4" data-expanded-article-summary>
                    <div className="mb-2 flex flex-wrap items-center gap-1.5" data-article-marker-controls>
                      <button
                        type="button"
                        className="mr-1 inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={marker.flagged ? "Remove article flag" : "Flag article"}
                        title={marker.flagged ? "Remove article flag" : "Flag article"}
                        onClick={(event) => {
                          event.stopPropagation();
                          updateMarker(article.id, { ...marker, flagged: !marker.flagged });
                        }}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border"
                          style={{ borderColor: marker.color, backgroundColor: marker.flagged ? marker.color : "transparent" }}
                        />
                        <FlagIcon className="h-3.5 w-3.5" />
                        {marker.flagged ? "Flagged" : "Flag"}
                      </button>
                      {MARKER_COLORS.map((color) => (
                        <button
                          type="button"
                          key={color.value}
                          className="h-5 w-5 rounded-full border-2 border-card ring-offset-1 hover:ring-2 hover:ring-ring"
                          style={{
                            backgroundColor: color.value,
                            outline: marker.flagged && marker.color === color.value ? `2px solid ${color.value}` : undefined,
                          }}
                          aria-label={`Flag article ${color.name.toLowerCase()}`}
                          title={`${color.name} flag`}
                          onClick={(event) => {
                            event.stopPropagation();
                            updateMarker(article.id, { flagged: true, color: color.value });
                          }}
                        />
                      ))}
                    </div>
                    {renderer(sections.details)}
                  </div>
                )}
              </article>
            </DigestArticleFilterContext.Provider>
          );
        })}
      </div>
      {parsed.footer && (
        <footer className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground [&_p]:leading-5">
          {renderer(parsed.footer)}
        </footer>
      )}
    </div>
  );
};
