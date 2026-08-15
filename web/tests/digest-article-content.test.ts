import { describe, expect, it } from "vitest";
import { parseDigestArticleContent } from "@/components/MemoContent/DigestArticleContent";

describe("digest article content", () => {
  it("parses each marked article as a separate entity", () => {
    const parsed = parseDigestArticleContent(`## Daily Research Digest

Intro text.

<!-- digest-article:start:123 -->
### First paper

#crispr #t-cells

Summary one.
<!-- digest-article:end -->

<!-- digest-article:start:456 -->
### Second paper

#crispr

Summary two.
<!-- digest-article:end -->

<small>How relevance was determined.</small>`);

    expect(parsed?.preamble).toContain("Daily Research Digest");
    expect(parsed?.articles).toEqual([
      expect.objectContaining({ id: "123", tags: ["crispr", "t-cells"] }),
      expect.objectContaining({ id: "456", tags: ["crispr"] }),
    ]);
    expect(parsed?.footer).toContain("How relevance was determined");
  });

  it("leaves ordinary notes on the standard memo renderer", () => {
    expect(parseDigestArticleContent("A regular #note")).toBeUndefined();
  });

  it("upgrades an earlier digest to the new footer, headings, and star renderer", () => {
    const parsed = parseDigestArticleContent(`## Daily Research Digest - 2026-08-14

PubMed returned 158 unique candidates. The 10 highest-ranked articles are shown.

<!-- digest-article:start:123 -->
### A paper

**Research relevance:** ★★★⯪☆ 3.5/5

**Methods**
<!-- digest-article:end -->

<small><strong>How relevance was determined:</strong> Legacy technical explanation.</small>`);

    expect(parsed?.preamble).not.toContain("PubMed returned");
    expect(parsed?.articles[0].content).toContain('<span data-relevance-score="7"></span> 3.5/5');
    expect(parsed?.articles[0].content).toContain("#### Methods");
    expect(parsed?.footer).toContain("data-digest-selection-note");
    expect(parsed?.footer).toContain("data-digest-relevance-note");
    expect(parsed?.footer).not.toContain("Legacy technical explanation");
  });

  it("rejects an incomplete article marker instead of hiding content", () => {
    expect(parseDigestArticleContent("<!-- digest-article:start:123 -->\nIncomplete")).toBeUndefined();
  });
});
