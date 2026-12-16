import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { workPhotos } from "@/data/workGallery";

const photos = [1, 3, 10, 0, 5, 6, 8].map((i) => workPhotos[i]);

export default function ProjectCarousel() {
  const [current, setCurrent] = useState(0);
  const swiped = useRef(false);
  const reduced = useReducedMotion();
  const step = (delta: number) => setCurrent((i) => (i + delta + photos.length) % photos.length);
  return (
    <>
      <motion.button
        type="button"
        className="coastal-track"
        aria-label="Next photo"
        onPointerDown={() => {
          swiped.current = false;
        }}
        onPanEnd={(_, info) => {
          if (Math.abs(info.offset.x) > 45 && Math.abs(info.offset.x) > Math.abs(info.offset.y)) {
            swiped.current = true;
            step(info.offset.x > 0 ? -1 : 1);
          }
        }}
        onClick={(event) => {
          if (event.detail && swiped.current) return;
          const clicked = (event.target as HTMLElement).closest<HTMLElement>("[data-offset]");
          step(Number(clicked?.dataset.offset) || 1);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
      >
        {photos.map((photo, i) => {
          const offset = ((i - current + photos.length + 3) % photos.length) - 3;
          const distance = Math.abs(offset);
          return (
            <motion.span
              key={photo.src}
              data-offset={offset}
              aria-hidden
              initial={false}
              animate={{
                x: offset * 95 + "%",
                rotateY: offset * -13,
                scale: 1 - distance * 0.075,
                opacity: distance > 2 ? 0 : 1 - distance * 0.26,
              }}
              transition={
                reduced ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 23, mass: 0.8 }
              }
              className="coastal-slide"
              style={{ zIndex: 4 - distance, pointerEvents: distance > 2 ? "none" : "auto" }}
            >
              {distance <= 2 && (
                <img
                  src={photo.src}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              )}
            </motion.span>
          );
        })}
      </motion.button>
      <div className="coastal-controls">
        <button type="button" onClick={() => step(-1)} aria-label="Previous project">
          <ArrowLeft size={20} />
        </button>
        <span aria-live="polite">
          0{current + 1} / 0{photos.length} &nbsp; {photos[current].alt}
        </span>
        <button type="button" onClick={() => step(1)} aria-label="Next project">
          <ArrowRight size={20} />
        </button>
      </div>
    </>
  );
}
