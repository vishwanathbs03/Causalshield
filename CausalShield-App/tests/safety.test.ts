import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET as getGitHubSummary } from "@/app/api/github/summary/route";
import { GET as getHermesCapabilities } from "@/app/api/hermes/capabilities/route";
import { GET as getHermesHealth } from "@/app/api/hermes/health/route";
import { POST as postHermesRun } from "@/app/api/hermes/runs/route";
import { GET as getHermesRunEvents, POST as postHermesRunStop } from "@/app/api/hermes/runs/[id]/route";
import { POST as postIncidentReset } from "@/app/api/incidents/reset/route";
import { POST as postIncidentStart } from "@/app/api/incidents/start/route";
import { paths } from "@/lib/demo";
import { hermesHealth, runHermes } from "@/lib/hermes";
import { resetDemo, startIncident } from "@/lib/incidents";

describe("CausalShield Phase 1 safety controls", () => {
  it("blocks arbitrary Hermes run creation and run control routes", async () => {
    const createRes = await postHermesRun(
      new Request("http://127.0.0.1:3000/api/hermes/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: "echo unsafe" }),
      }),
    );
    expect(createRes.status).toBe(403);
    const createBody = await createRes.json();
    expect(createBody.disabled).toBe(true);
    expect(createBody.code).toBe("HERMES_EXECUTION_DISABLED");

    const eventsRes = await getHermesRunEvents(
      new Request("http://127.0.0.1:3000/api/hermes/runs/test-id"),
      { params: Promise.resolve({ id: "test-id" }) },
    );
    expect(eventsRes.status).toBe(403);

    const stopRes = await postHermesRunStop(
      new Request("http://127.0.0.1:3000/api/hermes/runs/test-id", { method: "POST" }),
      { params: Promise.resolve({ id: "test-id" }) },
    );
    expect(stopRes.status).toBe(403);
  });

  it("preserves safe read-only Hermes health and capabilities endpoints", async () => {
    const healthRes = await getHermesHealth();
    expect(healthRes.status).toBe(200);
    const healthBody = await healthRes.json();
    expect(healthBody.available).toBe(false);
    expect(healthBody.mode).toBe("disabled");

    const capRes = await getHermesCapabilities();
    expect(capRes.status).toBe(200);
    const capBody = await capRes.json();
    expect(capBody.available).toBe(false);
    expect(capBody.mode).toBe("disabled");
    expect(capBody.tools).toEqual([]);
  });

  it("blocks unrestricted local Hermes CLI execution", async () => {
    const health = await hermesHealth();
    expect(health.available).toBe(false);
    await expect(runHermes("test prompt")).rejects.toThrow(/disabled/i);
  });

  it("disables automatic incident/GitHub PR workflows", async () => {
    expect(() => startIncident("http://127.0.0.1:3000")).toThrow(/disabled/i);

    const res = await postIncidentStart(
      new Request("http://127.0.0.1:3000/api/incidents/start", { method: "POST" }),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.disabled).toBe(true);
    expect(body.code).toBe("AUTOMATION_DISABLED");
  });

  it("disables default external GitHub summary polling without explicit configuration", async () => {
    const res = await getGitHubSummary();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.available).toBe(false);
    expect(body.configured).toBe(false);
    expect(body.error).toMatch(/not configured/i);
  });

  it("performs safe in-memory reset without modifying fixture or source files", async () => {
    const prodBefore = await readFile(paths.production, "utf8");
    const previewBefore = await readFile(paths.preview, "utf8");

    const resetState = await resetDemo();
    expect(resetState.status).toBe("idle");

    const res = await postIncidentReset();
    expect(res.status).toBe(200);

    expect(await readFile(paths.production, "utf8")).toBe(prodBefore);
    expect(await readFile(paths.preview, "utf8")).toBe(previewBefore);
  });

  it("does not declare @rolldown/binding-darwin-arm64 as a mandatory dependency", async () => {
    const pkg = JSON.parse(
      await readFile(path.join(process.cwd(), "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    expect(pkg.dependencies?.["@rolldown/binding-darwin-arm64"]).toBeUndefined();
  });
});
