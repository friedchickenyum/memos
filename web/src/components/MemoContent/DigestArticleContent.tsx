import { FlagIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Attachment } from "@/types/proto/api/v1/attachment_service_pb";
import { DigestArticleFilterContext } from "./DigestArticleFilterContext";
import { MemoMarkdownRenderer } from "./MemoMarkdownRenderer";

const ARTICLE_START = /<!--\s*digest-article:start:([^\s]+)\s*-->/g;
const ARTICLE_END = "<!-- digest-article:end -->";
const TAG_PATTERN = /(?:^|\s)#([\p{L}\p{N}_-]+)/gu;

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

export const parseDigestArticleContent = (content: string): ParsedDigestContent | undefined => {
  ARTICLE_START.lastIndex = 0;
  const first = ARTICLE_START.exec(content);
  if (!first) return undefined;

  const preamble = content.slice(0, first.index).trim();
  const articles: DigestArticle[] = [];
  let match: RegExpExecArray | null = first;
  let footerStart = first.index;

  while (match) {
    const bodyStart = match.index + match[0].length;
    const bodyEnd = content.indexOf(ARTICLE_END, bodyStart);
    if (bodyEnd < 0) return undefined;
    const articleContent = content.slice(bodyStart, bodyEnd).trim();
    articles.push({ id: match[1], content: articleContent, tags: tagsIn(articleContent) });
    footerStart = bodyEnd + ARTICLE_END.length;
    ARTICLE_START.lastIndex = footerStart;
    match = ARTICLE_START.exec(content);
  }

  return {
    preamble,
    articles,
    footer: content.slice(footerStart).trim(),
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
    <div className="w-full space-y-4">
      {parsed.preamble && renderer(parsed.preamble)}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3" data-digest-article-filters>
          <span className="mr-1 text-sm font-medium text-muted-foreground">Show articles:</span>
          <button
            type="button"
            className={`rounded-full border px-2.5 py-1 text-xs ${activeTag === "" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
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
              className={`rounded-full border px-2.5 py-1 text-xs ${activeTag === tag ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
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
      <div className="space-y-4" data-digest-articles>
        {visibleArticles.map((article) => {
          const marker = markers[article.id] || { flagged: false, color: MARKER_COLORS[0].value };
          return (
            <DigestArticleFilterContext.Provider
              key={article.id}
              value={{ activeTag, selectTag: (tag) => setActiveTag(activeTag === tag ? "" : tag) }}
            >
              <article
                className="relative rounded-xl border border-border bg-card p-4 pl-5 shadow-xs"
                style={{ borderLeftColor: marker.flagged ? marker.color : undefined, borderLeftWidth: marker.flagged ? 4 : undefined }}
                data-digest-article-id={article.id}
              >
                <div className="mb-2 flex items-center justify-end gap-1.5" data-article-marker-controls>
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
      {parsed.footer && renderer(parsed.footer)}
    </div>
  );
};
