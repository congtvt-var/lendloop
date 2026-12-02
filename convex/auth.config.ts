import type { AuthConfig } from "convex/server";

const clerkJwtIssuerDomain = process.env.CLERK_JWT_ISSUER_DOMAIN;
if (!clerkJwtIssuerDomain) {
  throw new Error(
    "Missing required environment variable CLERK_JWT_ISSUER_DOMAIN for Convex Clerk authentication.",
  );
}

const authConfig: AuthConfig = {
  providers: [
    {
      domain: clerkJwtIssuerDomain,
      applicationID: "convex",
    },
  ],
};

export default authConfig;
