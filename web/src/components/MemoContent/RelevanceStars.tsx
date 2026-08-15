import { StarIcon } from "lucide-react";

interface RelevanceStarsProps {
  score: number;
}

export const RelevanceStars = ({ score }: RelevanceStarsProps) => {
  const boundedScore = Math.max(0, Math.min(10, score));
  const rating = boundedScore / 2;

  return (
    <span
      className="mr-1 inline-flex translate-y-0.5 items-center gap-0.5 align-baseline text-amber-500"
      aria-label={`${rating} out of 5 stars`}
      data-relevance-stars
    >
      {Array.from({ length: 5 }, (_, index) => {
        const fill = Math.max(0, Math.min(1, rating - index));
        return (
          <span className="relative inline-block h-4 w-4" key={index} aria-hidden="true">
            <StarIcon className="absolute inset-0 h-4 w-4 stroke-[1.8] text-amber-500" />
            {fill > 0 && (
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <StarIcon className="h-4 w-4 fill-amber-500 stroke-[1.8] text-amber-500" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
};
