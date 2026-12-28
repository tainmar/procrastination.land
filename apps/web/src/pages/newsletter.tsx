import { useMutation } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { FormError } from "@/components/field";
import { Button } from "@/components/ui/button";
import { ApiError, api, send } from "@/lib/api";
import { Message } from "./not-found";

const home = (
  <Button asChild variant="outline" size="lg">
    <Link to="/">Waste time right now</Link>
  </Button>
);

const isUnknown = (error: unknown) => error instanceof ApiError && error.status === 404;

// Both take a click. Mail scanners open every link in an email, and they shouldn't decide for anyone.

export function Confirm() {
  const { token = "" } = useParams();
  const confirm = useMutation({
    mutationFn: () => send(api.POST("/api/newsletter/confirm/{token}", { params: { path: { token } } })),
  });

  if (confirm.isSuccess) {
    return (
      <Message title="You're in">
        <p className="text-xl">
          Two new websites, every Friday just before lunch. Your boss sends their regards.
        </p>
        {home}
      </Message>
    );
  }
  if (isUnknown(confirm.error)) {
    return (
      <Message title="Too late">
        <p className="text-xl">
          You put off confirming for so long that we forgot you. Respect. Sign up again on the home page.
        </p>
        {home}
      </Message>
    );
  }
  return (
    <Message title="Last chance to be productive">
      <p className="text-xl">Confirm, and every Friday brings two new ways not to be.</p>
      <FormError error={confirm.error} />
      <Button variant="outline" size="lg" disabled={confirm.isPending} onClick={() => confirm.mutate()}>
        Yes, waste my time
      </Button>
    </Message>
  );
}

export function Unsubscribe() {
  const { token = "" } = useParams();
  const unsubscribe = useMutation({
    mutationFn: () => send(api.POST("/api/newsletter/unsubscribe/{token}", { params: { path: { token } } })),
  });

  if (unsubscribe.isSuccess || isUnknown(unsubscribe.error)) {
    return (
      <Message title="No more procrastination for you">
        <p className="text-xl">You're off the list. Go and do that thing you've been avoiding.</p>
        {home}
      </Message>
    );
  }
  return (
    <Message title="Leaving us for work?">
      <p className="text-xl">One click and the emails stop.</p>
      <FormError error={unsubscribe.error} />
      <Button
        variant="outline"
        size="lg"
        disabled={unsubscribe.isPending}
        onClick={() => unsubscribe.mutate()}
      >
        Unsubscribe
      </Button>
    </Message>
  );
}
