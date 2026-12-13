export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const REPO = "https://github.com/Avantiikaa16/fineprint";
export const SPEEDRUN = "https://speedrun-talent-network.com";
const API = `${SPEEDRUN}/api/v1`;

/** The board resolves any slug ending in the first 8 characters of a role's id. */
export const roleUrl = (id: string, title: string) =>
  `${SPEEDRUN}/jobs/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "role"}-${id}?utm_source=fineprint&utm_medium=referral`;

export interface LivePost {
  status: "open" | "closed";
  title: string;
  company: string;
  url: string;
  description_text: string | null;
  comp_summary: string | null;
}

/** Read a post straight from Speedrun's public API, in the visitor's browser. */
export async function fetchPost(id: string, signal?: AbortSignal): Promise<LivePost> {
  const res = await fetch(`${API}/jobs/${id}?source=fineprint`, { signal });
  if (res.status === 404) return { status: "closed", title: "", company: "", url: "", description_text: null, comp_summary: null };
  if (!res.ok) throw new Error(`Speedrun API answered ${res.status}`);
  return (await res.json()).job;
}
