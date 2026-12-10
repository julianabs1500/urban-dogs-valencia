"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Icon } from "./Icon";

export type Photo = { src: string; alt: string; tag: string; caption: string };

export function Gallery({ photos }: { photos: Photo[] }) {
  const [open, setOpen] = useState<Photo | null>(null);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  return (
    <>
      <div className="gallery">
        {photos.map((p) => (
          <figure key={p.src} className="photo">
            <button type="button" onClick={() => setOpen(p)} aria-label={`Ampliar: ${p.caption}`}>
              <Image src={p.src} alt={p.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
              <figcaption>
                <span>
                  <span className="photo-tag">{p.tag}</span>
                  <span className="photo-caption">{p.caption}</span>
                </span>
                <span className="photo-zoom"><Icon name="zoom" size={16} stroke={2} /></span>
              </figcaption>
            </button>
          </figure>
        ))}
      </div>
      {open && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={open.caption} onClick={() => setOpen(null)}>
          <button type="button" className="lightbox-close" aria-label="Cerrar" onClick={() => setOpen(null)}><Icon name="close" size={32} stroke={2} /></button>
          <div onClick={(e) => e.stopPropagation()}>
            <Image src={open.src.replace("w=900", "w=1600")} alt={open.alt} width={1600} height={1067} sizes="(min-width: 900px) 896px, 100vw" />
            <p>{open.caption}</p>
          </div>
        </div>
      )}
    </>
  );
}
