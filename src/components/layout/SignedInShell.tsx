/**
 * Everything only a signed-in person needs: the per-user data providers, the
 * app shell (Layout) and the push prompt. Loaded lazily (src/components/layout/
 * lazy-shell.ts) so the public pages — login, register, verify — download a
 * small bundle; main.tsx starts this download early when someone is signed in.
 */
import type { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProfileProvider } from "@/contexts/ProfileContext";
import { InputProvider } from "@/contexts/InputContext";
import { MarketplaceProvider } from "@/contexts/MarketplaceContext";
import { TransportProvider } from "@/contexts/TransportContext";
import { AggregationProvider } from "@/contexts/AggregationContext";
import { PaymentProvider } from "@/contexts/PaymentContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { AnalyticsProvider } from "@/contexts/AnalyticsContext";
import { CatalogProvider } from "@/contexts/CatalogContext";
import { PushNotificationPrompt } from "@/components/notifications/PushNotificationPrompt";
import { Layout } from "./Layout";

/**
 * Per-user data providers. Keyed on the user id so that logging out / in as a
 * different user remounts them with empty state: the next user on a shared
 * device never sees the previous user's data.
 */
function UserScopedProviders({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  return (
    <CatalogProvider key={userId ?? "anonymous"}>
      <ProfileProvider>
        <InputProvider>
          <MarketplaceProvider>
            <TransportProvider>
              <AggregationProvider>
                <PaymentProvider>
                  <NotificationProvider>
                    <AnalyticsProvider>{children}</AnalyticsProvider>
                  </NotificationProvider>
                </PaymentProvider>
              </AggregationProvider>
            </TransportProvider>
          </MarketplaceProvider>
        </InputProvider>
      </ProfileProvider>
    </CatalogProvider>
  );
}

export default function SignedInShell({ children }: { children?: ReactNode }) {
  return (
    <UserScopedProviders>
      <Layout>{children}</Layout>
      <PushNotificationPrompt />
    </UserScopedProviders>
  );
}
