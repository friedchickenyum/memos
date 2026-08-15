import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RelevanceStars } from "@/components/MemoContent/RelevanceStars";

describe("RelevanceStars", () => {
  it("renders a real half-filled fourth star for a 3.5 rating", () => {
    const { container } = render(<RelevanceStars score={7} />);

    expect(screen.getByLabelText("3.5 out of 5 stars")).toBeInTheDocument();
    expect(container.querySelector('[style="width: 50%;"]')).toBeInTheDocument();
    expect(container.textContent).not.toContain("⯪");
  });
});
