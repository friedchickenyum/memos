import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ScienceAssistant from "@/pages/ScienceAssistant";

describe("Science Assistant page", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("embeds the local Science Assistant and offers a separate-window fallback", () => {
    vi.stubEnv("VITE_SCIENCE_ASSISTANT_URL", "http://localhost:8123");

    render(<ScienceAssistant />);

    expect(screen.getByTitle("Science Assistant")).toHaveAttribute("src", "http://localhost:8123");
    expect(screen.getByRole("link", { name: /open separately/i })).toHaveAttribute("href", "http://localhost:8123");
  });
});
