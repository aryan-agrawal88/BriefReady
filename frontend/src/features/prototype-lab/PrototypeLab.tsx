import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Requirement } from "../../shared/contracts";
import {
  createProjectShare,
  revokeProjectShare,
  savePrototypeConfiguration,
} from "../../shared/api/prototypes";
import { InkRevealTransition } from "./InkRevealTransition";
import {
  createPrototypeHtml,
  mapConfirmedRequirements,
  selectPrototypeTemplate,
} from "./engine/generatePrototype";
import { PROTOTYPE_TEMPLATES } from "./engine/registry";
import type { MappedPrototypeComponent, PrototypeTemplateId } from "./engine/types";
import "./prototype-lab.css";

type PreviewDevice = "desktop" | "tablet" | "mobile";

interface PrototypeLabProps {
  requirements: readonly Requirement[];
  sourceText: string;
  selectedRequirementId: string | null;
  onSelectRequirement: (requirementId: string | null) => void;
  projectId?: string;
}

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : "The action failed unexpectedly.";
}

function isPrototypeTemplateId(value: string): value is PrototypeTemplateId {
  return PROTOTYPE_TEMPLATES.some((template) => template.id === value);
}

export function PrototypeLab({
  requirements,
  sourceText,
  selectedRequirementId,
  onSelectRequirement,
  projectId,
}: PrototypeLabProps) {
  const mappedComponents = useMemo(
    () => mapConfirmedRequirements(requirements, sourceText),
    [requirements, sourceText],
  );
  const confirmedRequirements = useMemo(
    () =>
      requirements.filter(
        (requirement) => requirement.status === "confirmed",
      ),
    [requirements],
  );
  const [templateId, setTemplateId] = useState<PrototypeTemplateId | null>(null);
  const template = selectPrototypeTemplate(
    confirmedRequirements,
    sourceText,
    templateId ?? undefined,
  );
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(
    mappedComponents[0]?.definition.id ?? null,
  );
  const [previewHtml, setPreviewHtml] = useState("");
  const [generatedTemplateId, setGeneratedTemplateId] =
    useState<PrototypeTemplateId | null>(null);
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [isRevealing, setIsRevealing] = useState(false);
  const [frameVersion, setFrameVersion] = useState(0);
  const [actionError, setActionError] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [shareId, setShareId] = useState("");
  const selectedComponent =
    mappedComponents.find(
      (component) => component.definition.id === selectedComponentId,
    ) ?? mappedComponents[0] ?? null;
  const previewRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const finishReveal = useCallback(() => setIsRevealing(false), []);
  const inspectGeneratedComponent = useCallback(() => {
    const componentId = selectedComponent?.definition.id;
    if (!componentId) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: "briefready:inspect", componentId },
      "*",
    );
  }, [selectedComponent?.definition.id]);

  useEffect(() => {
    inspectGeneratedComponent();
  }, [frameVersion, inspectGeneratedComponent]);

  const unresolvedCount = requirements.filter(
    (requirement) =>
      requirement.status === "unclear" || requirement.status === "missing",
  ).length;

  const selectComponent = (component: MappedPrototypeComponent) => {
    setSelectedComponentId(component.definition.id);
    onSelectRequirement(component.requirementIds[0] ?? null);
  };

  const generatePreview = () => {
    setActionError("");
    try {
      const html = createPrototypeHtml(mappedComponents, template);
      setPreviewHtml(html);
      setGeneratedTemplateId(template.id);
      setFrameVersion((version) => version + 1);
      setIsRevealing(true);
    } catch (error) {
      setActionError(`Preview generation failed: ${messageFromError(error)}`);
    }
  };

  const exportHtml = () => {
    if (!previewHtml) return;
    const blob = new Blob([previewHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "briefready-prototype.html";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const toggleFullscreen = async () => {
    setActionError("");
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await previewRef.current?.requestFullscreen();
      }
    } catch (error) {
      setActionError(`Fullscreen could not be changed: ${messageFromError(error)}`);
    }
  };

  const createShare = async () => {
    if (!projectId || !previewHtml) return;
    setActionError("");
    try {
      await savePrototypeConfiguration(projectId, {
        templateId: template.id,
        componentIds: mappedComponents.map(({ definition }) => definition.id),
        requirementIds: mappedComponents.flatMap(
          ({ requirementIds }) => requirementIds,
        ),
      });
      const result = await createProjectShare(projectId);
      setShareId(result.share.id);
      setShareUrl(result.url);
    } catch (error) {
      setActionError(`Could not create an authorized share link: ${messageFromError(error)}`);
    }
  };

  const revokeShare = async () => {
    if (!shareId) return;
    setActionError("");
    try {
      await revokeProjectShare(shareId);
      setShareId("");
      setShareUrl("");
    } catch (error) {
      setActionError(`Could not revoke the share link: ${messageFromError(error)}`);
    }
  };

  const copyShareUrl = async () => {
    if (!shareUrl) return;
    setActionError("");
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch (error) {
      setActionError(`Could not copy the share URL: ${messageFromError(error)}`);
    }
  };

  const resetPreview = () => {
    setPreviewHtml("");
    setGeneratedTemplateId(null);
    setActionError("");
  };

  return (
    <section className="prototype-lab" aria-labelledby="prototype-title">
      <header className="prototype-lab__header">
        <div>
          <p className="eyebrow">04 / PROTOTYPE LAB</p>
          <h2 id="prototype-title">A preview built from confirmed requirements</h2>
          <p>
            Every included section links back to a confirmed requirement. Unclear
            and missing items stay out.
          </p>
        </div>
        <span className="prototype-lab__unresolved" role="status">
          {unresolvedCount} unresolved {unresolvedCount === 1 ? "item" : "items"}
        </span>
      </header>

      <div className="prototype-lab__settings">
        <label>
          Sample template palette
          <select
            value={templateId ?? template.id}
            onChange={(event) => {
              const value = event.target.value;
              if (isPrototypeTemplateId(value)) setTemplateId(value);
            }}
          >
            {PROTOTYPE_TEMPLATES.map((item) => (
              <option value={item.id} key={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <span>{template.note}</span>
        <div className="prototype-lab__actions">
          <button
            className="button button--primary"
            type="button"
            onClick={generatePreview}
            disabled={!mappedComponents.length || isRevealing}
          >
            {previewHtml ? "Regenerate preview" : "Generate preview"}
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={exportHtml}
            disabled={!previewHtml}
          >
            Export standalone HTML
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={resetPreview}
            disabled={!previewHtml}
          >
            Reset preview
          </button>
          {projectId ? (
            shareUrl ? (
              <>
                <button className="button button--quiet" type="button" onClick={copyShareUrl}>
                  Copy share link
                </button>
                <button className="button button--quiet" type="button" onClick={revokeShare}>
                  Revoke link
                </button>
              </>
            ) : (
              <button
                className="button button--quiet"
                type="button"
                onClick={createShare}
                disabled={!previewHtml}
                title="Requires an authenticated, saved project."
              >
                Save &amp; create share link
              </button>
            )
          ) : (
            <span className="prototype-lab__share-note">
              Share links require an authenticated, saved project.
            </span>
          )}
        </div>
      </div>

      {actionError && (
        <p className="inline-error" role="alert">
          {actionError}
        </p>
      )}
      {shareUrl && (
        <p className="prototype-lab__share-result" role="status">
          Share link created:{" "}
          <a href={shareUrl} target="_blank" rel="noopener noreferrer">
            {shareUrl}
          </a>
        </p>
      )}

      {!mappedComponents.length ? (
        <div className="prototype-lab__empty">
          <span aria-hidden="true">◇</span>
          <h3>No confirmed preview components yet</h3>
          <p>
            Confirm a requirement for a supported page or feature to include it
            here. Nothing is added based on convention alone.
          </p>
        </div>
      ) : (
        <div className="prototype-lab__workspace">
          <aside className="prototype-lab__sidebar" aria-label="Generated components and evidence">
            <div className="prototype-lab__component-list">
              <p className="eyebrow">GENERATED COMPONENTS</p>
              {mappedComponents.map((component) => (
                <button
                  type="button"
                  className={`prototype-component${component.definition.id === selectedComponent?.definition.id ? " is-selected" : ""}`}
                  key={component.definition.id}
                  onClick={() => selectComponent(component)}
                >
                  <span>{component.definition.label}</span>
                  <small>{component.requirements.length} confirmed source{component.requirements.length === 1 ? "" : "s"}</small>
                </button>
              ))}
            </div>
            {selectedComponent && (
              <div className="prototype-lab__evidence">
                <p className="eyebrow">EVIDENCE INSPECTOR</p>
                {selectedComponent.requirements.map((requirement) => (
                  <article key={requirement.id}>
                    <span className="prototype-lab__requirement-id">
                      Requirement {requirement.id}
                    </span>
                    <h3>{requirement.statement}</h3>
                    {requirement.evidence.map((evidence) => (
                      <blockquote key={evidence.id}>
                        “{evidence.quotation}”
                        <cite>{evidence.sourceLabel} · {evidence.id}</cite>
                      </blockquote>
                    ))}
                    <button
                      type="button"
                      className="prototype-lab__locate"
                      onClick={() => onSelectRequirement(requirement.id)}
                      aria-pressed={selectedRequirementId === requirement.id}
                    >
                      {selectedRequirementId === requirement.id
                        ? "Located in evidence review"
                        : "Locate requirement"}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </aside>

          <div className="prototype-lab__preview-column">
            <div className="prototype-preview__toolbar">
              <div className="prototype-preview__devices" aria-label="Preview device">
                {(["desktop", "tablet", "mobile"] as const).map((size) => (
                  <button
                    className={device === size ? "is-active" : ""}
                    key={size}
                    type="button"
                    aria-pressed={device === size}
                    onClick={() => setDevice(size)}
                  >
                    {size[0].toUpperCase() + size.slice(1)}
                  </button>
                ))}
              </div>
              <button
                className="button button--quiet"
                type="button"
                onClick={() => setFrameVersion((version) => version + 1)}
                disabled={!previewHtml}
              >
                Refresh
              </button>
              <button
                className="button button--quiet"
                type="button"
                onClick={toggleFullscreen}
                disabled={!previewHtml}
              >
                Fullscreen
              </button>
            </div>
            <div className="prototype-preview__surface" ref={previewRef}>
              {previewHtml ? (
                <div className={`prototype-preview__device prototype-preview__device--${device}`}>
                  <iframe
                    key={frameVersion}
                    ref={iframeRef}
                    title="Generated website prototype"
                    srcDoc={previewHtml}
                    sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                    referrerPolicy="no-referrer"
                    onLoad={inspectGeneratedComponent}
                  />
                </div>
              ) : (
                <div className="prototype-preview__empty">
                  <span aria-hidden="true">✳</span>
                  <h3>Ready when the evidence is</h3>
                  <p>
                    Generate a preview to see the confirmed components in an
                    isolated, responsive frame.
                  </p>
                </div>
              )}
              <InkRevealTransition
                active={isRevealing}
                duration={0.85}
                intensity={1}
                origin="50% 50%"
                onComplete={finishReveal}
              />
            </div>
            {generatedTemplateId && generatedTemplateId !== template.id && (
              <p className="prototype-preview__stale">
                Template changed. Regenerate to apply the selected sample palette.
              </p>
            )}
          </div>
        </div>
      )}
      <p className="prototype-lab__disclaimer">
        Sample copy, image placeholders, palette, and any form response are
        demonstrations—not client-provided content or production services.
      </p>
    </section>
  );
}
