import { useEffect, useRef, useState } from "react";
import { fileUploadService } from "../services/api.services";

export interface UseRefreshableAssetSrcReturn {
  src: string | undefined;
  onError: () => boolean;
}

/**
 * Tracks a display src for a photo/document that the backend serves as a
 * short-lived presigned URL. On load error, refreshes it once via
 * fileUploadService.refreshUrl and swaps in the fresh URL. A retry guard
 * prevents looping if the underlying object is genuinely gone.
 */
export const useRefreshableAssetSrc = (
  src: string | null | undefined
): UseRefreshableAssetSrcReturn => {
  const [currentSrc, setCurrentSrc] = useState<string | undefined>(src || undefined);
  const retriedRef = useRef(false);

  useEffect(() => {
    setCurrentSrc(src || undefined);
    retriedRef.current = false;
  }, [src]);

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
