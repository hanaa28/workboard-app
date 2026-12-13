import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

/**
 * Least-privilege delegated permissions:
 * - `Files.ReadWrite`: read/create/edit files in the signed-in user's own OneDrive only.
 * - `Files.Read.All`: read-only access to workbooks others shared with the user.
 * The app can never write outside the user's own OneDrive.
 */
export const GRAPH_SCOPES = "openid profile email offline_access User.Read Files.ReadWrite Files.Read.All";

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    /** Access token expiry, seconds since epoch. */
    expiresAt?: number;
    error?: "RefreshTokenError";
  }
}

declare module "next-auth" {
  interface Session {
    error?: "RefreshTokenError";
  }
}

const issuer = process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER;

/** Exchanges the refresh token for a new access token at the tenant's token endpoint. */
async function refreshAccessToken(token: JWT): Promise<JWT> {
  if (!token.refreshToken || !issuer) return { ...token, error: "RefreshTokenError" };
  try {
    const tokenEndpoint = issuer.replace(/\/v2\.0\/?$/, "/oauth2/v2.0/token");
    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.AUTH_MICROSOFT_ENTRA_ID_ID ?? "",
        client_secret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET ?? "",
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
        scope: GRAPH_SCOPES,
      }),
    });
    const refreshed = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!response.ok || !refreshed.access_token) throw new Error("Refresh failed");

    return {
      ...token,
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + (refreshed.expires_in ?? 3600),
      error: undefined,
    };
  } catch (error) {
    console.error("Could not refresh the Microsoft access token", error);
    return { ...token, error: "RefreshTokenError" };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer,
      authorization: { params: { scope: GRAPH_SCOPES } },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        // First sign-in: keep the Graph tokens in the encrypted session cookie (never sent to the browser as JSON).
        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          expiresAt: account.expires_at,
          error: undefined,
        };
      }
      // Refresh one minute before the access token expires.
      if (token.expiresAt && Date.now() < (token.expiresAt - 60) * 1000) return token;
      return refreshAccessToken(token);
    },
    session({ session, token }) {
      // Expose only the error flag; tokens stay server-side.
      session.error = token.error;
      return session;
    },
    authorized({ auth }) {
      return !!auth?.user && !auth.error;
    },
  },
});
