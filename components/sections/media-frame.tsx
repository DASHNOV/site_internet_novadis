import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LazyVideo } from "@/components/sections/lazy-video";

type MediaFrameProps = {
  kind: "image" | "video";
  src: string;
  alt: string;
  poster?: string;
  /** Play the video once and stay on its last frame. */
  loop?: boolean;
  className?: string;
  priority?: boolean;
  caption?: string;
  /** Animated layer drawn over the media, inside its frame. */
  overlay?: ReactNode;
};

export function MediaFrame({ kind, src, alt, poster, loop, className, caption, priority, overlay }: MediaFrameProps) {
  const media =
    kind === "video" ? (
      <LazyVideo alt={alt} loop={loop} poster={poster} priority={priority} src={src} />
    ) : (
      <img alt={alt} className="h-full w-full object-cover" loading={priority ? undefined : "lazy"} src={src} />
    );
  const frame = "relative overflow-hidden rounded-xl border border-hairline bg-background-elevated";

  if (!caption) {
    return (
      <figure className={cn(frame, className)}>
        {media}
        {overlay}
      </figure>
    );
  }

  return (
    <figure>
      <div className={cn(frame, className)}>
        {media}
        {overlay}
      </div>
      <figcaption className="data-label mt-3">{caption}</figcaption>
    </figure>
  );
}
