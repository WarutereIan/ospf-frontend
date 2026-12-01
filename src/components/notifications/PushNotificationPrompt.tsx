/**
 * Push Notification Prompt Component
 * 
 * Subtle prompt to enable push notifications (shown once)
 * Can be dismissed and won't show again
 */

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { IconBell, IconX } from '@tabler/icons-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

const PROMPT_DISMISSED_KEY = 'push_notification_prompt_dismissed';

export function PushNotificationPrompt() {
  const { user } = useAuth();
  // Farmers get a small card on Home after their first action instead
  // (src/components/farmer/FarmerPushCard.tsx), never an overlay — and no
  // push-subscription requests on every page.
  if (!user || user.role === 'farmer' || user.role === 'lead_farmer') return null;
  return <PushNotificationPromptCard />;
}

function PushNotificationPromptCard() {
  const { user } = useAuth();
  const {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    requestPermission,
    subscribe,
  } = usePushNotifications();
  const { toast } = useToast();
  const [isDismissed, setIsDismissed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    // Check if prompt was previously dismissed
    const dismissed = localStorage.getItem(PROMPT_DISMISSED_KEY) === 'true';
    setIsDismissed(dismissed);
  }, []);

  const handleEnable = async () => {
    setIsProcessing(true);
    try {
      const newPermission = await requestPermission();
      
      if (newPermission !== 'granted') {
        toast({
          title: 'Permission Denied',
          description: 'Please allow notifications in your browser settings.',
          variant: 'destructive',
        });
        return;
      }

      await subscribe();
      handleDismiss(); // Auto-dismiss after successful subscription
      
      toast({
        title: 'Push Notifications Enabled',
        description: 'You will now receive real-time notifications.',
      });
    } catch (err) {
      toast({
        title: 'Failed to Enable',
        description: err instanceof Error ? err.message : 'An error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    localStorage.setItem(PROMPT_DISMISSED_KEY, 'true');
  };

  // Don't show if:
  // - User not authenticated (subscription requires user association)
  // - Not supported
  // - Already dismissed
  // - Already subscribed
  // - Permission denied
  if (
    !user ||
    !isSupported ||
    isDismissed ||
    isSubscribed ||
    permission === 'denied' ||
    permission === 'granted'
  ) {
    return null;
  }

  return (
    <Card className="fixed inset-x-4 bottom-[calc(var(--shell-bottom-offset,0px)+1rem)] z-50 shadow-lg sm:left-auto sm:w-80">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-1">
            <IconBell className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-stone-900 mb-1">
              Enable Push Notifications
            </h4>
            <p className="text-sm text-stone-600 mb-3">
              Get real-time updates about your orders, deliveries, and important notifications.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleEnable}
                disabled={isLoading || isProcessing}
                className="bg-primary hover:bg-primary-hover text-white text-sm"
              >
                Enable
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="text-sm text-muted-foreground hover:text-stone-700"
              >
                Not Now
              </Button>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleDismiss}
            aria-label="Close"
            className="-mt-2 -mr-2 text-muted-foreground hover:text-foreground"
          >
            <IconX className="h-5 w-5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
