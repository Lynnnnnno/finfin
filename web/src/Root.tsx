import { useCallback, useEffect, useState } from "react";
import App from "./App";
import Landing from "./components/Landing";
import { initialView, introSeen, markIntroSeen } from "./lib/intro";

/**
 * The intro is the home page for a first visit; the app lives at #app. Scrolling
 * through the intro ends by zooming into the logo and landing in the app. After
 * that the intro isn't shown again on this device (the finfin logo in the app
 * header replays it at #intro). The app stays mounted behind the intro, so it is
 * visible through the logo's hole, and is only interactive once you're in.
 */
const inApp = () => window.location.hash === "#app";

/** Decided once, before the first render, so a returning visitor never sees the intro flash up. */
function startingView(): "intro" | "app" {
  const { view, redirect } = initialView(window.location.hash, introSeen());
  if (redirect) history.replaceState(null, "", "#app");
  return view;
}

export default function Root() {
  const [view, setView] = useState<"intro" | "app">(startingView);

  useEffect(() => {
    // The browser must not restore a scroll position into the middle of the animation
    // (going Back from the app would otherwise jump straight to the end and re-enter).
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const sync = () => {
      const next = inApp() ? "app" : "intro";
      setView((v) => {
        if (v !== next) window.scrollTo(0, 0);
        return next;
      });
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const enter = useCallback(() => {
    markIntroSeen();
    if (!inApp()) history.pushState(null, "", "#app");
    window.scrollTo(0, 0);
    setView("app");
  }, []);

  const intro = view === "intro";
  return (
    <>
      <div className={intro ? "pointer-events-none fixed inset-0 overflow-hidden" : ""} aria-hidden={intro} inert={intro}>
        <App />
      </div>
      {intro && <Landing onEnter={enter} />}
    </>
  );
}
