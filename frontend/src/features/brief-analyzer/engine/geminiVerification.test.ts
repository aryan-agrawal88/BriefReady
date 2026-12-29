import { describe, expect, it } from "vitest";
import { verifySuggestions } from "./analyzeBrief";

describe("Gemini suggestion Citation Lock", () => {
  it("accepts a source-grounded positive suggestion and resolves its exact span", () => {
    const source = "I need login for members.";
    const result = verifySuggestions(source, [
      {
        category: "authentication",
        statement: "Authentication: login",
        anchor: "login",
        quotation: "I need login for members.",
        weight: 1.2,
      },
    ]);

    expect(result.requirements[0]).toMatchObject({
      status: "confirmed",
      evidence: [
        {
          quotation: "I need login for members.",
          range: { start: 0, end: source.length },
        },
      ],
    });
  });

  it("rejects a fabricated quotation without confirming its claim", () => {
    const result = verifySuggestions("I need a photo gallery.", [
      {
        category: "authentication",
        statement: "Authentication: login",
        anchor: "login",
        quotation: "I need login.",
        weight: 1,
      },
    ]);

    expect(result.requirements[0].status).toBe("unclear");
    expect(result.verifications[0].decision).toBe("rejected");
    expect(result.verifications[0].evidence).toHaveLength(0);
    expect(result.clarificationQuestions).toHaveLength(1);
  });

  it("keeps a model candidate from a negated clause unconfirmed", () => {
    const result = verifySuggestions("I don't need login.", [
      {
        category: "authentication",
        statement: "Authentication: login",
        anchor: "login",
        quotation: "I don't need login.",
        weight: 1,
      },
    ]);

    expect(result.requirements[0].status).toBe("unclear");
    expect(result.verifications[0].decision).toBe("rejected");
  });

  it("does not allow numbers absent from the source", () => {
    const result = verifySuggestions("I need 5 pages.", [
      {
        category: "page",
        statement: "Page: 10 pages",
        anchor: "5 pages",
        quotation: "I need 5 pages.",
        weight: 1,
      },
    ]);

    expect(result.verifications[0].checks.numericalConsistency.passed).toBe(
      false,
    );
    expect(result.requirements[0].status).toBe("unclear");
  });
});
