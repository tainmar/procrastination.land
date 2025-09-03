import { useState, useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import HomePage from "@/pages/home-page";
import AdminPage from "@/pages/admin-page";
import NewsletterSuccess from "@/pages/newsletter-success";
import LandingPage from "./pages/landing-page";
import { useAuth } from "@/hooks/useAuth";
import { EntranceModal } from "@/components/entrance-modal";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={LandingPage} />
      ) : (
        <>
          <Route path="/" component={HomePage} />
          <Route path="/admin" component={AdminPage} />
        </>
      )}
      <Route path="/newsletter-success" component={NewsletterSuccess} />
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
    </QueryClientProvider>
  );
}

export default App;
