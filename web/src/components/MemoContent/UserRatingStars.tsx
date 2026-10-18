import { StarIcon } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

interface UserRatingStarsProps {
  pmid: string;
  digestDate?: string;
}

interface SavedRating {
  rating: number;
  profile_update?: {
    status: "updated" | "failed" | "not_due" | "skipped";
    message: string;
    version?: number;
  } | null;
}

const SCIENCE_API = "http://127.0.0.1:8001/api";

export const UserRatingStars = ({ pmid, digestDate = "" }: UserRatingStarsProps) => {
  const [rating, setRating] = useState(0);
  const [previewRating, setPreviewRating] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const displayedRating = previewRating ?? rating;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (digestDate) params.set("digest_date", digestDate);
    const suffix = params.size > 0 ? `?${params.toString()}` : "";
    fetch(`${SCIENCE_API}/ratings/${encodeURIComponent(pmid)}${suffix}`, {
      signal: controller.signal,
      credentials: "omit",
    })
      .then(async (response) => {
        if (response.status === 404) return undefined;
        if (!response.ok) throw new Error("Rating could not be loaded");
        return (await response.json()) as SavedRating;
      })
      .then((saved) => {
        if (saved) setRating(saved.rating);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSaveState("error");
      });
    return () => controller.abort();
  }, [digestDate, pmid]);

  const saveRating = async (nextRating: number) => {
    const previousRating = rating;
    setRating(nextRating);
    setSaveState("saving");
    try {
      const response = await fetch(`${SCIENCE_API}/ratings`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pmid, digest_date: digestDate, rating: nextRating }),
      });
      if (!response.ok) throw new Error("Rating could not be saved");
      const saved = (await response.json()) as SavedRating;
      setRating(saved.rating);
      setSaveState("saved");
      if (saved.profile_update?.status === "updated") {
        toast.success(saved.profile_update.message || "Your research profile was updated.", { duration: 6000 });
      } else if (saved.profile_update?.status === "failed") {
        toast.error(saved.profile_update.message || "The rating was saved, but the research profile could not be updated.", {
          duration: 7000,
        });
      }
    } catch {
      setRating(previousRating);
      setSaveState("error");
    }
  };

  return (
    <div
      className="min-w-[9.5rem] rounded-xl border border-border bg-muted/25 px-3 py-2 text-center"
      data-user-relevance-rating
      onClick={(event) => event.stopPropagation()}
    >
      <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-muted-foreground">Your rating</div>
      <div className="mt-0.5 text-sm font-bold text-foreground" aria-live="polite">
        {previewRating !== null ? `Preview: ${previewRating.toFixed(1)} / 5` : rating > 0 ? `${rating.toFixed(1)} / 5` : "Not rated"}
      </div>
      <div
        className="mt-1 inline-flex items-center"
        role="radiogroup"
        aria-label="Your article relevance rating"
        onMouseLeave={() => setPreviewRating(null)}
      >
        {Array.from({ length: 5 }, (_, index) => {
          const starNumber = index + 1;
          const fill = Math.max(0, Math.min(1, displayedRating - index));
          return (
            <span className="relative inline-block h-6 w-6" key={starNumber}>
              <StarIcon className="absolute inset-0 h-6 w-6 stroke-[1.7] text-amber-500" aria-hidden="true" />
              {fill > 0 && (
                <span className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                  <StarIcon className="h-6 w-6 fill-amber-500 stroke-[1.7] text-amber-500" aria-hidden="true" />
                </span>
              )}
              <span className="absolute inset-0 grid grid-cols-2">
                {[starNumber - 0.5, starNumber].map((value) => (
                  <button
                    type="button"
                    key={value}
                    className="h-6 min-w-0 cursor-pointer bg-transparent p-0 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`Rate ${value} out of 5`}
                    title={`${value} out of 5`}
                    disabled={saveState === "saving"}
                    onFocus={() => setPreviewRating(value)}
                    onBlur={() => setPreviewRating(null)}
                    onMouseEnter={() => setPreviewRating(value)}
                    onClick={() => void saveRating(value)}
                  />
                ))}
              </span>
            </span>
          );
        })}
      </div>
      <div className={`min-h-4 text-[11px] ${saveState === "error" ? "text-destructive" : "text-muted-foreground"}`}>
        {previewRating !== null && saveState !== "saving" && `Click to rate ${previewRating.toFixed(1)}`}
        {previewRating === null && saveState === "saving" && "Saving…"}
        {previewRating === null && saveState === "saved" && "Saved"}
        {previewRating === null && saveState === "error" && "Could not save"}
      </div>
    </div>
  );
};
