import MemoView from "@/components/MemoView";
import PagedMemoList, { getMemoKey } from "@/components/PagedMemoList";
import { useMemoFilters, useMemoSorting } from "@/hooks";
import useCurrentUser from "@/hooks/useCurrentUser";
import { DIGEST_LOCAL_MODE } from "@/lib/digest-local-mode";
import { State } from "@/types/proto/api/v1/common_pb";
import { Memo } from "@/types/proto/api/v1/memo_service_pb";

const Archived = () => {
  const user = useCurrentUser();

  const memoFilter = useMemoFilters({
    creatorName: user?.name,
    includeMemoViews: true,
    includePinned: false,
  });

  const { listSort, orderBy } = useMemoSorting({
    pinnedFirst: !DIGEST_LOCAL_MODE,
    state: State.ARCHIVED,
    forceDescending: DIGEST_LOCAL_MODE,
  });

  return (
    <PagedMemoList
      renderer={(memo: Memo, { compact }) => (
        <MemoView
          key={getMemoKey(memo)}
          memo={memo}
          showVisibility={!DIGEST_LOCAL_MODE}
          showPinned={!DIGEST_LOCAL_MODE}
          compact={compact}
        />
      )}
      listSort={listSort}
      state={State.ARCHIVED}
      orderBy={orderBy}
      filter={memoFilter}
    />
  );
};

export default Archived;
