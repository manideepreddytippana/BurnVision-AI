import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  previewExercises,
  workoutPreviews,
  type PreviewExercise,
  type WorkoutPreview,
} from "./landingWorkoutPreviews";
import { createWorkoutCarouselScene } from "./workoutCarouselScene";
import "./WorkoutCarousel.css";

const order: PreviewExercise[] = [
  "Lunges",
  "Pushups",
  "Squats",
  ...previewExercises.slice(3),
];
const photos = order.map((name) => {
  const slug = name.toLowerCase().replace(/\s+/g, "-");
  const version = name === "Lunges" ? "-v3" :
    name === "Burpees" || name === "Plank" ? "" : "-v2";
  return {
    ...workoutPreviews[name],
    image: `/editorial/carousel-${slug}-fade${version}.webp`,
  };
});

const mobileBreakpoint = "(max-width: 680px)";
const reducedMotionPreference = "(prefers-reduced-motion: reduce)";

function WorkoutPhoto({ photo }: { photo: WorkoutPreview }) {
  return (
    <>
      <img
        className="bv-carousel-photo"
        src={photo.image}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        draggable={false}
      />
      <svg
        className="bv-carousel-skeleton bv-pose"
        viewBox={`0 0 ${photo.width} ${photo.height}`}
        width={photo.width}
        height={photo.height}
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        aria-hidden="true"
      >
        {photo.connections.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            x1={photo.points[a][0]}
            y1={photo.points[a][1]}
            x2={photo.points[b][0]}
            y2={photo.points[b][1]}
          />
        ))}
        {photo.points.map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={photo.width / 220} />
        ))}
      </svg>
    </>
  );
}

function MobileWorkoutGallery() {
  const listRef = useRef<HTMLOListElement>(null);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const cards = Array.from(list.children) as HTMLLIElement[];
    let frame = 0;
    function update() {
      frame = 0;
      if (!list) return;
      const origin = cards[0].offsetLeft;
      let closest = 0;
      let distance = Infinity;
      cards.forEach((card, index) => {
        const difference = Math.abs(card.offsetLeft - origin - list.scrollLeft);
        if (difference < distance) { distance = difference; closest = index; }
      });
      setSelected(closest);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(list);
    list.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      resize.disconnect();
      list.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  function jumpTo(index: number) {
    const list = listRef.current;
    if (!list) return;
    const card = list.children[index] as HTMLElement | undefined;
    const first = list.children[0] as HTMLElement;
    if (!card) return;
    list.scrollTo({
      left: card.offsetLeft - first.offsetLeft,
      behavior: window.matchMedia(reducedMotionPreference).matches ? "instant" : "smooth",
    });
  }

  return (
    <section className="bv-workout-gallery" aria-roledescription="carousel" aria-labelledby="bv-workout-gallery-title">
      <div className="bv-container bv-carousel-header">
        <h2 id="bv-workout-gallery-title">Workouts</h2>
        <p>Swipe to explore <ArrowRight size={14} aria-hidden="true" /></p>
      </div>
      <ol ref={listRef} className="bv-workout-gallery-track" aria-label="Available workouts" tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            jumpTo(Math.max(0, Math.min(photos.length - 1, selected + (event.key === "ArrowRight" ? 1 : -1))));
          }
        }}>
        {photos.map((photo, index) => (
          <li className="bv-workout-gallery-slide" key={order[index]} role="group"
            aria-roledescription="slide" aria-label={`${order[index]}, ${index + 1} of ${photos.length}`}>
            <figure className="bv-workout-gallery-photo"><WorkoutPhoto photo={photo} /></figure>
          </li>
        ))}
      </ol>
      <div className="bv-container bv-workout-gallery-footer">
        <span className="bv-workout-gallery-label" aria-live="polite">{order[selected]}</span>
        <nav className="bv-workout-gallery-dots" aria-label="Choose a workout preview">
          {order.map((name, index) => (
            <button key={name} type="button" aria-label={`Show ${name}`} aria-current={selected === index ? "true" : undefined}
              onClick={() => jumpTo(index)}><span /></button>
          ))}
        </nav>
      </div>
    </section>
  );
}

export function WorkoutCarousel() {
  const [mobile, setMobile] = useState(() => window.matchMedia(mobileBreakpoint).matches);

  useEffect(() => {
    const query = window.matchMedia(mobileBreakpoint);
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    update();
    return () => query.removeEventListener("change", update);
  }, []);

  return mobile ? <MobileWorkoutGallery /> : <DesktopWorkoutCarousel />;
}

function DesktopWorkoutCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const photo = photos[selected];
  const counterTransition = {
    duration: reducedMotion ? 0 : 0.65,
    ease: "easeInOut" as const,
  };

  useEffect(() => {
    const track = trackRef.current;
    const pinned = pinnedRef.current;
    const canvas = canvasRef.current;
    if (!track || !pinned || !canvas) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: ReturnType<typeof createWorkoutCarouselScene>;
    let frame = 0;
    let inRange = false;
    let contextLost = false;
    let attempted = false;
    let pointerX = 0;
    let pointerY = 0;
    let hover = 0;
    let lens = 0;
    let shown = 0;
    let position = 0;
    let idleOffset = 0;
    let lastScrollPosition: number | undefined;
    let lastScrollTime = 0;
    let lastFrame = 0;

    const draw = (now: number) => {
      frame = 0;
      const trackBounds = track.getBoundingClientRect();
      const pinnedBounds = pinned.getBoundingClientRect();
      const travel = Math.max(1, trackBounds.height - pinnedBounds.height);
      const progress = (pinnedBounds.top - trackBounds.top) / travel;
      // Give the first pose time on screen and complete the turn before unpinning.
      const scrollPosition =
        Math.max(0, Math.min(1, (progress - 0.045) / 0.91)) * photos.length;
      const onScreen =
        pinnedBounds.bottom > 0 && pinnedBounds.top < window.innerHeight;
      const animatedScene =
        !preference.matches && onScreen && !document.hidden ? scene : undefined;
      const elapsed = lastFrame ? Math.min(now - lastFrame, 50) / 1000 : 0;
      if (lastScrollPosition !== scrollPosition) lastScrollTime = now;
      lastScrollPosition = scrollPosition;

      if (animatedScene) {
        // Ease toward the scroll position and cap movement on large wheel deltas.
        if (now - lastScrollTime > 650) {
          idleOffset += elapsed * 0.075;
        }
        const remaining = scrollPosition + idleOffset - position;
        const step = remaining * (1 - Math.exp(-elapsed / 0.19));
        const limit = 1.2 * elapsed;
        position += Math.max(-limit, Math.min(limit, step));
      } else {
        position = scrollPosition + idleOffset;
      }
      const index =
        Math.round(animatedScene ? position : scrollPosition) % photos.length;
      if (shown !== index) {
        shown = index;
        setSelected(index);
      }
      if (!animatedScene) {
        lastFrame = 0;
        return;
      }
      lastFrame = now;
      lens += (hover - lens) * 0.22;
      if (Math.abs(hover - lens) < 0.01) lens = hover;
      animatedScene.draw(position, pointerX, pointerY, lens);
      schedule();
    };
    function schedule() {
      if (inRange && !frame) frame = requestAnimationFrame(draw);
    }
    const syncScene = () => {
      if (inRange && !attempted && !contextLost && !preference.matches) {
        attempted = true;
        scene = createWorkoutCarouselScene(canvas, photos, schedule, () => {
          setEnhanced(!preference.matches);
          schedule();
        });
      }
      schedule();
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        inRange = entry.isIntersecting;
        if (inRange) syncScene();
        else {
          hover = lens = 0;
          cancelAnimationFrame(frame);
          frame = 0;
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(track);
    const resize = new ResizeObserver(schedule);
    resize.observe(pinned);
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    window.addEventListener("scroll", schedule, {
      ...options,
      passive: true,
    });
    document.addEventListener("visibilitychange", schedule, options);
    canvas.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse" || preference.matches) return;
        const bounds = canvas.getBoundingClientRect();
        pointerX = event.clientX - bounds.left;
        pointerY = event.clientY - bounds.top;
        hover = 1;
        schedule();
      },
      options,
    );
    canvas.addEventListener(
      "pointerleave",
      () => {
        hover = 0;
        schedule();
      },
      options,
    );
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        contextLost = true;
        scene?.destroy();
        scene = undefined;
        setEnhanced(false);
      },
      options,
    );
    preference.addEventListener(
      "change",
      () => {
        setReducedMotion(preference.matches);
        setEnhanced(false);
        if (preference.matches) {
          scene?.destroy();
          scene = undefined;
          attempted = false;
          hover = lens = 0;
        }
        syncScene();
      },
      options,
    );

    return () => {
      listeners.abort();
      observer.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      scene?.destroy();
    };
  }, []);

  return (
    <div
      ref={trackRef}
      className="bv-exercise-carousel"
      style={{ "--bv-carousel-workout-count": photos.length } as CSSProperties}
      role="region"
      aria-roledescription="carousel"
      aria-labelledby="bv-exercise-carousel-title"
    >
      <div ref={pinnedRef} className="bv-carousel-pinned">
        <div className="bv-container bv-carousel-header">
          <h2 id="bv-exercise-carousel-title">Workouts</h2>
          <p>
            <ArrowDown size={14} aria-hidden="true" /> Scroll to explore
          </p>
        </div>
        <div className={`bv-carousel-stage${enhanced ? " has-webgl" : ""}`}>
          <WorkoutPhoto photo={photo} />
          <canvas ref={canvasRef} aria-hidden="true" />
        </div>
        <div className="bv-container bv-carousel-footer">
          <AnimatePresence initial={false}>
            <motion.span
              key={selected}
              className="bv-carousel-position"
              aria-label={`${order[selected]}, exercise ${selected + 1} of ${order.length}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={counterTransition}
            >
              {String(selected + 1).padStart(2, "0")} / {order.length}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
      <div className="bv-carousel-travel" aria-hidden="true" />
    </div>
  );
}
