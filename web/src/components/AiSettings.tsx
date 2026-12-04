import { API_URL } from "../lib/aiRecap";
import { db } from "../lib/db";
import type { AiSettings as Ai } from "../lib/settings";
import { Card } from "./ui";

/** AI is opt-in: it sends figures to finfin's server, so it is off until the person turns it on. */
export default function AiSettings({ ai }: { ai: Ai }) {
  const available = !!API_URL;
  return (
    <Card>
      <h2 className="text-base font-semibold">AI summary</h2>
      <label className={`mt-3 flex items-start gap-3 text-sm ${available ? "cursor-pointer" : "opacity-60"}`}>
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-emerald-600"
          checked={ai.enabled && available}
          disabled={!available}
          onChange={(e) => db.settings.put({ key: "ai", value: { enabled: e.target.checked } satisfies Ai })}
        />
        <span>
          <span className="font-medium">Use AI to write my monthly recap</span>
          <span className="block text-xs text-slate-500">
            Off by default. The standard recap always works, with or without AI.
          </span>
        </span>
      </label>
      {!available && <p className="mt-2 text-xs text-slate-500">AI isn't set up in this version of the app.</p>}
      <div className="mt-3 grid gap-3 text-xs text-slate-600 sm:grid-cols-2">
        <div>
          <div className="mb-1 font-semibold text-slate-700">What is sent</div>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Account and goal names</li>
            <li>The amounts shown in that month's recap</li>
            <li>Email addresses, phone numbers, NRIC/FIN and long digit runs in names are removed first</li>
          </ul>
        </div>
        <div>
          <div className="mb-1 font-semibold text-slate-700">What is not sent</div>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Notes you write</li>
            <li>Your full history, or any other month</li>
            <li>Nothing is kept: finfin's server passes the request on and stores and logs nothing</li>
          </ul>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        The AI only rewrites numbers finfin has already calculated. If any figure in its answer doesn't match, or it can't be reached, you get the standard recap instead.
      </p>
    </Card>
  );
}
