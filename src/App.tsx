import { useCallback, useEffect, useMemo, useState } from "react";
import { getRun, getRuns, reportFileUrl, screenshotUrl } from "./api";
import type { RunReport, RunSummary, ScreenshotReference, TestResult, TestStatus } from "./types";

const STATUSES: TestStatus[] = ["PASS", "FAIL", "UNVERIFIED", "BLOCKED", "NOT APPLICABLE"];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (name === "bag") return <svg {...common}><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /><path d="M9 13c.5 1 1.5 1.5 3 1.5s2.5-.5 3-1.5" /></svg>;
  if (name === "grid") return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
  if (name === "clock") return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
  if (name === "image") return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>;
  if (name === "refresh") return <svg {...common}><path d="M20 7v5h-5" /><path d="M4.7 9A7.5 7.5 0 0 1 18 6l2 6" /><path d="M4 17v-5h5" /><path d="M19.3 15A7.5 7.5 0 0 1 6 18l-2-6" /></svg>;
  if (name === "arrow") return <svg {...common}><path d="M7 17 17 7M7 7h10v10" /></svg>;
  if (name === "external") return <svg {...common}><path d="M14 3h7v7" /><path d="M10 14 21 3" /><path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6" /></svg>;
  if (name === "shield") return <svg {...common}><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></svg>;
}

function display(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not displayed";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function dateLabel(value: string | null | undefined): string {
  if (!value) return "Time not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function statusClass(status: string | null | undefined): string {
  const normalized = (status ?? "unknown").toLowerCase().replace(/\s+/g, "-");
  return `status status--${normalized}`;
}

function testLabel(result: TestResult): string {
  return result.test ?? result.name ?? "Validation";
}

function screenshotFile(screenshot: string | ScreenshotReference): string | null {
  const rawPath = typeof screenshot === "string" ? screenshot : screenshot.path ?? screenshot.name;
  if (!rawPath) return null;
  const normalized = rawPath.replace(/\\/g, "/");
  const fileName = normalized.split("/").pop();
  return fileName && /\.(png|jpe?g|webp)$/i.test(fileName) ? fileName : null;
}

function screenshotTitle(screenshot: string | ScreenshotReference): string {
  if (typeof screenshot !== "string") {
    return screenshot.stage ?? screenshot.description ?? screenshot.name ?? "Evidence";
  }
  return screenshot.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ") ?? "Evidence";
}

function SummaryCard({ label, value, note, icon }: { label: string; value: string | number; note: string; icon: string }) {
  return (
    <article className="summary-card">
      <div className="summary-card__top">
        <span className="summary-card__label">{label}</span>
        <span className="summary-card__icon"><Icon name={icon} size={17} /></span>
      </div>
      <strong className="summary-card__value">{value}</strong>
      <span className="summary-card__note">{note}</span>
    </article>
  );
}

function StatusBadge({ status }: { status?: string | null }) {
  return <span className={statusClass(status)}><span className="status__dot" />{status ?? "UNKNOWN"}</span>;
}

function RunListItem({ run, selected, onSelect }: { run: RunSummary; selected: boolean; onSelect: () => void }) {
  const domain = (() => {
    try { return run.storefrontUrl ? new URL(run.storefrontUrl).hostname : "Storefront not recorded"; }
    catch { return run.storefrontUrl ?? "Storefront not recorded"; }
  })();
  return (
    <button className={`run-row${selected ? " run-row--selected" : ""}`} onClick={onSelect} type="button">
      <span className="run-row__main">
        <span className="run-row__title">{domain}</span>
        <span className="run-row__subtitle">{run.searchTerm ?? "No search term"} <span className="run-row__separator">·</span> {dateLabel(run.executionTimestamp)}</span>
      </span>
      <span className="run-row__meta">
        <StatusBadge status={run.executionStatus} />
        <span className="run-row__count">{run.testCount} checks</span>
      </span>
    </button>
  );
}

function Field({ label, value }: { label: string; value: unknown }) {
  return <div className="field"><span className="field__label">{label}</span><span className="field__value">{display(value)}</span></div>;
}

