import dayjs from "dayjs";
import { ArchiveIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { calculateMaxCount, MonthCalendar } from "@/components/ActivityCalendar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMemoFilterContext } from "@/contexts/MemoFilterContext";
import { useDateFilterNavigation } from "@/hooks";
import { DIGEST_LOCAL_MODE } from "@/lib/digest-local-mode";
import { ROUTES } from "@/router/routes";
import type { StatisticsData } from "@/types/statistics";
import { MonthNavigator } from "./MonthNavigator";

interface Props {
  statisticsData: StatisticsData;
  onDateSelect?: () => void;
  /** When set, day clicks land on this route with the date filter instead of filtering the current one. */
  navigationTarget?: string;
}

const StatisticsView = (props: Props) => {
  const { statisticsData } = props;
  const { activityStats, timeBasis } = statisticsData;
  const { filters, clearAllFilters } = useMemoFilterContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const navigateToDateFilter = useDateFilterNavigation(props.navigationTarget);
  const [visibleMonthString, setVisibleMonthString] = useState(dayjs().format("YYYY-MM"));
  const selectedDate = filters.find((filter) => filter.factor === "displayTime")?.value;
  const viewingArchivedDigests = location.pathname === ROUTES.ARCHIVED;
  const viewingAllDigests = !viewingArchivedDigests && searchParams.get("view") === "all" && !selectedDate;

  const handleViewAllDigests = () => {
    clearAllFilters();
    if (viewingArchivedDigests) {
      navigate(`${ROUTES.HOME}?view=all`, { replace: true });
    } else {
      setSearchParams({ view: "all" }, { replace: true });
    }
    props.onDateSelect?.();
  };

  const handleViewArchivedDigests = () => {
    clearAllFilters();
    navigate(`${ROUTES.ARCHIVED}?view=archived`);
    props.onDateSelect?.();
  };

  return (
    <div className="group flex w-full flex-col text-muted-foreground animate-fade-in">
      {DIGEST_LOCAL_MODE && (
        <div className="mb-2 flex w-full">
          <Button
            type="button"
            variant={viewingAllDigests ? "secondary" : "outline"}
            size="sm"
            className="min-w-0 flex-1 justify-center rounded-r-none"
            aria-pressed={viewingAllDigests}
            onClick={handleViewAllDigests}
          >
            {viewingArchivedDigests ? "Return to all digests" : "View all digests"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant={viewingArchivedDigests ? "secondary" : "outline"}
                  size="icon"
                  className="rounded-l-none border-l-0"
                  aria-label="Digest list options"
                />
              }
            >
              <ChevronDownIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={4}>
              <DropdownMenuItem onClick={handleViewArchivedDigests}>
                <ArchiveIcon className="size-4" />
                Archived digests
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
      <MonthNavigator visibleMonth={visibleMonthString} onMonthChange={setVisibleMonthString} />

      <div className="w-full animate-scale-in">
        <MonthCalendar
          month={visibleMonthString}
          data={activityStats}
          maxCount={calculateMaxCount(activityStats)}
          selectedDate={selectedDate}
          onClick={(date) => {
            navigateToDateFilter(date);
            props.onDateSelect?.();
          }}
          timeBasis={timeBasis}
        />
      </div>
    </div>
  );
};

export default StatisticsView;
