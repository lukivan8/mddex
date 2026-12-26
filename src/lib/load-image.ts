/** Load artwork for canvas export; resolves to undefined instead of failing. */
export function loadImage(
  url: string | null | undefined,
): Promise<HTMLImageElement | undefined> {
  if (!url) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const finish = (loaded?: HTMLImageElement) => {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      resolve(loaded);
    };
    const timer = setTimeout(() => {
      image.src = "";
      finish();
    }, 12000);
    image.onload = () => finish(image);
    image.onerror = () => finish();
    image.src = url;
  });
}