function RunDetails({ runId, report, loading, error, hasHtmlReport }: { runId: string; report: RunReport | null; loading: boolean; error: string | null; hasHtmlReport: boolean }) {
  if (loading) return <div className="details-loading"><span className="spinner" /> Loading run details…</div>;
  if (error) return <div className="inline-error"><Icon name="alert" />{error}</div>;
  if (!report) return null;

  const results = report.testResults ?? [];
  const screenshots = report.screenshots ?? [];
  const product = report.product ?? {};
  const cart = report.cart ?? {};
  const counts = results.reduce<Record<string, number>>((accumulator, result) => {
    const status = result.status ?? "UNKNOWN";
    accumulator[status] = (accumulator[status] ?? 0) + 1;
    return accumulator;
  }, {});

  return (
    <div className="details">
      <div className="details__topline">
        <div>
          <div className="eyebrow">EXECUTION DETAILS</div>
          <h2>{report.storefront?.title ?? report.storefront?.url ?? runId}</h2>
          <p className="details__date"><Icon name="clock" size={14} />{dateLabel(report.executionTimestamp)}</p>
        </div>
        <div className="details__actions">
          <StatusBadge status={report.executionStatus} />
          <a className="download-button" href={reportFileUrl(runId, "report.json")} download><Icon name="arrow" size={15} />JSON</a>
          {hasHtmlReport && <a className="download-button" href={reportFileUrl(runId, "report.html")} download><Icon name="arrow" size={15} />HTML</a>}
        </div>
      </div>

      <section className="detail-section">
        <div className="section-heading"><span className="section-heading__number">01</span><h3>Storefront & run inputs</h3></div>
        <div className="field-grid">
          <Field label="Storefront URL" value={report.storefront?.url} />
          <Field label="Search term" value={report.runtimeInputs?.searchTerm} />
          <Field label="Requested quantity" value={report.runtimeInputs?.requestedQuantity} />
          <Field label="Confirmed quantity" value={report.runtimeInputs?.confirmedQuantity} />
          <Field label="Delivery PIN" value={report.runtimeInputs?.pincode} />
          <Field label="E-commerce storefront" value={report.storefront?.isEcommerce} />
        </div>
        {(report.categoryDiscovery?.categories?.length ?? 0) > 0 && (
          <div className="category-row"><span className="field__label">Discovered categories</span><div className="chips">{report.categoryDiscovery?.categories?.map((category) => <span className="chip" key={category}>{category}</span>)}</div></div>
        )}
      </section>

      <section className="detail-section">
        <div className="section-heading"><span className="section-heading__number">02</span><h3>Product & pricing</h3></div>
        <div className="field-grid">
          <Field label="Product" value={product.name} />
          <Field label="Selected variant" value={product.variant} />
          <Field label="PLP price" value={product.plpPrice} />
          <Field label="PDP price" value={product.pdpPrice} />
          <Field label="Cart unit price" value={product.cartUnitPrice} />
          <Field label="MRP" value={product.mrp} />
          <Field label="Stock" value={product.stock} />
          <Field label="Purchase limit" value={product.purchaseLimit} />
          <Field label="Promotion" value={product.offer} />
          <Field label="Product URL" value={product.url} />
        </div>
      </section>

      <section className="detail-section">
        <div className="section-heading"><span className="section-heading__number">03</span><h3>Cart reconciliation</h3><StatusBadge status={cart.reconciliationStatus} /></div>
        <div className="field-grid field-grid--four">
          <Field label="Requested quantity" value={cart.requestedQuantity} />
          <Field label="Actual quantity" value={cart.actualQuantity} />
          <Field label="Unit price" value={cart.unitPrice} />
          <Field label="Expected subtotal" value={cart.expectedSubtotal} />
          <Field label="Displayed subtotal" value={cart.displayedLineSubtotal} />
          <Field label="Total MRP" value={cart.totalMrp} />
          <Field label="Discount" value={cart.discount} />
          <Field label="Promotion" value={cart.promotion} />
          <Field label="Shipping" value={cart.shipping} />
          <Field label="Taxes" value={cart.taxes} />
          <Field label="Final payable" value={cart.finalPayable} />
          <Field label="Delivery status" value={report.delivery?.status} />
        </div>
        {report.delivery?.evidence && <p className="evidence-note"><span className="field__label">Delivery evidence</span>{report.delivery.evidence}</p>}
      </section>

      <section className="detail-section">
        <div className="section-heading"><span className="section-heading__number">04</span><h3>Validation checks</h3><span className="section-heading__count">{results.length} total</span></div>
        {results.length ? (
          <>
            <div className="status-totals">{STATUSES.map((status) => <span key={status} className="status-total"><span className={statusClass(status)}><span className="status__dot" />{counts[status] ?? 0}</span><span>{status}</span></span>)}</div>
            <div className="table-scroll"><table className="results-table"><thead><tr><th>CHECK</th><th>STATUS</th><th>EVIDENCE / RESULT</th></tr></thead><tbody>
              {results.map((result, index) => <tr key={`${testLabel(result)}-${index}`}><td className="result-name">{testLabel(result)}</td><td><StatusBadge status={result.status} /></td><td className="result-evidence">{result.evidence ?? result.actual ?? result.expected ?? "No evidence recorded"}</td></tr>)}
            </tbody></table></div>
          </>
        ) : <p className="muted-copy">No validation checks were recorded in this report.</p>}
      </section>

      {screenshots.length > 0 && (
        <section className="detail-section detail-section--last">
          <div className="section-heading"><span className="section-heading__number">05</span><h3>Evidence captures</h3><span className="section-heading__count">{screenshots.length} references</span></div>
          <div className="evidence-grid">
            {screenshots.map((screenshot, index) => {
              const file = screenshotFile(screenshot);
              const label = screenshotTitle(screenshot);
              return <article className="evidence-card" key={`${file ?? label}-${index}`}>
                {file
                  ? <a href={screenshotUrl(runId, file)} target="_blank" rel="noreferrer" className="evidence-card__image"><img src={screenshotUrl(runId, file)} alt={label} loading="lazy" /><span className="image-open"><Icon name="external" size={15} /></span></a>
                  : <div className="evidence-card__missing"><Icon name="image" size={22} /><span>Image file not saved</span></div>}
                <span className="evidence-card__label">{label}</span>
              </article>;
            })}
          </div>
        </section>
      )}
      {(report.errors?.length ?? 0) > 0 && <section className="detail-section detail-section--last"><div className="section-heading"><span className="section-heading__number">!</span><h3>Execution errors</h3></div>{report.errors?.map((message, index) => <p className="error-line" key={`${index}-${message}`}>{message}</p>)}</section>}
    </div>
  );
}

