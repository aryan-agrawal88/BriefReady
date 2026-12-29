import type {
  DiscoveredSummary,
  DiscoveryAnswer,
  DiscoveryQuestion,
  DiscoveryResponseAnalysis,
  DiscoveryStatus,
} from "./types";

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDiscoveryShareToken(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function detectDomain(
  idea: string,
): DiscoveredSummary["detectedDomain"] {
  const lower = idea.toLowerCase();
  if (
    /\b(e-?commerce|online store|clothing|apparel|fashion|shop|selling products|cart|checkout|boutique)\b/.test(
      lower,
    )
  ) {
    return "ecommerce";
  }
  if (
    /\b(bakery|restaurant|cafe|café|food|menu|catering|coffee|bistro|kitchen)\b/.test(
      lower,
    )
  ) {
    return "food_hospitality";
  }
  if (
    /\b(portfolio|photographer|designer|artist|freelancer|showcase|resume|personal site)\b/.test(
      lower,
    )
  ) {
    return "portfolio";
  }
  if (
    /\b(saas|dashboard|platform|web app|crm|portal|subscription|marketplace|analytics|software)\b/.test(
      lower,
    )
  ) {
    return "saas_webapp";
  }
  if (
    /\b(booking|appointment|clinic|salon|gym|coaching|consultant|agency|service)\b/.test(
      lower,
    )
  ) {
    return "service_booking";
  }
  if (/\b(landing page|launch page|waitlist|campaign|single page)\b/.test(lower)) {
    return "landing_page";
  }
  return "general";
}

function domainMetadata(
  domain: DiscoveredSummary["detectedDomain"],
  idea: string,
): { productType: string; purpose: string; targetAudience: string } {
  switch (domain) {
    case "ecommerce":
      return {
        productType: "E-commerce Website",
        purpose: "Showcase products online and let customers browse and purchase easily.",
        targetAudience: "Online shoppers browsing on mobile and desktop.",
      };
    case "food_hospitality":
      return {
        productType: "Food & Hospitality Website",
        purpose: "Present your menu, visual story, and make it simple for guests to visit or order.",
        targetAudience: "Local customers discovering your brand on mobile.",
      };
    case "portfolio":
      return {
        productType: "Portfolio Website",
        purpose: "Highlight selected work and convert visitors into inquiries.",
        targetAudience: "Potential clients, recruiters, or collaborators.",
      };
    case "saas_webapp":
      return {
        productType: "Web Application / Platform",
        purpose: "Give users a structured workspace to sign in and complete core workflows.",
        targetAudience: "Registered users or teams using the product regularly.",
      };
    case "service_booking":
      return {
        productType: "Service & Booking Website",
        purpose: "Explain services clearly and help clients book or request an appointment.",
        targetAudience: "Prospective clients looking to schedule or inquire.",
      };
    case "landing_page":
      return {
        productType: "Landing Page",
        purpose: "Communicate one clear offer and drive a focused visitor action.",
        targetAudience: "First-time visitors arriving from search or campaigns.",
      };
    default: {
      const cleaned = idea.trim();
      return {
        productType: "Custom Website / Digital Product",
        purpose:
          cleaned.length > 0
            ? "Clarify the core goal described in your initial idea before scoping."
            : "Define the product's main purpose and user journey.",
        targetAudience: "To be confirmed with the client.",
      };
    }
  }
}

function extractKnownRequirements(idea: string): string[] {
  const checks: Array<[RegExp, string]> = [
    [/\bhome(?:\s+page)?\b/i, "Homepage mentioned in initial idea"],
    [/\bmenu\b/i, "Menu section mentioned"],
    [/\b(?:photo\s+gallery|gallery|photos)\b/i, "Photo gallery or visual showcase mentioned"],
    [/\b(?:cart|checkout|buy online|sell online|e-?commerce|store)\b/i, "Online store / product selling mentioned"],
    [/\b(?:whatsapp)\b/i, "WhatsApp inquiry or ordering mentioned"],
    [/\b(?:login|sign in|account|members?)\b/i, "User accounts or login mentioned"],
    [/\b(?:booking|appointment|schedule)\b/i, "Booking or appointment scheduling mentioned"],
    [/\b(?:contact(?:\s+form)?|inquiry)\b/i, "Contact or inquiry section mentioned"],
    [/\b(?:mobile|responsive)\b/i, "Mobile-friendly experience mentioned"],
    [/\b(?:minimal|clean|modern|luxury|bold|dark)\b/i, "Visual style preference mentioned"],
    [/\$\s?[\d,]+|\b\d{3,}\s?(?:usd|inr|eur|gbp)?\b/i, "Budget indicator mentioned in idea"],
    [/\b(?:by|before|deadline)\s+[a-z]+\s+\d{1,2}\b|\b\d+\s+(?:weeks?|days?|months?)\b/i, "Timeline or deadline mentioned"],
  ];

  const hits: string[] = [];
  for (const [pattern, label] of checks) {
    if (pattern.test(idea)) hits.push(label);
  }
  return hits;
}

function buildDomainQuestions(
  domain: DiscoveredSummary["detectedDomain"],
  idea: string,
): DiscoveryQuestion[] {
  const lower = idea.toLowerCase();
  const questions: DiscoveryQuestion[] = [];

  if (domain === "ecommerce") {
    questions.push(
      {
        id: "ecom-catalog-size",
        section: "Your Store",
        prompt: "Roughly how many products will you launch with?",
        helperText: "This helps us design the right navigation and browsing layout.",
        example: "For example, 25 shirts and jackets across 3 collections.",
        type: "single_choice",
        options: ["Under 20 products", "20–100 products", "100–500 products", "500+ products"],
        required: true,
        category: "deliverable",
      },
      {
        id: "ecom-selling-mode",
        section: "Your Store",
        prompt: "How should customers place an order?",
        helperText: "Choose what matches how you plan to run orders at launch.",
        type: "single_choice",
        options: [
          "Full online checkout & payment",
          "Enquiry or WhatsApp ordering only",
          "Not decided yet",
        ],
        required: true,
        category: "payment",
      },
      {
        id: "ecom-payment-methods",
        section: "Payments",
        prompt: "Which payment options do your customers expect?",
        helperText: "You can select more than one option.",
        type: "multiple_choice",
        options: ["Cards (Stripe / Razorpay)", "UPI / Bank transfer", "Cash on delivery", "PayPal"],
        required: false,
        category: "payment",
        condition: {
          questionId: "ecom-selling-mode",
          equalsAny: ["Full online checkout & payment"],
        },
      },
      {
        id: "ecom-features",
        section: "Customer Experience",
        prompt: "Which shopping features do you need in the first version?",
        helperText: "Pick the essentials so launch stays focused and affordable.",
        type: "multiple_choice",
        options: [
          "Product categories & filters",
          "Size / color variants",
          "Customer accounts & order history",
          "Photo gallery / lookbook",
          "Discount codes",
          "Contact form",
        ],
        required: true,
        category: "feature",
      },
      {
        id: "ecom-accounts-needed",
        section: "Customer Experience",
        prompt: "Do customers need to create an account before buying?",
        helperText: "Guest checkout usually converts faster for new clothing brands.",
        type: "single_choice",
        options: ["Allow guest checkout", "Require customer accounts", "Not sure yet"],
        required: false,
        category: "authentication",
      },
    );
  } else if (domain === "food_hospitality") {
    questions.push(
      {
        id: "food-pages",
        section: "Website Sections",
        prompt: "Which sections should visitors see on your website?",
        helperText: "Select everything you want included in the first version.",
        type: "multiple_choice",
        options: [
          "Homepage",
          "Menu",
          "Photo gallery",
          "Location & opening hours",
          "Contact form",
          "About our story",
        ],
        required: true,
        category: "page",
      },
      {
        id: "food-ordering",
        section: "Orders & Inquiries",
        prompt: "How would you like customers to order or reach out?",
        helperText: "We'll design clear buttons around your preferred workflow.",
        type: "single_choice",
        options: [
          "WhatsApp ordering",
          "Browse menu & visit in person",
          "Online checkout",
          "Contact / catering inquiry form",
        ],
        required: true,
        category: "integration",
      },
      {
        id: "food-menu-updates",
        section: "Updates",
        prompt: "How often do your menu items or prices change?",
        helperText: "Helps us decide whether you need an easy self-editing menu.",
        type: "single_choice",
        options: ["Rarely (a few times a year)", "Seasonally", "Weekly or daily"],
        required: false,
        category: "feature",
      },
    );
  } else if (domain === "portfolio") {
    questions.push(
      {
        id: "port-work-type",
        section: "Showcase",
        prompt: "What kind of work are you showcasing?",
        helperText: "This shapes the gallery layout and project detail pages.",
        example: "For example, brand identity case studies, photography sets, or UI designs.",
        type: "multiple_choice",
        options: ["Case studies with text", "Photo gallery", "Video reels", "Downloadable resume"],
        required: true,
        category: "page",
      },
      {
        id: "port-action",
        section: "Visitor Goal",
        prompt: "What should visitors do after exploring your work?",
        helperText: "We'll highlight this as the main call to action.",
        type: "single_choice",
        options: ["Send a message via contact form", "Book an intro call", "Email directly", "WhatsApp message"],
        required: true,
        category: "feature",
      },
    );
  } else if (domain === "saas_webapp") {
    questions.push(
      {
        id: "saas-users",
        section: "Users & Access",
        prompt: "Who will sign in to use this platform?",
        helperText: "Knowing your user roles helps define permissions early.",
        type: "single_choice",
        options: ["Individual customers", "Teams / businesses with roles", "Internal staff only", "Not decided yet"],
        required: true,
        category: "authentication",
      },
      {
        id: "saas-auth",
        section: "Users & Access",
        prompt: "How should users sign in?",
        helperText: "Simple email and password is the fastest starting point.",
        type: "single_choice",
        options: ["Email and password", "Google sign-in", "Magic email link", "Both email & Google"],
        required: true,
        category: "authentication",
      },
      {
        id: "saas-billing",
        section: "Core Workflows",
        prompt: "Will you charge users through the platform in version 1?",
        helperText: "Subscriptions and one-time payments affect scope and timeline.",
        type: "single_choice",
        options: ["Yes, subscriptions", "Yes, one-time payments", "No payments in version 1", "Not decided yet"],
        required: true,
        category: "payment",
      },
    );
  } else if (domain === "service_booking") {
    questions.push(
      {
        id: "svc-booking-method",
        section: "Appointments",
        prompt: "How should clients book your services?",
        helperText: "Choose what feels easiest for your team to manage.",
        type: "single_choice",
        options: ["Online calendar & instant booking", "Inquiry / contact form", "WhatsApp message", "Phone call only"],
        required: true,
        category: "feature",
      },
      {
        id: "svc-sections",
        section: "Website Sections",
        prompt: "Which pages or sections do you need?",
        helperText: "Pick everything needed to build trust with new clients.",
        type: "multiple_choice",
        options: ["Homepage", "Services list", "Photo gallery", "Testimonials", "Contact form", "FAQ"],
        required: true,
        category: "page",
      },
    );
  } else {
    questions.push(
      {
        id: "gen-goal",
        section: "Project Goals",
        prompt: "What is the single most important thing this website should accomplish?",
        helperText: "Describe success in plain words.",
        example: "For example: generate 10 qualified inquiries per week, or let visitors explore our catalog.",
        type: "text",
        required: true,
        category: "deliverable",
      },
      {
        id: "gen-pages",
        section: "Website Sections",
        prompt: "Which sections should we include in the first version?",
        helperText: "Select all sections that apply.",
        type: "multiple_choice",
        options: ["Homepage", "Product catalogue", "Photo gallery", "About section", "Contact form", "WhatsApp ordering"],
        required: true,
        category: "page",
      },
    );
  }

  // Only ask design/content/timeline/budget if not explicitly closed.
  if (!/\b(minimal|modern|bold|luxury|warm|playful)\b/.test(lower)) {
    questions.push({
      id: "shared-style",
      section: "Look & Feel",
      prompt: "Which visual style fits your brand best?",
      helperText: "This helps shape the initial concept preview.",
      type: "single_choice",
      options: [
        "Clean & minimal",
        "Warm & welcoming",
        "Bold & modern",
        "Classic & refined",
      ],
      required: false,
      category: "design_preference",
    });
  } else {
    questions.push({
      id: "shared-style-confirm",
      section: "Look & Feel",
      prompt: "Any brand colors, fonts, or reference websites you love?",
      helperText: "Optional — share links or describe the vibe you want to keep.",
      example: "For example: soft neutral backgrounds with one dark accent color.",
      type: "text",
      required: false,
      category: "design_preference",
    });
  }

  questions.push(
    {
      id: "shared-content",
      section: "Content & Assets",
      prompt: "Who will provide the final photos and written text?",
      helperText: "Clear ownership keeps launch on schedule.",
      type: "single_choice",
      options: ["Client will provide", "Development team to create", "Shared responsibility", "Not decided yet"],
      required: true,
      category: "content_responsibility",
    },
    {
      id: "shared-timeline",
      section: "Timeline & Budget",
      prompt: "When would you ideally like to launch?",
      helperText: "A target window helps prioritize version 1 features.",
      type: "single_choice",
      options: ["Within 2–4 weeks", "1–2 months", "3+ months", "Flexible / no fixed date"],
      required: true,
      category: "deadline",
    },
    {
      id: "shared-budget",
      section: "Timeline & Budget",
      prompt: "Do you have a comfortable budget range in mind?",
      helperText: "Optional — sharing a range avoids proposing unrealistic scope.",
      type: "single_choice",
      options: ["Under $1,000", "$1,000 – $3,000", "$3,000 – $7,500", "$7,500+", "Prefer to discuss"],
      required: false,
      category: "budget",
    },
    {
      id: "shared-extra",
      section: "Anything Else",
      prompt: "Is there anything else important we should know before designing your concept?",
      helperText: "Mention must-have details, things to avoid, or inspiration.",
      example: "For example: we do not need online payments yet, only inquiries.",
      type: "text",
      required: false,
      category: "other",
    },
  );

  return questions;
}

export function generateDiscoveryPlan(idea: string): {
  summary: DiscoveredSummary;
  questions: DiscoveryQuestion[];
} {
  const detectedDomain = detectDomain(idea);
  const meta = domainMetadata(detectedDomain, idea);
  const knownRequirements = extractKnownRequirements(idea);
  const assumptionsToAvoid = [
    "Final brand copy, photography, and pricing are not assumed until provided.",
    "Payment processing and user accounts are excluded unless explicitly confirmed.",
    "Any timeline or budget not stated in writing remains open for clarification.",
  ];

  return {
    summary: {
      detectedDomain,
      productType: meta.productType,
      purpose: meta.purpose,
      targetAudience: meta.targetAudience,
      knownRequirements,
      assumptionsToAvoid,
    },
    questions: buildDomainQuestions(detectedDomain, idea),
  };
}

export function isQuestionVisible(
  question: DiscoveryQuestion,
  answers: Record<string, DiscoveryAnswer>,
): boolean {
  if (!question.condition) return true;
  const dependency = answers[question.condition.questionId];
  if (!dependency) return false;
  const values = [
    ...(dependency.selectedOptions ?? []),
    ...(dependency.textValue ? [dependency.textValue] : []),
  ];
  return question.condition.equalsAny.some((expected) =>
    values.includes(expected),
  );
}

export function formatAnswerValue(answer: DiscoveryAnswer | undefined): string {
  if (!answer) return "";
  const parts: string[] = [];
  if (answer.selectedOptions?.length) {
    parts.push(answer.selectedOptions.join(", "));
  }
  if (answer.textValue?.trim()) {
    parts.push(answer.textValue.trim());
  }
  return parts.join(" — ").trim();
}

export function deriveDiscoveryStatus(
  currentStatus: DiscoveryStatus,
  questions: DiscoveryQuestion[],
  answers: Record<string, DiscoveryAnswer>,
): DiscoveryStatus {
  const visible = questions.filter((q) => isQuestionVisible(q, answers));
  const answeredVisible = visible.filter((q) =>
    Boolean(formatAnswerValue(answers[q.id])),
  );
  const requiredVisible = visible.filter((q) => q.required);
  const answeredRequired = requiredVisible.filter((q) =>
    Boolean(formatAnswerValue(answers[q.id])),
  );

  if (
    requiredVisible.length > 0 &&
    answeredRequired.length === requiredVisible.length
  ) {
    return "completed";
  }
  if (answeredVisible.length > 0) {
    return "partially_answered";
  }
  return currentStatus === "shared" ? "shared" : "draft";
}

function statementFromAnswer(
  question: DiscoveryQuestion,
  answerText: string,
): string {
  if (question.category === "deadline") {
    return `Deadline: ${answerText}`;
  }
  if (question.category === "budget") {
    return `Budget: ${answerText}`;
  }
  if (question.category === "content_responsibility") {
    return `Content responsibility: ${answerText}`;
  }
  if (question.category === "design_preference") {
    return `Design preference: ${answerText}`;
  }
  return `${question.prompt} → ${answerText}`;
}

export function analyzeDiscoveryResponses(
  initialIdea: string,
  questions: DiscoveryQuestion[],
  answers: Record<string, DiscoveryAnswer>,
): DiscoveryResponseAnalysis {
  const visible = questions.filter((q) => isQuestionVisible(q, answers));
  const confirmed: DiscoveryResponseAnalysis["confirmed"] = [];
  const unansweredRequired: DiscoveryQuestion[] = [];
  const unansweredOptional: DiscoveryQuestion[] = [];
  const missingDetails: string[] = [];
  const conflicts: DiscoveryResponseAnalysis["conflicts"] = [];
  const assumptions: string[] = [];

  for (const question of visible) {
    const answer = answers[question.id];
    const value = formatAnswerValue(answer);
    if (!value) {
      if (question.required) {
        unansweredRequired.push(question);
        missingDetails.push(question.prompt);
      } else {
        unansweredOptional.push(question);
      }
      continue;
    }

    if (/\bnot (?:decided|sure) yet\b|\bprefer to discuss\b/i.test(value)) {
      assumptions.push(`"${question.prompt}" is still open (${value}).`);
      missingDetails.push(question.prompt);
      continue;
    }

    confirmed.push({
      questionId: question.id,
      prompt: question.prompt,
      category: question.category,
      answerText: value,
      statement: statementFromAnswer(question, value),
      answeredAt: answer.answeredAt,
    });
  }

  // Detect obvious client contradictions honestly without auto-resolving them.
  const allAnswerText = confirmed.map((c) => c.answerText.toLowerCase()).join(" | ");
  const hasGuestOnly = allAnswerText.includes("allow guest checkout");
  const hasAccountsFeature = allAnswerText.includes("customer accounts");
  if (hasGuestOnly && hasAccountsFeature) {
    conflicts.push({
      title: "Guest checkout vs. customer accounts",
      detail:
        "The client selected both guest checkout and customer accounts. Confirm whether accounts are optional for order history.",
      questionIds: ["ecom-accounts-needed", "ecom-features"],
    });
  }

  if (unansweredRequired.length === 0 && !confirmed.some((c) => c.category === "budget")) {
    assumptions.push("No budget range has been confirmed yet.");
  }

  const lines: string[] = [initialIdea.trim()];
  for (const item of confirmed) {
    const val = item.answerText.toLowerCase();
    if (item.category === "page" || item.category === "feature") {
      lines.push(`I need ${item.answerText}.`);
    } else if (item.category === "integration" && val.includes("whatsapp")) {
      lines.push("I need WhatsApp ordering.");
    } else if (item.category === "payment" && val.includes("not decided")) {
      lines.push("Maybe add online payment later.");
    } else if (item.category === "design_preference") {
      lines.push(`Please keep the design ${item.answerText}.`);
    } else if (item.category === "content_responsibility") {
      lines.push(`Content responsibility: ${item.answerText}.`);
    } else if (item.category === "deadline") {
      lines.push(`Target deadline: ${item.answerText}.`);
    } else if (item.category === "budget") {
      lines.push(`Budget is ${item.answerText}.`);
    } else if (item.answerText) {
      lines.push(`${item.answerText}.`);
    }
  }

  return {
    confirmed,
    unansweredRequired,
    unansweredOptional,
    missingDetails,
    conflicts,
    assumptions,
    synthesizedBrief: lines.filter(Boolean).join(" "),
  };
}

export function createEmptyCustomQuestion(): DiscoveryQuestion {
  return {
    id: uid("custom"),
    section: "Custom Question",
    prompt: "",
    helperText: "Optional context to help your client answer clearly.",
    type: "text",
    required: false,
    category: "feature",
  };
}
