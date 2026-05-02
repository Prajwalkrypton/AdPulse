import { createFileRoute } from "@tanstack/react-router";
import { SignIn } from "@clerk/tanstack-react-start";

export const Route = createFileRoute("/sign-in/sso-callback")({
  component: () => (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn
        path="/sign-in"
        routing="path"
        afterSignInUrl="/dashboard"
        fallbackRedirectUrl="/dashboard"
      />
    </div>
  ),
});