export default function App() {
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [report, setReport] = useState<RunReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportErrors, setReportErrors] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await getRuns();
      setRuns(response.runs);
      setReportErrors(response.errors);
      setError(null);
      setSelectedId((previous) => {
        if (previous && response.runs.some((run) => run.runId === previous)) return previous;
        return response.runs[0]?.runId ?? null;
      });
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Unable to load saved runs.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!selectedId) {
      setReport(null);
      return;
    }
    let active = true;
    setReportLoading(true);
    getRun(selectedId)
      .then((nextReport) => { if (active) setReport(nextReport); })
      .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load run details."); })
      .finally(() => { if (active) setReportLoading(false); });
    return () => { active = false; };
  }, [selectedId]);

  const filteredRuns = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return runs;
    return runs.filter((run) => [run.runId, run.storefrontUrl, run.searchTerm, run.executionStatus].some((value) => value?.toLowerCase().includes(normalized)));
  }, [query, runs]);

  const totalChecks = runs.reduce((total, run) => total + run.testCount, 0);
  const totalScreenshots = runs.reduce((total, run) => total + run.screenshotCount, 0);
  const passCount = runs.reduce((total, run) => total + (run.statusCounts.PASS ?? 0), 0);
  const passRate = totalChecks ? `${Math.round((passCount / totalChecks) * 100)}%` : "—";
  const selectedRun = runs.find((run) => run.runId === selectedId);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="ShopQA home"><span className="brand__mark"><Icon name="bag" size={21} /></span><span className="brand__word">shop<span>qa</span></span></a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <a className="side-nav__item side-nav__item--active" href="#runs"><Icon name="grid" /><span>Overview</span></a>
          <a className="side-nav__item" href="#runs"><Icon name="clock" /><span>Test runs</span><span className="nav-count">{runs.length}</span></a>
          <a className="side-nav__item" href="#evidence"><Icon name="image" /><span>Evidence</span></a>
        </nav>
        <div className="sidebar-spacer" />
        <div className="agent-card">
          <div className="agent-card__icon"><span className="agent-pulse" /></div>
          <div className="agent-card__copy"><strong>Agent ready</strong><span>Playwright MCP configured</span></div>
          <span className="agent-card__dot" />
        </div>
        <div className="sidebar-foot"><Icon name="shield" size={15} /><span>Cart checks only · no purchases</span></div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb__slash">/</span><strong>Overview</strong></div>
          <div className="topbar__right"><span className="connection"><span className="connection__dot" />Local workspace</span><span className="topbar__divider" /><button className="icon-button" onClick={() => void refresh()} aria-label="Refresh reports" title="Refresh reports"><Icon name="refresh" /></button><div className="avatar">SQ</div></div>
        </header>

        <div className="page-content">
          <section className="welcome">
            <div>
              <div className="eyebrow">TEST AUTOMATION WORKSPACE <span className="eyebrow-line" /></div>
              <h1>Shopping validation<span className="title-period">.</span></h1>
              <p>Evidence-backed storefront checks, from product discovery to cart reconciliation.</p>
            </div>
            <a className="agent-launch" href="https://code.visualstudio.com/docs/copilot/customization/custom-agents" target="_blank" rel="noreferrer"><span className="agent-launch__icon"><Icon name="bag" size={16} /></span><span><strong>Run the agent</strong><small>Open the custom agent in VS Code</small></span><Icon name="external" size={15} /></a>
          </section>

          <section className="summary-grid" aria-label="Run summary">
            <SummaryCard label="Total runs" value={runs.length} note="Saved validation sessions" icon="grid" />
            <SummaryCard label="Checks recorded" value={totalChecks} note="Across all saved runs" icon="shield" />
            <SummaryCard label="Pass rate" value={passRate} note="Of checks with recorded results" icon="arrow" />
            <SummaryCard label="Evidence captures" value={totalScreenshots} note="Screenshot references" icon="image" />
          </section>

          <section className="runs-panel" id="runs">
            <div className="runs-panel__header">
              <div><div className="eyebrow">YOUR WORKSPACE</div><h2>Validation runs <span className="count-bubble">{runs.length}</span></h2></div>
              <div className="run-controls"><label className="searchbox"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg><input aria-label="Search runs" placeholder="Search runs..." value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="refresh-button" onClick={() => void refresh()}><Icon name="refresh" size={15} /><span>Refresh</span></button></div>
            </div>
            {error && <div className="inline-error"><Icon name="alert" />{error}</div>}
            {reportErrors.map((message) => <div className="inline-warning" key={message}><Icon name="alert" />{message}</div>)}
            <div className="runs-layout">
              <div className="run-list" aria-label="Saved validation runs">
                {listLoading ? <div className="list-message"><span className="spinner" /> Loading saved runs…</div>
                  : filteredRuns.length ? filteredRuns.map((run) => <RunListItem key={run.runId} run={run} selected={selectedId === run.runId} onSelect={() => setSelectedId(run.runId)} />)
                    : runs.length ? <div className="list-message">No runs match that search.</div>
                      : <div className="empty-list"><span className="empty-list__icon"><Icon name="clock" size={19} /></span><strong>No runs yet</strong><span>Start the E-commerce Shopping Validator from the VS Code agent picker. Saved reports will appear here automatically.</span><code>reports/runs/&lt;run-id&gt;/report.json</code></div>}
              </div>
              <div className="run-detail" id="evidence">
                {selectedId && report
                  ? <RunDetails runId={selectedId} report={report} loading={reportLoading} error={null} hasHtmlReport={selectedRun?.hasHtmlReport ?? false} />
                  : selectedId ? <RunDetails runId={selectedId} report={null} loading={reportLoading} error={error} hasHtmlReport={selectedRun?.hasHtmlReport ?? false} />
                    : <div className="detail-empty"><span className="detail-empty__mark"><Icon name="bag" size={24} /></span><h3>Your run details live here</h3><p>Select a validation run to inspect its inputs, product data, cart arithmetic, results, and saved evidence.</p></div>}
              </div>
            </div>
          </section>

          <footer className="page-footer"><span>SHOPQA <span className="footer-dot">·</span> LOCAL REPORT VIEWER</span><span>Playwright MCP <span className="footer-dot">·</span> No checkout or payment actions</span></footer>
        </div>
      </main>
    </div>
  );
}
