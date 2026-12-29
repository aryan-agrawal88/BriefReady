import { describe, expect, it } from "vitest";
import type { ConfirmedRequirement, Requirement } from "../../../shared/contracts";
import { analyzeBrief } from "../../brief-analyzer/engine/analyzeBrief";
import { createPrototypeHtml, mapConfirmedRequirements, selectPrototypeTemplate } from "./generatePrototype";

function confirmed(
  id: string,
  category: string,
  statement: string,
  quotation = statement,
  range?: { start: number; end: number },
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
        ...(range ? { range } : {}),
        recordedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  };
}

describe("prototype requirement mapping", () => {
  it("generates an evidence-linked bakery prototype without unsupported features", () => {
    const sourceText =
      "Hi, we have a small bakery and need a website for it. It should have a menu, photo gallery and people can order on WhatsApp. I will send the photos and logo. No online payment, cash only. Something nice and clean, not too expensive please. Need it before Diwali!";
    const analysis = analyzeBrief(sourceText);
    const confirmedRequirements = analysis.requirements.filter(
      (requirement): requirement is ConfirmedRequirement =>
        requirement.status === "confirmed",
    );
    const mapped = mapConfirmedRequirements(analysis.requirements, sourceText);
    const html = createPrototypeHtml(
      mapped,
      selectPrototypeTemplate(confirmedRequirements, sourceText),
    );

    expect(mapped.map(({ definition }) => definition.id)).toEqual([
      "homepage",
      "menu",
      "gallery",
      "whatsapp-ordering",
    ]);
    expect(html).toContain('id="homepage"');
    expect(html).toContain('id="menu"');
    expect(html).toContain('id="gallery"');
    expect(html).toContain('id="whatsapp-ordering"');
    expect(html).toContain("Sample image placeholders");
    expect(html).toContain("Sample item");
    expect(html).toContain("opens WhatsApp");
    expect(html).not.toContain("online payment");
    expect(selectPrototypeTemplate(confirmedRequirements, sourceText).id).toBe(
      "bakery",
    );
  });

  it("maps only confirmed supported features and retains evidence references", () => {
    const sourceText = "Menu page. Photo gallery. Order on WhatsApp.";
    const orderQuotation = "Order on WhatsApp";
    const requirements: Requirement[] = [
      confirmed("menu-1", "page", "Menu page"),
      confirmed("gallery-1", "feature", "Photo gallery"),
      confirmed(
        "order-1",
        "integration",
        orderQuotation,
        orderQuotation,
        {
          start: sourceText.indexOf(orderQuotation),
          end: sourceText.indexOf(orderQuotation) + orderQuotation.length,
        },
      ),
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

    const mapped = mapConfirmedRequirements(requirements, sourceText);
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

  it("does not map a negative WhatsApp ordering statement", () => {
    const sourceText = "No WhatsApp ordering.";
    const mapped = mapConfirmedRequirements(
      analyzeBrief(sourceText).requirements,
      sourceText,
    );

    expect(mapped.map(({ definition }) => definition.id)).not.toContain(
      "whatsapp-ordering",
    );
  });

  it("does not map a WhatsApp chat link as ordering", () => {
    const sourceText =
      "I need a WhatsApp chat link. I will place an order at the counter.";
    const mapped = mapConfirmedRequirements(
      analyzeBrief(sourceText).requirements,
      sourceText,
    );

    expect(mapped.map(({ definition }) => definition.id)).not.toContain(
      "whatsapp-ordering",
    );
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
      selectPrototypeTemplate([], "", "unknown" as never),
    ).toThrow("Unsupported prototype template.");
  });
});
