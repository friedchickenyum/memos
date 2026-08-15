import { ExternalLinkIcon } from "lucide-react";

const DEFAULT_SCIENCE_ASSISTANT_URL = "http://localhost:8000";

const ScienceAssistant = () => {
  const configuredUrl = import.meta.env.VITE_SCIENCE_ASSISTANT_URL?.trim();
  const scienceAssistantUrl = configuredUrl || DEFAULT_SCIENCE_ASSISTANT_URL;

  return (
    <div className="flex min-h-[calc(100vh-4.5rem)] w-full flex-col overflow-hidden rounded-xl border border-[#b8c7d1] bg-[#f4f7f9] shadow-sm">
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-[#c9d5dd] bg-[#e8eff4] px-4 py-2 text-[#243541]">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">Science Assistant</h1>
          <p className="truncate text-xs text-[#516571]">Research profile, PubMed pipeline, AI settings, and today&apos;s digest</p>
        </div>
        <a
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#aebdc7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#384959] transition-colors hover:bg-[#f7f9fa]"
          href={scienceAssistantUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open separately
          <ExternalLinkIcon className="size-3.5" strokeWidth={1.8} />
        </a>
      </header>
      <iframe
        className="min-h-0 w-full flex-1 bg-white"
        src={scienceAssistantUrl}
        title="Science Assistant"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};

export default ScienceAssistant;
