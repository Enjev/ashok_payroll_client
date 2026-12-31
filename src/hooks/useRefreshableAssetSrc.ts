import { useEffect, useRef, useState } from "react";
import { fileUploadService } from "../services/api.services";

export interface UseRefreshableAssetSrcReturn {
  src: string | undefined;
  onError: () => boolean;
}

/**
 * Resolves a display src for a photo or document the backend stores in object storage.
 *
 * The value handed in is a presigned storage URL, and the browser cannot load it on this
 * deployment: storage is served over plain http while the app runs on https, so Chrome
 * upgrades the request before it leaves and hits ERR_CERT_AUTHORITY_INVALID on the
 * storage host. Every <img> pointed at one failed silently — which is why employee
 * photos showed as empty avatars even though the file had uploaded fine.
 *
 * So the bytes are pulled through the API instead, same-origin and with the Bearer
 * token attached, and exposed as a blob: URL. Re-signing the URL is kept as a last
 * resort for the case the proxy itself is unreachable (an older API build without the
 * route, say) — it cannot fix the certificate problem, since a fresh presigned URL has
 * the same scheme and host, but it costs nothing and restores the previous behaviour
 * rather than leaving the image blank.
 */
export const useRefreshableAssetSrc = (
  src: string | null | undefined
): UseRefreshableAssetSrcReturn => {
  const [currentSrc, setCurrentSrc] = useState<string | undefined>(undefined);
  const retriedRef = useRef(false);
  // Tracked so it can be revoked: an un-revoked blob: URL pins its bytes in memory for
  // the life of the document, and these screens churn through photos as the user pages
  // through the employee list.
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    retriedRef.current = false;

    if (!src) {
      setCurrentSrc(undefined);
      return;
    }

    let cancelled = false;

    const revoke = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };

    // A blob:/data: value is already local — nothing to fetch (a freshly picked file
    // preview, before it has been uploaded).
    // So is a picture shipped with the app, such as the "/images/user-profile.png" placeholder:
    // storage has never heard of it.
    if (src.startsWith("blob:") || src.startsWith("data:") || src.startsWith("/images/")) {
      revoke();
      setCurrentSrc(src);
      return;
    }

    (async () => {
      const objectUrl = await fileUploadService.fetchAssetObjectUrl(src);
      if (cancelled) {
        // Unmounted or src changed mid-flight: drop what we just created rather than
        // leaking it, and let the newer effect own the displayed src.
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        return;
      }
      revoke();
      if (objectUrl) {
        objectUrlRef.current = objectUrl;
        setCurrentSrc(objectUrl);
      } else {
        // Proxy unavailable — show the raw URL so the <img> can at least try, and so
        // onError still has something to react to.
        setCurrentSrc(src);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [src]);

  // Revoke on unmount. Separate from the src effect so a re-render for an unchanged src
  // never tears down the URL currently on screen.
  useEffect(
    () => () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    },
    []
  );

  const onError = (): boolean => {
    if (retriedRef.current || !src) {
      return false;
    }
    retriedRef.current = true;
    fileUploadService.refreshUrl(src).then((freshUrl) => {
      if (freshUrl) {
        setCurrentSrc(freshUrl);
      }
    });
    return false; // let the caller keep control of any built-in fallback behavior
  };

  return { src: currentSrc, onError };
};
