export type TestStatus = "PASS" | "FAIL" | "UNVERIFIED" | "BLOCKED" | "NOT APPLICABLE";

export interface TestResult {
  test?: string;
  name?: string;
  status?: TestStatus | string;
  evidence?: string;
  expected?: string;
  actual?: string;
}

export interface ScreenshotReference {
  name?: string;
  path?: string;
  stage?: string;
  description?: string;
}

export interface RunReport {
  runId?: string;
  executionTimestamp?: string;
  executionStatus?: string;
  storefront?: {
    url?: string;
    title?: string;
    isEcommerce?: boolean | null;
  };
  runtimeInputs?: {
    searchTerm?: string;
    requestedQuantity?: number | null;
    confirmedQuantity?: number | null;
    pincode?: string | null;
  };
  categoryDiscovery?: {
    categories?: string[];
    userConfirmation?: string;
  };
  product?: {
    name?: string;
    url?: string;
    image?: string;
    breadcrumb?: string;
    variant?: string;
    plpPrice?: number | string | null;
    pdpPrice?: number | string | null;
    cartUnitPrice?: number | string | null;
    mrp?: number | string | null;
    discount?: number | string | null;
    offer?: string | null;
    stock?: number | string | null;
    purchaseLimit?: number | string | null;
  };
  delivery?: {
    pincode?: string | null;
    status?: string;
    evidence?: string;
  };
  cart?: {
    requestedQuantity?: number | null;
    confirmedQuantity?: number | null;
    actualQuantity?: number | null;
    unitPrice?: number | string | null;
    expectedSubtotal?: number | string | null;
    displayedLineSubtotal?: number | string | null;
    totalMrp?: number | string | null;
    discount?: number | string | null;
    promotion?: number | string | null;
    shipping?: number | string | null;
    taxes?: number | string | null;
    finalPayable?: number | string | null;
    reconciliationStatus?: string;
  };
  testResults?: TestResult[];
  screenshots?: Array<string | ScreenshotReference>;
  errors?: string[];
}

export interface RunSummary {
  runId: string;
  executionTimestamp: string | null;
  executionStatus: string | null;
  storefrontUrl: string | null;
  storefrontTitle: string | null;
  searchTerm: string | null;
  testCount: number;
  statusCounts: Record<TestStatus, number>;
  screenshotCount: number;
  hasHtmlReport: boolean;
}

export interface RunsResponse {
  runs: RunSummary[];
  errors: string[];
}
