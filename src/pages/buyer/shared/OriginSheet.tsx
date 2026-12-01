import { useEffect, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { SkeletonText } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { useFormat, useT } from "@/i18n";
import { getBatchOrigin, type BatchOrigin } from "@/services/buyerService";
import { Fact, useBuyerLabels } from "./ui";
import "@/i18n/ns/buyer";

/**
 * "Where it came from": the farmer, farm area, centre and the date the batch
 * reached the centre, prefilled from the listing's batch. Missing facts are
 * left out (never "N/A" or "Unknown").
 */
export function OriginSheet({ batchId, onClose }: { batchId: string | null; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet open={!!batchId} onOpenChange={(open) => !open && onClose()} title={t("buyer.origin.title")} className="md:mx-auto md:max-w-lg md:rounded-xl md:bottom-4">
      {batchId && <OriginBody key={batchId} batchId={batchId} />}
    </Sheet>
  );
}

function OriginBody({ batchId }: { batchId: string }) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const [state, setState] = useState<{ loading: boolean; data: BatchOrigin | null; error: unknown }>({ loading: true, data: null, error: undefined });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    getBatchOrigin(batchId).then(
      (data) => alive && setState({ loading: false, data, error: undefined }),
      (error) => alive && setState({ loading: false, data: null, error }),
    );
    return () => {
      alive = false;
    };
  }, [batchId, attempt]);

  if (state.loading) return <SkeletonText lines={4} className="p-4" />;
  if (state.error !== undefined)
    return (
      <div className="p-4">
        <ErrorState
          error={state.error}
          onRetry={() => {
            setState({ loading: true, data: null, error: undefined });
            setAttempt((a) => a + 1);
          }}
        />
      </div>
    );
  const d = state.data;
  if (!d) return <p className="p-4 text-base text-muted-foreground">{t("buyer.origin.notFound")}</p>;

  const received = d.steps?.find((s) => s.timestamp)?.timestamp;
  const farmerName = d.farmerName && !/^unknown/i.test(d.farmerName) ? d.farmerName : "";
  return (
    <dl className="grid gap-4 p-4 sm:grid-cols-2">
      {farmerName && <Fact label={t("buyer.origin.farmer")}>{farmerName}</Fact>}
      {d.farmerLocation && <Fact label={t("buyer.origin.farm")}>{d.farmerLocation}</Fact>}
      {d.aggregationCenter && <Fact label={t("buyer.origin.centre")}>{d.aggregationCenter}</Fact>}
      {received && <Fact label={t("buyer.origin.receivedAt")}>{f.date(received)}</Fact>}
      {labels.grade(d.qualityGrade) && <Fact label={t("buyer.origin.grade")}>{labels.grade(d.qualityGrade)}</Fact>}
    </dl>
  );
}
