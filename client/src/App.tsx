import { useState, useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import HomePage from "@/pages/home-page";
import AuthPage from "@/pages/auth-page";
import AdminPage from "@/pages/admin-page";
import NewsletterSuccess from "@/pages/newsletter-success";
import UnsubscribePage from "@/pages/unsubscribe-page";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "./lib/protected-route";
import { EntranceModal } from "@/components/entrance-modal";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/newsletter-success" component={NewsletterSuccess} />
      <Route path="/unsubscribe/:token" component={UnsubscribePage} />
      <ProtectedRoute path="/admin/:tab?/:page?" component={AdminPage} />
      <ProtectedRoute path="/admin" component={AdminPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [showContent, setShowContent] = useState(false);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  
  // Check if user has already answered the modal question
  useEffect(() => {
    const hasAnswered = localStorage.getItem("procrastination_entrance_answered");
    if (hasAnswered === "true") {
      setShowContent(true);
    }
    setInitialLoadComplete(true);
  }, []);
  
  // Function to handle when user proceeds past the entrance modal
  const handleProceed = () => {
    localStorage.setItem("procrastination_entrance_answered", "true");
    setShowContent(true);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {initialLoadComplete && (
          <>
            {showContent ? (
              <Router />
            ) : (
              <EntranceModal onProceed={handleProceed} />
            )}
          </>
        )}
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
