import { useEffect, useState } from "react";
import { AI_TIMEOUT_MS, API_URL, buildAiRequest, fetchAiRecap, type AiText } from "./aiRecap";
import type { Recap } from "./recap";

export type AiStatus = "off" | "loading" | "ready" | "failed";

// Kept in memory only (never saved), so reopening a recap doesn't call the AI again this session.
const cache = new Map<string, AiText>();

/** Starts with the template recap on screen; the AI version replaces it only if it arrives and passes every check. */
export function useAiRecap(recap: Recap | null, enabled: boolean): { status: AiStatus; ai: AiText | null } {
  const key = recap ? JSON.stringify(buildAiRequest(recap)) : "";
  const cached = key ? cache.get(key) : undefined;
  const [state, setState] = useState<{ key: string; status: AiStatus; ai: AiText | null }>({ key: "", status: "off", ai: null });

  useEffect(() => {
    if (!recap || !enabled || !API_URL || cache.has(key)) return;
    const ctl = new AbortController();
    let timedOut = false;
    let cancelled = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctl.abort();
    }, AI_TIMEOUT_MS);
    setState({ key, status: "loading", ai: null });
    fetchAiRecap(recap, ctl.signal)
      .then((ai) => {
        if (cancelled) return;
        cache.set(key, ai);
        setState({ key, status: "ready", ai });
      })
      .catch(() => {
        // A request cancelled because the recap changed is not a failure; a timeout is.
        if (cancelled && !timedOut) return;
        setState({ key, status: "failed", ai: null });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      clearTimeout(timer);
      ctl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  if (!recap || !enabled || !API_URL) return { status: "off", ai: null };
  if (cached) return { status: "ready", ai: cached };
  if (state.key !== key) return { status: "loading", ai: null };
  return { status: state.status, ai: state.ai };
}
