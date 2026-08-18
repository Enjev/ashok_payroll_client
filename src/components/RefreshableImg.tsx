import React from "react";
import { useRefreshableAssetSrc } from "../hooks/useRefreshableAssetSrc";

interface RefreshableImgProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> {
  src?: string | null;
}

/**
 * Drop-in replacement for <img> for photos/documents served as presigned
 * URLs by the backend. On load failure (e.g. the presigned URL expired
 * after the tab sat idle), it re-signs the URL once and retries.
 */
const RefreshableImg: React.FC<RefreshableImgProps> = ({ src, ...imgProps }) => {
  const { src: currentSrc, onError } = useRefreshableAssetSrc(src);
  return <img src={currentSrc} onError={onError} {...imgProps} />;
};

export default RefreshableImg;
