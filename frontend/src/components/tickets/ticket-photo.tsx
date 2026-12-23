"use client";

import Image from "next/image";
import { useState } from "react";
import type { TicketAttachmentItem } from "@/lib/tickets/types";

export function TicketPhoto({ attachment }: { attachment: TicketAttachmentItem }) {
  const [unavailable, setUnavailable] = useState(false);

  if (unavailable || !attachment.contentType.startsWith("image/")) {
    return (
      <span className="block max-w-36 whitespace-normal text-xs text-muted-foreground" title={attachment.originalFilename}>
        Photo unavailable
      </span>
    );
  }

  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open photo ${attachment.originalFilename} in a new tab`}
      className="block w-fit max-w-full rounded-lg border bg-muted/30"
    >
      <Image
        src={attachment.url}
        alt={attachment.originalFilename}
        width={144}
        height={100}
        unoptimized
        onError={() => setUnavailable(true)}
        className="h-24 w-36 max-w-full rounded-lg object-contain"
      />
    </a>
  );
}
