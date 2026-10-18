import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRatingStars } from "@/components/MemoContent/UserRatingStars";

describe("UserRatingStars", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("previews the exact half-star value before it is selected", () => {
    render(<UserRatingStars pmid="12345" digestDate="2026-10-14" />);

    const halfStar = screen.getByRole("radio", { name: "Rate 3.5 out of 5" });
    fireEvent.mouseEnter(halfStar);

    expect(screen.getByText("Preview: 3.5 / 5")).toBeInTheDocument();
    expect(screen.getByText("Click to rate 3.5")).toBeInTheDocument();

    fireEvent.mouseLeave(screen.getByRole("radiogroup"));
    expect(screen.getByText("Not rated")).toBeInTheDocument();
  });
});
