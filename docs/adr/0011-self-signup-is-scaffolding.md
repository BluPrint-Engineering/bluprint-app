# Self-signup was scaffolding, and the sign-up route is closed

In the finished product nobody signs up alone: the platform admin creates the organization by hand after payment, and accounts are born from invitations. Self-signup existed as deliberate scaffolding to unblock epic #1, behind `ALLOW_SELF_SIGNUP` on the API and `VITE_ALLOW_SELF_SIGNUP` on the web app. It is closed now. Better Auth's `disabledPaths` holds `/sign-up/email`, so `POST /api/auth/sign-up/email` answers **404** as problem details, like a route that does not exist. The `/signup` screen and both variables are gone. `auth.api.signUpEmail`, called on the server, still creates an account: the seed uses it today, and the invitation that creates an account (#520) will.

## Consequences

- Until the invitation ships, a new account is born only from the seed.
- `disabledPaths` is checked by Better Auth's HTTP router, before its rate limiter. A server call never passes through the router, so it is not refused, and the password policy ([0052](0052-password-policy.md)) and the breach check still run on it.
- `/signup` falls on the signed-in layout's catch-all route: signed out it leads to the login, signed in it shows the page for an unknown address.
- The route leaves the OpenAPI document; sign-in and session stay.

## Considered Options

- `emailAndPassword.disableSignUp`: answers 400, and it also refuses the server call that the seed and the invitation need.
- Keep the flag off in production: leaves a route, a screen and two variables that must move together, for a door nobody may open.
