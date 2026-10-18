import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import About from "@/pages/About";

const mockInstance = {
  profile: {
    version: "0.25.0",
    commit: "0123456789abcdef0123456789abcdef01234567",
    instanceUrl: "",
    demo: false,
    admin: undefined as { username: string; displayName: string } | undefined,
  },
  generalSetting: {} as { customProfile?: { title: string; description: string; logoUrl: string } },
};

vi.mock("@/contexts/InstanceContext", () => ({
  useInstance: () => mockInstance,
}));

vi.mock("@/utils/i18n", () => ({
  useTranslate: () => (key: string) =>
    (
      ({
        "common.version": "Version",
        "about.powered-by": "Powered by Memos",
      }) as Record<string, string>
    )[key] ?? key,
}));

const renderAbout = () => render(<About />);

describe("<About>", () => {
  beforeEach(() => {
    mockInstance.profile = {
      version: "0.25.0",
      commit: "0123456789abcdef0123456789abcdef01234567",
      instanceUrl: "https://notes.example.com",
      demo: false,
      admin: { username: "steven", displayName: "Steven" },
    };
    mockInstance.generalSetting = {};
  });

  afterEach(() => {
    document.documentElement.removeAttribute("data-theme");
  });

  it("renders the Ternwise identity with its beta version and license", () => {
    renderAbout();

    expect(screen.getByRole("heading", { name: "Ternwise" })).toBeInTheDocument();
    expect(screen.getByText(/Research discovery, distilled/i)).toBeInTheDocument();
    expect(screen.getByText("2.0.0-beta.1")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "2.0.0-beta.1" })).not.toBeInTheDocument();
    expect(screen.queryByText("0123456")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "MIT" })).toHaveAttribute("href", "https://github.com/usememos/memos/blob/main/LICENSE");
  });

  it("does not expose upstream project links in local Ternwise mode", () => {
    renderAbout();

    expect(screen.queryByRole("link", { name: /about\.official-website/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /about\.documents/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /about\.api-docs/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /about\.web-clipper/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /about\.github-repository/ })).not.toBeInTheDocument();
  });

  it("does not surface the instance URL, administrator, or birds", () => {
    renderAbout();

    expect(screen.queryByText("https://notes.example.com")).not.toBeInTheDocument();
    expect(screen.queryByText("Administrator")).not.toBeInTheDocument();
    expect(screen.queryByText("Steven")).not.toBeInTheDocument();
    expect(screen.queryByText("Birds")).not.toBeInTheDocument();
    expect(screen.queryByTestId("about-bird-sprite")).not.toBeInTheDocument();
  });

  it("keeps the Ternwise beta version when the upstream build is dev", () => {
    mockInstance.profile.version = "dev";
    mockInstance.profile.commit = "unknown";

    renderAbout();

    expect(screen.getByText("2.0.0-beta.1")).toBeInTheDocument();
    expect(screen.queryByText("dev")).not.toBeInTheDocument();
    expect(screen.queryByText(/unknown/)).not.toBeInTheDocument();
  });

  it("shows the demo badge on demo instances", () => {
    mockInstance.profile.demo = true;

    renderAbout();

    expect(screen.getByText("about.demo")).toBeInTheDocument();
  });

  it("keeps Ternwise branding when an old custom profile is present", () => {
    mockInstance.generalSetting = {
      customProfile: { title: "Team Notes", description: "Our shared scratchpad.", logoUrl: "/custom-logo.png" },
    };

    renderAbout();

    expect(screen.getByRole("heading", { name: "Ternwise" })).toBeInTheDocument();
    expect(screen.getByText("Research discovery, distilled.")).toBeInTheDocument();
    expect(screen.queryByText("Team Notes")).not.toBeInTheDocument();
    expect(screen.queryByText("Powered by Memos")).not.toBeInTheDocument();
  });

  it("renders as a page without nested mobile padding", () => {
    const { container } = renderAbout();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const contentWrapper = container.querySelector("section > div");
    expect(contentWrapper).toHaveClass("w-full");
    expect(contentWrapper).not.toHaveClass("px-4");
  });
});
