import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import StatisticsView from "@/components/StatisticsView";

const clearAllFilters = vi.fn();

vi.mock("@/components/ActivityCalendar", () => ({
  calculateMaxCount: () => 1,
  MonthCalendar: () => <div>Calendar</div>,
}));

vi.mock("@/components/StatisticsView/MonthNavigator", () => ({
  MonthNavigator: () => <div>Month navigator</div>,
}));

vi.mock("@/contexts/MemoFilterContext", () => ({
  useMemoFilterContext: () => ({ filters: [], clearAllFilters }),
}));

vi.mock("@/hooks", () => ({
  useDateFilterNavigation: () => vi.fn(),
}));

const Location = () => {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const statisticsData = { activityStats: {}, timeBasis: "create_time" as const };

describe("Digest list options", () => {
  it("opens archived digests from the view-all split button", async () => {
    render(
      <MemoryRouter initialEntries={["/?view=all"]}>
        <StatisticsView statisticsData={statisticsData} />
        <Location />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Digest list options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archived digests" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/archived?view=archived"));
    expect(clearAllFilters).toHaveBeenCalled();
  });

  it("returns from archived digests to the newest-first all-digests view", async () => {
    render(
      <MemoryRouter initialEntries={["/archived?view=archived"]}>
        <StatisticsView statisticsData={statisticsData} />
        <Location />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Return to all digests" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/?view=all"));
  });
});
