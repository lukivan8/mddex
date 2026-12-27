import { DiscordIcon } from "../../components/DiscordIcon";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@heroui/react";
import { ArrowLeft, Copy, Pencil } from "lucide-react";
import { BuildVariants } from "../builds/components/BuildVariants";
import { variantNumeral } from "../builds/build.variants";
import { communityRequest, CommunityRequestError } from "./community.browser";
import {
  CommunityEmailConfirmation,
  readCommunityProfile,
} from "./CommunityEmailConfirmation";
import type { AnyBuild, CommunityGame, CommunityPost } from "./community.game";
import { DescriptionContent } from "./RichDescription";
import { CommunityVideos } from "./CommunityVideos";

export function CommunityBuildPage<B extends AnyBuild, C>({
  community,
  buildId,
}: {
  community: CommunityGame<B, C>;
  buildId: string;
}) {
  const { pages, query, schemas, useCatalog, Equipment, Summary } = community;
  const catalog = useCatalog();
  const [variantId, setVariantId] = useState<string>();
  const [post, setPost] = useState<CommunityPost<B>>();
  const [error, setError] = useState("");
  const [copying, setCopying] = useState(false);
  const [checkingEdit, setCheckingEdit] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    setPost(undefined);
    setVariantId(undefined);
    setError("");
    void communityRequest(`/${buildId}${query}`)
      .then((data) => {
        if (active) setPost(schemas.stored.parse(data));
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Could not load build",
          );
      });
    return () => {
      active = false;
    };
  }, [buildId, attempt, query, schemas]);
  const openEditor = async () => {
    if (checkingEdit) return;
    setCheckingEdit(true);
    setError("");
    try {
      await communityRequest(`/${buildId}/edit${query}`);
      await navigate({ to: pages.edit, params: { buildId } });
    } catch (cause) {
      if (cause instanceof CommunityRequestError && cause.status === 401) {
        setConfirmationEmail(readCommunityProfile()?.email ?? "");
        setConfirmationOpen(true);
      } else {
        setError(
          cause instanceof Error ? cause.message : "Could not open the editor.",
        );
      }
    } finally {
      setCheckingEdit(false);
    }
  };
  const openBuilder = async () => {
    if (!post || copying) return;
    setCopying(true);
    setError("");
    try {
      await community.saveCopy(post.build, post.name);
      await navigate({ to: pages.builder, search: {} });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save a local copy. Check browser storage.",
      );
    } finally {
      setCopying(false);
    }
  };
  if (!post)
    return (
      <div className="community-detail">
        <Link to={pages.gallery} className="community-back">
          <ArrowLeft size={15} />
          Community builds
        </Link>
        <div className="community-message" role={error ? "alert" : "status"}>
          <h2>{error ? "Build unavailable" : "Loading build…"}</h2>
          {error && (
            <>
              <p>{error}</p>
              <Button
                variant="secondary"
                onPress={() => setAttempt((value) => value + 1)}
              >
                Try again
              </Button>
            </>
          )}
        </div>
      </div>
    );
  const selectedBuild = community.selectVariant(post.build, variantId);
  const selectedIndex = variantId
    ? (post.build.variants?.findIndex((entry) => entry.id === variantId) ??
        -1) + 1
    : 0;
  return (
    <article className="community-detail">
      <Link to={pages.gallery} className="community-back">
        <ArrowLeft size={15} />
        Community builds
      </Link>
      <div className="community-detail-heading">
        <span className="eyebrow">COMMUNITY / BUILD</span>
        <h1>
          {post.name}
          <span className="accent">.</span>
        </h1>
        <div className="community-detail-meta">
          <div className="community-detail-author">
            <span className="muted">by {post.displayName}</span>
            {post.discord && (
              <span className="community-discord" title="Discord username">
                <DiscordIcon size={14} />
                <span className="sr-only">Discord: </span>
                {post.discord}
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="community-open-builder"
            onPress={() => void openBuilder()}
            isPending={copying}
          >
            <Copy size={13} />
            Open in builder
          </Button>
        </div>
        <div className="community-tags">
          {post.tags.map((tag) => (
            <span className="community-tag" key={tag}>
              {tag}
            </span>
          ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="community-error">
          {error}
        </p>
      )}
      <BuildVariants
        build={post.build}
        selectedId={variantId}
        onSelect={setVariantId}
      />
      {!!post.build.variants?.length && (
        <h2 className="community-variant-name">
          {selectedBuild.name || `Variant ${variantNumeral(selectedIndex)}`}
        </h2>
      )}
      <Equipment build={selectedBuild} catalog={catalog} />
      <details className="community-summary">
        <summary>Effects & enchantments summary</summary>
        <Summary build={selectedBuild} catalog={catalog} />
      </details>
      <CommunityVideos description={post.description} />
      <section className="community-description">
        <span className="eyebrow">CREATOR’S NOTES</span>
        <DescriptionContent value={post.description} />
      </section>
      <footer className="community-detail-footer">
        <span className="muted">
          Posted {new Date(post.createdAt * 1000).toISOString().slice(0, 10)}
          {post.updatedAt > post.createdAt
            ? ` · Updated ${new Date(post.updatedAt * 1000).toISOString().slice(0, 10)}`
            : ""}
        </span>
        <Button
          variant="ghost"
          size="sm"
          isPending={checkingEdit}
          onPress={() => void openEditor()}
        >
          <Pencil size={14} />
          Edit this build
        </Button>
      </footer>
      {confirmationOpen && (
        <CommunityEmailConfirmation
          initialEmail={confirmationEmail}
          buildId={buildId}
          autoSend={!!confirmationEmail}
          onClose={() => setConfirmationOpen(false)}
          onVerified={async () => {
            await communityRequest(`/${buildId}/edit${query}`);
            setConfirmationOpen(false);
            await navigate({
              to: pages.edit,
              params: { buildId },
            });
          }}
        />
      )}
    </article>
  );
}
