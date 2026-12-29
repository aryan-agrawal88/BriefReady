import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createShare,
  listShares,
  revokeShare,
  type ShareCreateResponse,
} from "../../shared/api/sharing";
import { Badge, Button } from "../../shared/ui";
import { parseAuthError } from "../auth/authErrors";

interface ShareProjectPanelProps {
  projectId: string;
}

export function ShareProjectPanel({ projectId }: ShareProjectPanelProps) {
  const queryClient = useQueryClient();
  const [createdShare, setCreatedShare] = useState<ShareCreateResponse | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sharesQuery = useQuery({
    queryKey: ["shares"],
    queryFn: () => listShares(1),
  });

  const projectShares = (sharesQuery.data?.results ?? []).filter(
    (share) => share.projectId === projectId,
  );

  const createMutation = useMutation({
    mutationFn: () => createShare({ projectId }),
    onSuccess: (data) => {
      setCreatedShare(data);
      setCopied(false);
      setErrorMessage(null);
      void queryClient.invalidateQueries({ queryKey: ["shares"] });
    },
    onError: (error) => {
      setErrorMessage(
        parseAuthError(error, "Unable to create share link.").formError ??
          "Unable to create share link.",
      );
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (shareId: string) => revokeShare(shareId),
    onSuccess: (revoked) => {
      setErrorMessage(null);
      setCreatedShare((current) =>
        current && current.share.id === revoked.id ? null : current,
      );
      void queryClient.invalidateQueries({ queryKey: ["shares"] });
    },
    onError: (error) => {
      setErrorMessage(
        parseAuthError(error, "Unable to revoke share link.").formError ??
          "Unable to revoke share link.",
      );
    },
  });

  const appShareUrl = createdShare
    ? `${window.location.origin}/shared/${createdShare.token}`
    : "";

  const handleCopy = async () => {
    if (!appShareUrl) return;
    try {
      await navigator.clipboard.writeText(appShareUrl);
      setCopied(true);
    } catch {
      setErrorMessage("Copy failed. Select and copy the share link manually.");
    }
  };

  return (
    <div className="br-share-panel" aria-label="Project sharing controls">
      <div className="br-project-card__top">
        <span className="br-eyebrow">READ-ONLY SHARE LINKS</span>
        <Button
          size="sm"
          variant="secondary"
          disabled={createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          {createMutation.isPending ? "Creating…" : "Create share link"}
        </Button>
      </div>

      {errorMessage && (
        <p className="inline-error" role="alert">
          {errorMessage}
        </p>
      )}

      {createdShare && (
        <div className="br-share-created" role="status" aria-live="polite">
          <p>
            <strong>Copy this link now.</strong> For security, the raw token is
            only shown once — BriefReady stores only its SHA-256 digest.
          </p>
          <div className="br-share-url-row">
            <input
              type="text"
              readOnly
              aria-label="Generated share link"
              value={appShareUrl}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button size="sm" variant="primary" onClick={handleCopy}>
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
        </div>
      )}

      {sharesQuery.isLoading ? (
        <p className="br-readiness-note">Loading share links…</p>
      ) : projectShares.length === 0 ? (
        <p className="br-readiness-note">
          No share links created for this project yet.
        </p>
      ) : (
        <div className="br-share-list">
          {projectShares.map((share) => {
            const isRevoked = Boolean(share.revokedAt);
            const isExpired =
              share.expiresAt !== null &&
              new Date(share.expiresAt).getTime() <= Date.now();
            return (
              <div className="br-share-item" key={share.id}>
                <div>
                  <Badge
                    tone={isRevoked || isExpired ? "missing" : "confirmed"}
                  >
                    {isRevoked ? "Revoked" : isExpired ? "Expired" : "Active"}
                  </Badge>{" "}
                  <span className="br-readiness-note">
                    {share.permission} ·{" "}
                    {new Date(share.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {!isRevoked && !isExpired && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={revokeMutation.isPending}
                    onClick={() => revokeMutation.mutate(share.id)}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            );
          })}
          {sharesQuery.data &&
            sharesQuery.data.count > sharesQuery.data.results.length && (
              <p className="br-readiness-note">
                Showing {sharesQuery.data.results.length} of{" "}
                {sharesQuery.data.count} total share records.
              </p>
            )}
        </div>
      )}
    </div>
  );
}
