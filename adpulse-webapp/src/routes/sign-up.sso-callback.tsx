import { createFileRoute } from "@tanstack/react-router";
import { AuthenticateWithRedirectCallback } from "@clerk/tanstack-react-start";

/**
 * Handles the OAuth SSO callback for the sign-up flow.
 * Clerk redirects here after Google / social provider authentication
 * when the user initiated the flow from the /sign-up page.
 *
 * Route: /sign-up/sso-callback
 */
export const Route = createFileRoute("/sign-up/sso-callback")({
  component: () => (
    <div className="flex min-h-screen items-center justify-center">
      <AuthenticateWithRedirectCallback
        afterSignUpUrl="/dashboard"
        afterSignInUrl="/dashboard"
      />
    </div>
  ),
});
