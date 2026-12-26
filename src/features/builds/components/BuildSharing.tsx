import { useEffect, useState } from "react";
import { Button, Modal } from "@heroui/react";
import { Check, Copy, Download, Link as LinkIcon, Share2 } from "lucide-react";
import { trackEvent } from "../../analytics/analytics.browser";
import type { CatalogItem } from "../../catalog/catalog.types";
import { prepareLink, preparedLink } from "../../sharing/sharing.browser";
import { buildImageSections, createBuildImage } from "../build.image";
import { encodeBuildLink } from "../build.link";
import type { Build } from "../build.types";
import { variantNumeral } from "../build.variants";

type Props = {
  /** The whole build; the link opens it with every variant. */
  rootBuild: Build;
  /** The variant on screen; the image shows only this one. */
  build: Build;
  variantIndex?: number;
  catalog: ReadonlyMap<string, CatalogItem>;
};

type ShareRequest = { link: Promise<Link>; copied: Promise<void> };
type Link = { href: string; label: string };

/** A short stored link, or a self-contained one when it cannot be stored. */
async function createLink(rootBuild: Build): Promise<Link> {
  const token = await encodeBuildLink(rootBuild);
  const short =
    preparedLink(token) ??
    (navigator.onLine
      ? await Promise.race([
          prepareLink(token).catch(() => undefined),
          new Promise<undefined>((resolve) =>
            setTimeout(() => resolve(undefined), 4000),
          ),
        ])
      : undefined);
  return short
    ? { href: short, label: short.replace(/^https?:\/\//, "") }
    : {
        href: `${window.location.origin}/build#build=${token}`,
        // The self-contained link is far too long to print on the image.
        label: "mddex.net",
      };
}

/** Must run inside the click: Safari only allows clipboard access there. */
async function copyWhenReady(link: Promise<Link>) {
  const text = link.then(({ href }) => href);
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write)
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/plain": text.then(
          (value) => new Blob([value], { type: "text/plain" }),
        ),
      }),
    ]);
  else await navigator.clipboard.writeText(await text);
}

async function createImage(
  { rootBuild, build, variantIndex, catalog }: Props,
  link: string,
): Promise<File | undefined> {
  const sections = buildImageSections(build, catalog);
  if (!sections.length) return undefined;
  const name = rootBuild.name.trim() || "Untitled loadout";
  const blob = await createBuildImage({
    title: name,
    subtitle:
      variantIndex === undefined
        ? undefined
        : `Variant ${variantNumeral(variantIndex)}${build.name.trim() ? `: ${build.name.trim()}` : ""}`,
    sections,
    link,
  });
  const slug = name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return new File([blob], `mddex-${slug || "build"}.png`, {
    type: "image/png",
  });
}

function ShareContent({
  request,
  ...props
}: Props & { request: ShareRequest }) {
  // Snapshot on open, so the preview cannot change under the reader.
  const [snapshot] = useState(props);
  const [link, setLink] = useState<Link>();
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [status, setStatus] = useState("Creating your build image…");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"image" | "link">();
  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void (async () => {
      let ready: Link;
      try {
        ready = await request.link;
      } catch {
        if (active) {
          setStatus("");
          setError("Could not create a build link.");
        }
        return;
      }
      if (!active) return;
      // The link can be copied while the image is still being drawn.
      setLink(ready);
      try {
        const file = await createImage(snapshot, ready.label);
        if (!active) return;
        if (!file) return setStatus("Add equipment to get a build image.");
        url = URL.createObjectURL(file);
        setImage({ file, url });
      } catch {
        if (active)
          setStatus("Could not create the image. You can still copy the link.");
      }
    })();
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [snapshot, request]);
  useEffect(() => {
    let active = true;
    request.copied.then(
      () => {
        if (active) setCopied((current) => current ?? "link");
      },
      // Blocked automatic copying is fine: Copy link is still there.
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [request]);
  const canShare = !!image && !!navigator.canShare?.({ files: [image.file] });
  const copy = (kind: "image" | "link", action: () => Promise<void>) => {
    setError("");
    // Wrapped so a browser without clipboard support reports an error too.
    void Promise.resolve()
      .then(action)
      .then(() => {
        setCopied(kind);
        trackEvent("build_shared");
      })
      .catch(() =>
        setError(
          kind === "image"
            ? "Could not copy the image. Save it instead."
            : "Could not copy the link. Allow clipboard access and try again.",
        ),
      );
  };
  return (
    <>
      <Modal.Body>
        {image ? (
          <img
            className="build-image-preview"
            src={image.url}
            alt="Build image preview"
          />
        ) : (
          status && (
            <p className="muted" role="status">
              {status}
            </p>
          )
        )}
        {error && <p role="alert">{error}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant={canShare ? "secondary" : "primary"}
          isDisabled={!link}
          onPress={() =>
            copy("link", () => navigator.clipboard.writeText(link!.href))
          }
        >
          {copied === "link" ? <Check size={16} /> : <LinkIcon size={16} />}
          {copied === "link" ? "Link copied" : "Copy link"}
        </Button>
        <Button
          variant="secondary"
          isDisabled={!image}
          onPress={() =>
            copy("image", () =>
              navigator.clipboard.write([
                new ClipboardItem({ "image/png": image!.file }),
              ]),
            )
          }
        >
          {copied === "image" ? <Check size={16} /> : <Copy size={16} />}
          {copied === "image" ? "Copied!" : "Copy image"}
        </Button>
        <Button
          variant="secondary"
          isDisabled={!image}
          onPress={() => {
            const anchor = document.createElement("a");
            anchor.href = image!.url;
            anchor.download = image!.file.name;
            anchor.click();
            trackEvent("build_shared");
          }}
        >
          <Download size={16} />
          Save image
        </Button>
        {canShare && (
          <Button
            onPress={() => {
              setError("");
              navigator
                .share({ files: [image.file], text: link!.href })
                .then(() => trackEvent("build_shared"))
                .catch((reason: unknown) => {
                  // Closing the system share sheet is not a failure.
                  if ((reason as Error)?.name !== "AbortError")
                    setError("Could not open sharing. Save the image instead.");
                });
            }}
          >
            <Share2 size={16} />
            Share
          </Button>
        )}
      </Modal.Footer>
    </>
  );
}

export function ShareBuildButton({
  compact = false,
  ...props
}: Props & { /** Icon only on phones. */ compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<ShareRequest>();
  return (
    <>
      <Button
        aria-label="Share build"
        className={compact ? "build-share-compact" : undefined}
        variant="secondary"
        size="sm"
        onPress={() => {
          const link = createLink(props.rootBuild);
          const copied = copyWhenReady(link);
          copied.then(
            () => trackEvent("build_shared"),
            () => undefined,
          );
          setRequest({ link, copied });
          setOpen(true);
        }}
      >
        <span>Share build</span>
        <Share2 size={15} />
      </Button>
      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container size="lg" className="build-image-modal">
          <Modal.Dialog aria-label="Share build">
            <Modal.Header>
              <Modal.Heading>Share build</Modal.Heading>
              <Modal.CloseTrigger />
            </Modal.Header>
            {open && request && <ShareContent {...props} request={request} />}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
