import { FlagIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Attachment } from "@/types/proto/api/v1/attachment_service_pb";
import { DigestArticleFilterContext } from "./DigestArticleFilterContext";
import { MemoMarkdownRenderer } from "./MemoMarkdownRenderer";

const ARTICLE_START = /<!--\s*digest-article:start:([^\s]+)\s*-->/g;
const ARTICLE_END = "<!-- digest-article:end -->";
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
}

interface ArticleMarker {
  flagged: boolean;
  color: string;
}

interface DigestArticleContentProps {
  parsed: ParsedDigestContent;
  attachments?: Attachment[];
  resolvedMentionUsernames: Set<string>;
  memoName?: string;
  compact?: boolean;
}

const MARKER_COLORS = [
  { name: "Amber", value: "#d97706" },
  { name: "Red", value: "#dc2626" },
  { name: "Blue", value: "#2563eb" },
  { name: "Green", value: "#16a34a" },
  { name: "Purple", value: "#9333ea" },
];

const tagsIn = (content: string): string[] => {
  const tags = new Set<string>();
  for (const match of content.matchAll(TAG_PATTERN)) tags.add(match[1]);
  return Array.from(tags);
};

const normalizeArticleContent = (content: string): string =>
  content
    .replace(LEGACY_STAR_RATING, (_match, rating: string) => {
      const score = Math.round(Number.parseFloat(rating) * 2);
      return `<span data-relevance-score="${score}"></span> ${rating}`;
    })
    .replace(/^\*\*(Key findings|Methods|Limitations)\*\*$/gm, "#### $1");

const normalizeDigestFooter = (footer: string): string => {
  if (footer.includes("data-digest-relevance-note")) return footer;
  return footer.replace(/<small><strong>How relevance was determined:<\/strong>[\s\S]*?<\/small>/, SIMPLE_RELEVANCE_EXPLANATION);
};

export const parseDigestArticleContent = (content: string): ParsedDigestContent | undefined => {
  ARTICLE_START.lastIndex = 0;
  const first = ARTICLE_START.exec(content);
  if (!first) return undefined;

  let preamble = content.slice(0, first.index).trim();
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
  };
};

export const DigestArticleContent = ({ parsed, attachments, resolvedMentionUsernames, memoName, compact }: DigestArticleContentProps) => {
  const [activeTag, setActiveTag] = useState("");
  const [markers, setMarkers] = useState<Record<string, ArticleMarker>>({});
  const storageKey = `digest-article-markers:${memoName || "preview"}`;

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
      className="w-full space-y-5 text-[15px] leading-7 [&_[data-digest-search-window]]:mt-1 [&_[data-digest-search-window]]:text-base [&_[data-digest-search-window]]:font-medium [&_[data-digest-fallback-note]]:mt-1 [&_[data-digest-fallback-note]]:block [&_[data-digest-fallback-note]]:text-xs [&_[data-digest-fallback-note]]:leading-5 [&_[data-digest-fallback-note]]:text-muted-foreground [&_[data-digest-relevance-note]]:mt-2 [&_[data-digest-relevance-note]]:block [&_[data-digest-relevance-note]]:text-xs [&_[data-digest-relevance-note]]:leading-5 [&_[data-digest-relevance-note]]:text-muted-foreground [&_[data-digest-selection-note]]:block [&_[data-digest-selection-note]]:text-right [&_[data-digest-selection-note]]:text-xs [&_[data-digest-selection-note]]:leading-5 [&_[data-digest-selection-note]]:text-muted-foreground"
      data-digest-content
    >
      {parsed.preamble && renderer(parsed.preamble)}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/35 p-3.5" data-digest-article-filters>
          <span className="mr-1 text-sm font-semibold text-foreground/80">Filter articles:</span>
          <button
            type="button"
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${activeTag === "" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-primary/5"}`}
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
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${activeTag === tag ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-primary/5"}`}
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
      <div className="space-y-5" data-digest-articles>
        {visibleArticles.map((article) => {
          const marker = markers[article.id] || { flagged: false, color: MARKER_COLORS[0].value };
          return (
            <DigestArticleFilterContext.Provider
              key={article.id}
              value={{ activeTag, selectTag: (tag) => setActiveTag(activeTag === tag ? "" : tag) }}
            >
              <article
                className="relative rounded-xl border border-border/90 bg-card p-5 pl-6 shadow-sm transition-shadow hover:shadow-md [&_h3]:mb-3 [&_h3]:mt-0 [&_h3]:text-[1.45rem] [&_h3]:font-bold [&_h3]:leading-[1.25] [&_h3]:tracking-[-0.01em] [&_h3]:text-primary [&_h4]:mb-1.5 [&_h4]:mt-5 [&_h4]:text-base [&_h4]:font-bold [&_h4]:text-foreground [&_li]:leading-6 [&_p]:leading-6"
                style={{ borderLeftColor: marker.flagged ? marker.color : undefined, borderLeftWidth: marker.flagged ? 4 : undefined }}
                data-digest-article-id={article.id}
              >
                <div className="mb-3 flex items-center justify-end gap-1.5 border-b border-border/60 pb-2" data-article-marker-controls>
                  <button
                    type="button"
                    className="mr-1 inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted"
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
                {renderer(article.content)}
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
