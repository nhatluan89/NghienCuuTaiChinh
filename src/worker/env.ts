export type SecretKey =
  | "ADMIN_PASSCODE"
  | "GEMINI_API_KEY"
  | "TAVILY_API_KEY"
  | "TURNSTILE_SECRET_KEY";

export function getRuntimeSecret(env: Env, key: SecretKey): string | undefined {
  const val = Reflect.get(env, key);
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : undefined;
}
