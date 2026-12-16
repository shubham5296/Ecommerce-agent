import type { RunReport, RunsResponse } from "./types";

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed with status ${response.status}.`);
  }
  return (await response.json()) as T;
}

export function getRuns(): Promise<RunsResponse> {
  return getJson<RunsResponse>("/api/runs");
}

export function getRun(runId: string): Promise<RunReport> {
  return getJson<RunReport>(`/api/runs/${encodeURIComponent(runId)}`);
}

export function reportFileUrl(runId: string, fileName: "report.json" | "report.html"): string {
  return `/api/runs/${encodeURIComponent(runId)}/files/${fileName}`;
}

export function screenshotUrl(runId: string, fileName: string): string {
  return `/api/runs/${encodeURIComponent(runId)}/screenshots/${encodeURIComponent(fileName)}`;
}
