import { useEffect, useState } from "react";
import { Button, Modal } from "@heroui/react";
import { Check, Copy, Download, Link as LinkIcon, Share2 } from "lucide-react";
import { createBuildImage, type ImageSection } from "../build.image";
import { variantNumeral } from "../build.variants";

/** `label` is the address printed on the image. */
export type ShareLink = { href: string; label: string };
type Props = {
  createLink: () => Promise<ShareLink>;
  /** Undefined when there is nothing to draw yet. */
  createImage: (label: string) => Promise<File | undefined>;
  onShared?: () => void;
  /** Icon only on phones. */
  compact?: boolean;
};
type ShareRequest = { link: Promise<ShareLink>; copied: Promise<void> };

export async function buildImageFile({
  game,
  name,
  variant,
  sections,
  link,
}: {
  game: 1 | 2;
  name: string;
  /** Set when the image shows a variant instead of the base loadout. */
  variant?: { index: number; name: string };
  sections: ImageSection[];
  link: string;
}): Promise<File | undefined> {
  if (!sections.length) return undefined;
  const title = name.trim() || "Untitled loadout";
  const blob = await createBuildImage({
    game,
    title,
    subtitle: variant
      ? `Variant ${variantNumeral(variant.index)}${variant.name.trim() ? `: ${variant.name.trim()}` : ""}`
      : undefined,
    sections,
    link,
  });
  const slug = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return new File([blob], `mddex-${slug || "build"}.png`, {
    type: "image/png",
  });
}

/** Must run inside the click: Safari only allows clipboard access there. */
async function copyWhenReady(link: Promise<ShareLink>) {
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

function ShareContent({
  request,
  createImage,
  onShared,
}: Pick<Props, "createImage" | "onShared"> & { request: ShareRequest }) {
  // Snapshot on open, so the preview cannot change under the reader.
  const [snapshot] = useState(() => createImage);
  const [link, setLink] = useState<ShareLink>();
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [status, setStatus] = useState("Creating your build image…");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"image" | "link">();
  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void (async () => {
      let ready: ShareLink;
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
        const file = await snapshot(ready.label);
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
        onShared?.();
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
            onShared?.();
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
                .then(() => onShared?.())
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

/** "Share build" and its window, the same for both games. */
export function ShareButton({
  compact = false,
  createLink,
  createImage,
  onShared,
}: Props) {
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
          const link = createLink();
          const copied = copyWhenReady(link);
          copied.then(
            () => onShared?.(),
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
            {open && request && (
              <ShareContent
                request={request}
                createImage={createImage}
                onShared={onShared}
              />
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
