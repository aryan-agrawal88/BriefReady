import { useState, type FormEvent } from "react";
import { Badge, Button, Card } from "../../shared/ui";
import { useRouter } from "../auth";
import { useDiscoveryStore } from "./discoveryStore";

const EXAMPLE_IDEAS = [
  {
    name: "Aura Threads Clothing Store",
    idea: "I want to build an e-commerce website for my clothing brand with clean lookbook photos and mobile-friendly shopping.",
  },
  {
    name: "Golden Crumb Bakery",
    idea: "I need a website for my bakery with a home page, menu, photo gallery, and WhatsApp ordering.",
  },
  {
    name: "Studio Mira Portfolio",
    idea: "I am a brand designer and need a minimal portfolio website to showcase case studies and collect inquiries.",
  },
  {
    name: "Glow Skin Clinic",
    idea: "I want a modern booking website for my skincare clinic so clients can browse treatments and schedule appointments.",
  },
];

export function StartProjectPage() {
  const { navigate } = useRouter();
  const createProject = useDiscoveryStore((state) => state.createProject);

  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [idea, setIdea] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!idea.trim()) {
      setError("Describe the client's idea in a sentence or two to generate questions.");
      return;
    }

    const derivedName =
      name.trim() ||
      idea
        .trim()
        .split(/\s+/)
        .slice(0, 4)
        .join(" ")
        .replace(/[.,!?]+$/, "");

    createProject({
      name: derivedName || "New Client Project",
      clientName: clientName.trim() || undefined,
      initialIdea: idea.trim(),
    });
    navigate("/discovery");
  };

  return (
    <main className="br-page br-page--narrow">
      <div className="disc-start-header">
        <Badge tone="accent">Stage 1 · Start a Project</Badge>
        <h1>Tell us what your client wants to build.</h1>
        <p>
          Describe the idea in plain language. BriefReady will identify the
          project type, spot what you already know, and draft a friendly
          questionnaire you can review and share with your client.
        </p>
      </div>

      <Card className="disc-start-card">
        <form className="br-project-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}

          <div className="disc-row-2">
            <div className="auth-field">
              <label className="auth-field__label" htmlFor="disc-project-name">
                Project name
              </label>
              <input
                id="disc-project-name"
                className="auth-input"
                type="text"
                maxLength={120}
                placeholder="e.g. Aura Threads Online Store"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="disc-client-name">
                Client name (optional)
              </label>
              <input
                id="disc-client-name"
                className="auth-input"
                type="text"
                maxLength={100}
                placeholder="e.g. Priya Sharma"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
              />
            </div>
          </div>

          <div className="auth-field">
            <label className="auth-field__label" htmlFor="disc-initial-idea">
              Client’s initial idea
            </label>
            <textarea
              id="disc-initial-idea"
              className="br-textarea disc-idea-input"
              placeholder="For example: I want to build an e-commerce website for my clothing brand..."
              value={idea}
              onChange={(event) => {
                setIdea(event.target.value);
                if (error) setError(null);
              }}
              required
            />
          </div>

          <div className="disc-examples" aria-label="Example project ideas">
            <span className="disc-examples__label">Try an example:</span>
            {EXAMPLE_IDEAS.map((example) => (
              <button
                key={example.name}
                type="button"
                className="sample-chip"
                onClick={() => {
                  setName(example.name);
                  setIdea(example.idea);
                  setError(null);
                }}
              >
                {example.name}
              </button>
            ))}
          </div>

          <div className="disc-start-footer">
            <span className="br-readiness-note">
              Saved locally in your browser first — nothing is sent externally.
            </span>
            <Button type="submit" size="lg" variant="primary">
              Generate smart questionnaire →
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
