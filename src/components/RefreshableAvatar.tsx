import React from "react";
import { Avatar } from "antd";
import type { AvatarProps } from "antd";
import { useRefreshableAssetSrc } from "../hooks/useRefreshableAssetSrc";

interface RefreshableAvatarProps extends Omit<AvatarProps, "src" | "onError"> {
  src?: string | null;
}

/**
 * Drop-in replacement for antd's <Avatar> for photos served as presigned
 * URLs by the backend. On load failure (e.g. the presigned URL expired
 * after the tab sat idle), it re-signs the URL once and retries.
 */
const RefreshableAvatar: React.FC<RefreshableAvatarProps> = ({ src, ...avatarProps }) => {
  const { src: currentSrc, onError } = useRefreshableAssetSrc(src);
  return <Avatar src={currentSrc} onError={onError} {...avatarProps} />;
};

export default RefreshableAvatar;
