import { describe, expect, it } from "vitest";
import type { ConfirmedRequirement, Requirement } from "../../../shared/contracts";
import { createPrototypeHtml, mapConfirmedRequirements, selectPrototypeTemplate } from "./generatePrototype";

function confirmed(
  id: string,
  category: string,
  statement: string,
  quotation = statement,
): ConfirmedRequirement {
  return {
    id,
    category,
    statement,
    explanation: "Verified from client evidence.",
    weight: 1,
    status: "confirmed",
    evidence: [
      {
        id: `evidence-${id}`,
        sourceType: "client_message",
        sourceId: "source-1",
        sourceLabel: "Original client message",
        quotation,
        recordedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  };
}

describe("prototype requirement mapping", () => {
  it("generates an evidence-linked bakery prototype without unsupported features", () => {
    const requirements: Requirement[] = [
      confirmed("bakery-site", "project_type", "Bakery website", "website for my bakery"),
      confirmed("bakery-menu", "page", "Menu page", "have a menu"),
      confirmed("bakery-gallery", "feature", "Photo gallery", "photo gallery"),
      confirmed("bakery-order", "integration", "Order on WhatsApp", "order on WhatsApp"),
      confirmed("cash-only", "payment", "Cash only, no online payment", "No online payment, cash only"),
      {
        ...confirmed("login", "authentication", "Customer login"),
        status: "unclear",
      },
    ];

    const mapped = mapConfirmedRequirements(requirements);
    const html = createPrototypeHtml(
      mapped,
      selectPrototypeTemplate(
        requirements.filter(
          (requirement): requirement is ConfirmedRequirement =>
            requirement.status === "confirmed",
        ),
      ),
    );

    expect(mapped.map(({ definition }) => definition.id)).toEqual([
      "homepage",
      "menu",
      "gallery",
      "whatsapp-ordering",
    ]);
    expect(html).toContain('data-requirements="bakery-site"');
    expect(html).toContain('data-evidence="evidence-bakery-site"');
    expect(html).toContain("Sample image placeholders");
    expect(html).toContain("Sample item");
    expect(html).toContain("opens WhatsApp");
    expect(html).not.toContain('id="cash-only"');
    expect(html).not.toContain('id="login"');
    expect(selectPrototypeTemplate(
      requirements.filter(
        (requirement): requirement is ConfirmedRequirement =>
          requirement.status === "confirmed",
      ),
    ).id).toBe("bakery");
  });

  it("maps only confirmed supported features and retains evidence references", () => {
    const requirements: Requirement[] = [
      confirmed("menu-1", "page", "Menu page"),
      confirmed("gallery-1", "feature", "Photo gallery"),
      confirmed("order-1", "integration", "Order on WhatsApp"),
      {
        ...confirmed("unclear-menu", "page", "Menu page"),
        status: "unclear",
      },
      {
        ...confirmed("missing-contact", "page", "Contact page"),
        status: "missing",
        evidence: [],
      },
      confirmed("payment-1", "payment", "No online payment"),
    ];

    const mapped = mapConfirmedRequirements(requirements);
    expect(mapped.map(({ definition }) => definition.id)).toEqual([
      "menu",
      "gallery",
      "whatsapp-ordering",
    ]);
    expect(mapped[0].requirementIds).toEqual(["menu-1"]);
    expect(mapped[0].requirements[0].evidence[0].id).toBe("evidence-menu-1");

    const html = createPrototypeHtml(mapped, selectPrototypeTemplate(mapped[0].requirements));
    expect(html).toContain('data-requirements="menu-1"');
    expect(html).toContain('data-evidence="evidence-menu-1"');
    expect(html).toContain("Demonstration interaction");
    expect(html).not.toContain("online payment");
  });

  it("does not map WhatsApp integration unless ordering is confirmed too", () => {
    const mapped = mapConfirmedRequirements([
      confirmed("whatsapp", "integration", "WhatsApp integration", "WhatsApp"),
    ]);
    expect(mapped).toHaveLength(0);
  });

  it("maps a confirmed website project type to the homepage with its evidence", () => {
    const mapped = mapConfirmedRequirements([
      confirmed("website-project", "project_type", "Project type: website", "need a website"),
    ]);

    expect(mapped.map(({ definition }) => definition.id)).toContain("homepage");
    expect(mapped.find(({ definition }) => definition.id === "homepage")?.requirementIds)
      .toEqual(["website-project"]);
  });

  it("keeps exported HTML self-contained and escapes requirement metadata", () => {
    const mapped = mapConfirmedRequirements([
      confirmed('req-"onload="<x>', "page", "Gallery", "Photo gallery"),
    ]);
    const html = createPrototypeHtml(mapped, selectPrototypeTemplate(mapped[0].requirements));
    expect(html).toContain("&quot;onload=&quot;&lt;x&gt;");
    expect(html).toContain("<style>");
    expect(html).toContain("<script>");
    expect(html).not.toContain("http://");
    expect(html).toContain('data-evidence="evidence-req-');
    expect(html).toContain("briefready:inspect");
  });

  it("rejects unsupported template identifiers", () => {
    expect(() =>
      selectPrototypeTemplate([], "unknown" as never),
    ).toThrow("Unsupported prototype template.");
  });
});
