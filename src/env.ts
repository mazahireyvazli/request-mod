import { defineEnvVars } from "@sveltejs/kit/env";

// Inlined at build time. Optional, so the app can report missing configuration instead of failing to build.
const publicVariable = {
  public: true,
  static: true,
  schema: (value: string | undefined) => value ?? "",
} as const;

export const variables = defineEnvVars({
  PUBLIC_FIREBASE_API_KEY: publicVariable,
  PUBLIC_FIREBASE_APP_ID: publicVariable,
  PUBLIC_FIREBASE_AUTH_DOMAIN: publicVariable,
  PUBLIC_FIREBASE_MESSAGING_SENDER_ID: publicVariable,
  PUBLIC_FIREBASE_PROJECT_ID: publicVariable,
  PUBLIC_FIREBASE_STORAGE_BUCKET: publicVariable,
  PUBLIC_GOOGLE_OAUTH_WEB_CLIENT_ID: publicVariable,
});
