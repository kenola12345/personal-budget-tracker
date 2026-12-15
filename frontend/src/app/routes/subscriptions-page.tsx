import { SubscriptionsView } from "@/features/subscriptions/components/subscriptions-view";

export function SubscriptionsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Subscriptions</h2>
      <SubscriptionsView />
    </div>
  );
}
