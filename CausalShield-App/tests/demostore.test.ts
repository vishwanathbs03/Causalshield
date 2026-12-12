import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as postCustomerCheckout } from "@/app/api/demo/customer/checkout/route";
import { GET as getFault, POST as postFault } from "@/app/api/demo/fault/route";
import { POST as postTargetCheckout } from "@/app/api/demo/[target]/checkout/route";
import { GET as getCurrentIncident } from "@/app/api/incidents/current/route";
import { POST as postResetIncident } from "@/app/api/incidents/reset/route";
import { paths } from "@/lib/demo";

function devFaultRequest(method: "GET" | "POST", body?: unknown, headers?: Record<string, string>) {
  return new Request("http://127.0.0.1:3001/api/demo/fault", {
    method,
    headers: {
      host: "127.0.0.1:3001",
      "x-causalshield-operator": "developer",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function customerCheckoutRequest(body: unknown = { productId: "wireless-headphones", quantity: 1 }) {
  return new Request("http://127.0.0.1:3001/api/demo/customer/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Phase 2 DemoStore, customer checkout, and failure detection", () => {
  beforeEach(async () => {
    await postResetIncident();
  });

  it("T01: provides DemoStore page with Wireless Headphones and Mock Payment flow", async () => {
    const storeSource = await readFile(path.join(process.cwd(), "app/store/page.tsx"), "utf8");
    expect(storeSource).toContain("CausalShield DemoStore");
    expect(storeSource).toContain("Wireless Headphones");
    expect(storeSource).toContain("Mock Payment");
    expect(storeSource).toContain("/api/demo/customer/checkout");
  });

  it("T02: executes normal customer checkout and returns HTTP 200 without creating an incident", async () => {
    const faultRes = await postFault(devFaultRequest("POST", { fault: "normal" }));
    expect(faultRes.status).toBe(200);

    const checkoutRes = await postCustomerCheckout(customerCheckoutRequest({ productId: "wireless-headphones", quantity: 2 }));
    expect(checkoutRes.status).toBe(200);
    const body = await checkoutRes.json();
    expect(body.ok).toBe(true);
    expect(body.status).toBe(200);
    expect(body.requestId).toMatch(/^req_/);
    expect(body.eventId).toMatch(/^evt_/);
    expect(body.incidentId).toBeUndefined();

    const incidentRes = await getCurrentIncident();
    const incident = await incidentRes.json();
    expect(incident.status).toBe("idle");
  });

  it("T03: fails with HTTP 500 on configuration_mismatch and surfaces an incident on the dashboard", async () => {
    const faultRes = await postFault(devFaultRequest("POST", { fault: "configuration_mismatch" }));
    expect(faultRes.status).toBe(200);

    const checkoutRes = await postCustomerCheckout(customerCheckoutRequest());
    expect(checkoutRes.status).toBe(500);
    const body = await checkoutRes.json();
    expect(body.ok).toBe(false);
    expect(body.status).toBe(500);
    expect(body.eventId).toMatch(/^evt_/);
    expect(body.incidentId).toMatch(/^INC-/);
    expect(body.deduplicated).toBe(false);

    const incidentRes = await getCurrentIncident();
    const incident = await incidentRes.json();
    expect(incident.id).toBe(body.incidentId);
    expect(incident.status).toBe("detected");
    expect(incident.customerFailure.service).toBe("demostore-checkout");
    expect(incident.customerFailure.status).toBe(500);
    expect(incident.customerFailure.occurrences).toBe(1);
  });

  it("T04: deduplicates repeated failed checkouts for the same service and scenarioVersion", async () => {
    await postFault(devFaultRequest("POST", { fault: "configuration_mismatch" }));

    const first = await (await postCustomerCheckout(customerCheckoutRequest())).json();
    const second = await (await postCustomerCheckout(customerCheckoutRequest())).json();
    const third = await (await postCustomerCheckout(customerCheckoutRequest())).json();

    expect(first.incidentId).toMatch(/^INC-/);
    expect(first.deduplicated).toBe(false);
    expect(second.incidentId).toBe(first.incidentId);
    expect(second.deduplicated).toBe(true);
    expect(third.incidentId).toBe(first.incidentId);
    expect(third.deduplicated).toBe(true);

    const incident = await (await getCurrentIncident()).json();
    expect(incident.id).toBe(first.incidentId);
    expect(incident.customerFailure.occurrences).toBe(3);

    const stateSnapshot = await (await getFault(devFaultRequest("GET"))).json();
    expect(stateSnapshot.incidentCount).toBe(1);
  });

  it("T05: verification probes and dashboard polling never create customer incidents", async () => {
    const prodProbe = await postTargetCheckout(
      new Request("http://127.0.0.1:3001/api/demo/production/checkout", { method: "POST" }),
      { params: Promise.resolve({ target: "production" }) },
    );
    expect(prodProbe.status).toBe(500);

    const previewProbe = await postTargetCheckout(
      new Request("http://127.0.0.1:3001/api/demo/preview/checkout", { method: "POST" }),
      { params: Promise.resolve({ target: "preview" }) },
    );
    expect(previewProbe.status).toBe(500);

    const incident = await (await getCurrentIncident()).json();
    expect(incident.status).toBe("idle");
    expect(incident.id).toBe("—");
  });

  it("T06: rejects unsupported fault values (400) and unauthorized operators (403)", async () => {
    const unauthorized = await postFault(
      new Request("http://127.0.0.1:3001/api/demo/fault", {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({ fault: "configuration_mismatch" }),
      }),
    );
    expect(unauthorized.status).toBe(403);

    const invalid = await postFault(devFaultRequest("POST", { fault: "drop_database" }));
    expect(invalid.status).toBe(400);
  });

  it("T07: returning to normal mode succeeds with HTTP 200 and creates no new incident", async () => {
    await postFault(devFaultRequest("POST", { fault: "configuration_mismatch" }));
    const failed = await (await postCustomerCheckout(customerCheckoutRequest())).json();
    expect(failed.incidentId).toMatch(/^INC-/);

    await postFault(devFaultRequest("POST", { fault: "normal" }));
    const recovered = await postCustomerCheckout(customerCheckoutRequest());
    expect(recovered.status).toBe(200);
    const recoveredBody = await recovered.json();
    expect(recoveredBody.ok).toBe(true);
    expect(recoveredBody.incidentId).toBeUndefined();
  });

  it("T08: keeps original demo/config.production.json and demo/config.preview.json unchanged", async () => {
    const prodBefore = await readFile(paths.production, "utf8");
    const previewBefore = await readFile(paths.preview, "utf8");

    await postFault(devFaultRequest("POST", { fault: "configuration_mismatch" }));
    await postCustomerCheckout(customerCheckoutRequest());
    await postFault(devFaultRequest("POST", { fault: "normal" }));
    await postCustomerCheckout(customerCheckoutRequest());

    expect(await readFile(paths.production, "utf8")).toBe(prodBefore);
    expect(await readFile(paths.preview, "utf8")).toBe(previewBefore);
  });
});
