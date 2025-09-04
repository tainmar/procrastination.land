import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle, XCircle, Mail, Coffee } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function UnsubscribePage() {
  const { token } = useParams();
  const { toast } = useToast();
  const [isUnsubscribed, setIsUnsubscribed] = useState<boolean | null>(null);

  const { data: contactData, isLoading, error } = useQuery({
    queryKey: ["/api/unsubscribe", token],
    queryFn: async () => {
      const response = await fetch(`/api/unsubscribe/${token}`);
      if (!response.ok) {
        throw new Error("Invalid unsubscribe link");
      }
      return response.json();
    },
    enabled: !!token,
  });

  useEffect(() => {
    if (contactData) {
      setIsUnsubscribed(!contactData.isSubscribed);
    }
  }, [contactData]);

  const unsubscribeMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/unsubscribe/${token}`);
    },
    onSuccess: () => {
      setIsUnsubscribed(true);
      toast({
        title: "✅ Unsubscribed!",
        description: "You've been removed from our mailing list.",
      });
    },
    onError: () => {
      toast({
        title: "Oops!",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resubscribeMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/resubscribe/${token}`);
    },
    onSuccess: () => {
      setIsUnsubscribed(false);
      toast({
        title: "🎉 Welcome back!",
        description: "You're back on our procrastination updates!",
      });
    },
    onError: () => {
      toast({
        title: "Oops!",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-100 to-pink-100 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center justify-center space-x-2">
              <Coffee className="h-6 w-6 animate-spin" />
              <span>Loading your subscription status...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !contactData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-100 to-pink-100 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <CardTitle>Oops! Link Not Found</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-gray-600">
              This unsubscribe link is invalid or has expired. 
            </p>
            <p className="text-sm text-gray-500">
              If you're still receiving emails, please contact us directly.
            </p>
            <Button onClick={() => window.location.href = "/"} variant="outline">
              Back to ProcrastiNation
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-100 to-pink-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {isUnsubscribed ? (
              <CheckCircle className="h-16 w-16 text-green-500" />
            ) : (
              <Mail className="h-16 w-16 text-blue-500" />
            )}
          </div>
          <CardTitle className="text-2xl">
            {isUnsubscribed ? "You're Unsubscribed" : "Manage Your Subscription"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-6">
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600 mb-2">Email:</p>
            <p className="font-medium">{contactData.email}</p>
          </div>

          {isUnsubscribed ? (
            <div className="space-y-4">
              <p className="text-gray-600">
                You've been removed from our procrastination updates. We'll miss sharing 
                time-wasting treasures with you! 😢
              </p>
              <p className="text-sm text-gray-500">
                Changed your mind? You can always come back to the dark side...
              </p>
              <Button
                onClick={() => resubscribeMutation.mutate()}
                disabled={resubscribeMutation.isPending}
                className="w-full"
              >
                {resubscribeMutation.isPending ? (
                  <>
                    <Coffee className="mr-2 h-4 w-4 animate-spin" />
                    Re-subscribing...
                  </>
                ) : (
                  "🎯 Re-subscribe to Procrastination Updates"
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-gray-600">
                You're currently subscribed to our procrastination updates. 
                We send you the finest time-wasting websites! ⏰
              </p>
              <p className="text-sm text-gray-500">
                Not in the mood for productive procrastination? No worries!
              </p>
              <Button
                onClick={() => unsubscribeMutation.mutate()}
                disabled={unsubscribeMutation.isPending}
                variant="outline"
                className="w-full"
              >
                {unsubscribeMutation.isPending ? (
                  <>
                    <Coffee className="mr-2 h-4 w-4 animate-spin" />
                    Unsubscribing...
                  </>
                ) : (
                  "📧 Unsubscribe"
                )}
              </Button>
            </div>
          )}

          <div className="pt-4 border-t">
            <Button
              onClick={() => window.location.href = "/"}
              variant="ghost"
              className="w-full"
            >
              ← Back to ProcrastiNation
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}