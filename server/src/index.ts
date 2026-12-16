import express, { type NextFunction, type Request, type Response } from "express";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

type JsonRecord = Record<string, unknown>;

const app = express();
const port = Number(process.env.PORT ?? 4174);
const runsDirectory = path.resolve(process.cwd(), "reports", "runs");
const statuses = ["PASS", "FAIL", "UNVERIFIED", "BLOCKED", "NOT APPLICABLE"] as const;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function statusCounts(results: unknown): Record<string, number> {
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  if (!Array.isArray(results)) return counts;

  for (const result of results) {
    if (!isRecord(result)) continue;
    const status = text(result.status);
    if (status && status in counts) counts[status] += 1;
  }
  return counts;
}

function safeRunId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,100}$/.test(value);
}

function getRunDirectory(runId: string): string | null {
  if (!safeRunId(runId)) return null;
  const directory = path.resolve(runsDirectory, runId);
  return directory.startsWith(`${runsDirectory}${path.sep}`) ? directory : null;
}

async function loadReport(directory: string): Promise<JsonRecord> {
  const contents = await readFile(path.join(directory, "report.json"), "utf8");
  const report: unknown = JSON.parse(contents);
  if (!isRecord(report)) throw new Error("report.json must contain a JSON object.");
  return report;
}

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.get("/api/runs", async (_request, response, next) => {
  try {
    await mkdir(runsDirectory, { recursive: true });
    const entries = await readdir(runsDirectory, { withFileTypes: true });
    const runs: JsonRecord[] = [];
    const errors: string[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory() || !safeRunId(entry.name)) continue;
      const directory = path.join(runsDirectory, entry.name);
      try {
        const [report, reportHtml] = await Promise.all([
          loadReport(directory),
          stat(path.join(directory, "report.html")).catch(() => null),
        ]);
        const storefront = isRecord(report.storefront) ? report.storefront : {};
        const inputs = isRecord(report.runtimeInputs) ? report.runtimeInputs : {};
        const results = Array.isArray(report.testResults) ? report.testResults : [];
        const screenshots = Array.isArray(report.screenshots) ? report.screenshots : [];
        runs.push({
          runId: text(report.runId) ?? entry.name,
          executionTimestamp: text(report.executionTimestamp),
          executionStatus: text(report.executionStatus),
          storefrontUrl: text(storefront.url),
          storefrontTitle: text(storefront.title),
          searchTerm: text(inputs.searchTerm),
          testCount: results.length,
          statusCounts: statusCounts(results),
          screenshotCount: screenshots.length,
          hasHtmlReport: reportHtml?.isFile() ?? false,
        });
      } catch (error) {
        errors.push(`${entry.name}: ${error instanceof Error ? error.message : "Unable to read report."}`);
      }
    }

    runs.sort((left, right) => String(right.runId).localeCompare(String(left.runId)));
    response.json({ runs, errors });
  } catch (error) {
    next(error);
  }
});

app.get("/api/runs/:runId", async (request, response, next) => {
  try {
    const directory = getRunDirectory(request.params.runId);
    if (!directory) {
      response.status(400).json({ error: "Invalid run ID." });
      return;
    }
    const report = await loadReport(directory);
    response.json(report);
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") {
      response.status(404).json({ error: "Run report not found." });
      return;
    }
    next(error);
  }
});

app.get("/api/runs/:runId/screenshots/:fileName", async (request, response, next) => {
  try {
    const directory = getRunDirectory(request.params.runId);
    const fileName = request.params.fileName;
    if (!directory || !/^[A-Za-z0-9._-]+$/.test(fileName) || !/\.(png|jpe?g|webp)$/i.test(fileName)) {
      response.status(400).json({ error: "Invalid screenshot path." });
      return;
    }

    const screenshotDirectory = path.join(directory, "screenshots");
    const filePath = path.resolve(screenshotDirectory, fileName);
    if (!filePath.startsWith(`${screenshotDirectory}${path.sep}`)) {
      response.status(400).json({ error: "Invalid screenshot path." });
      return;
    }
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) {
      response.status(404).json({ error: "Screenshot not found." });
      return;
    }

    response.setHeader("X-Content-Type-Options", "nosniff");
    response.sendFile(filePath, (error) => {
      if (error && !response.headersSent) next(error);
    });
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") {
      response.status(404).json({ error: "Screenshot not found." });
      return;
    }
    next(error);
  }
});

app.get("/api/runs/:runId/files/:fileName", async (request, response, next) => {
  try {
    const directory = getRunDirectory(request.params.runId);
    const fileName = request.params.fileName;
    if (!directory || !["report.json", "report.html"].includes(fileName)) {
      response.status(400).json({ error: "Invalid report file." });
      return;
    }
    const filePath = path.join(directory, fileName);
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) {
      response.status(404).json({ error: "Report file not found." });
      return;
    }
    response.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.type("application/octet-stream").send(await readFile(filePath));
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") {
      response.status(404).json({ error: "Report file not found." });
      return;
    }
    next(error);
  }
});

if (existsSync(path.resolve(process.cwd(), "dist", "index.html"))) {
  app.use(express.static(path.resolve(process.cwd(), "dist")));
  app.get("/{*path}", (_request, response) => {
    response.sendFile(path.resolve(process.cwd(), "dist", "index.html"));
  });
}

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  console.error(message);
  response.status(500).json({ error: message });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`ShopQA report API listening on http://127.0.0.1:${port}`);
});
