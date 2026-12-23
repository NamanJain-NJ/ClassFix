"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AirVent, Fan, Lightbulb, Monitor, Pause, Play, Projector, Table2, Plug, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./asset-showcase.module.css";

// Asset type codes match the assets seeded by V5__ticket_categories_and_seed_assets.sql.
const assets = [
  { code: "PROJECTOR", model: "projector", name: "Projector", icon: Projector, issue: "The projector powers on, but there’s no image." },
  { code: "SMART_BOARD", model: "smart-board", name: "Smart board", icon: Monitor, issue: "The display works, but the board no longer responds to touch." },
  { code: "AC", model: "air-conditioner", name: "AC unit", icon: AirVent, issue: "The unit blows air, but the classroom does not cool down." },
  { code: "FAN", model: "fan", name: "Ceiling fan", icon: Fan, issue: "The fan makes a rattling noise at higher speeds." },
  { code: "FURNITURE", model: "desk", name: "Classroom desk", icon: Table2, issue: "A loose leg makes the desk unstable." },
  { code: "TABLE_SWITCH", model: "desk-charging-outlets", name: "Desk charging outlets", icon: Plug, issue: "One of the two charging outlets on this desk has no power." },
  { code: "LIGHT", model: "ceiling-light", name: "Ceiling light", icon: Lightbulb, issue: "The light above the front row flickers during class." },
  { code: "ELECTRICAL", model: "electrical-panel", name: "Electrical panel", icon: Zap, issue: "The classroom breaker trips when equipment is switched on." },
] as const;

const slideDurationMs = 5000;

export function AssetShowcase() {
  const showcase = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const rotating = visible && !paused && !hovered && !keyboardFocused;

  useEffect(() => {
    const element = showcase.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.intersectionRatio >= 0.25);
    }, { threshold: 0.25 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;

    function scheduleSlide() {
      window.clearTimeout(timer);
      if (motion.matches || document.hidden) return;
      timer = window.setTimeout(() => {
        setSelected((index) => (index + 1) % assets.length);
      }, slideDurationMs);
    }

    scheduleSlide();
    motion.addEventListener("change", scheduleSlide);
    document.addEventListener("visibilitychange", scheduleSlide);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", scheduleSlide);
      document.removeEventListener("visibilitychange", scheduleSlide);
    };
  }, [rotating, selected]);

  return (
    <div
      ref={showcase}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="mt-8 grid overflow-hidden rounded-2xl border bg-card shadow-xs lg:grid-cols-2"
    >
      <figure className={cn(styles.scene, "relative m-0 grid min-h-56 place-items-center border-b lg:border-r lg:border-b-0")}>
        {assets.map(({ code, model, name }, index) => (
          <div
            key={code}
            className={cn(styles.slide, styles.artwork)}
            data-asset={model}
            data-active={selected === index}
            aria-hidden={selected !== index}
          >
            <Image
              src={`/classroom-assets/${model}.webp`}
              alt={name}
              fill
              className={styles.illustration}
              unoptimized
            />
          </div>
        ))}
      </figure>
      <div className="min-w-0 space-y-5 p-5 sm:p-7">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xl font-semibold tracking-tight">Explore classroom assets</h3>
            <button
              type="button"
              onClick={() => setPaused(!paused)}
              aria-label={paused ? "Play asset slideshow" : "Pause asset slideshow"}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border hover:border-primary motion-reduce:hidden"
            >
              {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
            </button>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            See examples of classroom equipment and the issues CRs can report.
          </p>
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Classroom assets"
          onFocus={(event) => setKeyboardFocused(event.target.matches(":focus-visible"))}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocused(false);
          }}
        >
          {assets.map(({ code, name, icon: Icon }, index) => (
            <button
              key={code}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground"
            >
              <Icon className="size-4" aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
        <div className="grid rounded-xl bg-muted px-4 py-3" aria-live={rotating ? "off" : "polite"} aria-atomic="true">
          {assets.map(({ code, name, issue }, index) => (
            <div
              key={code}
              className={styles.slide}
              data-active={selected === index}
              aria-hidden={selected !== index}
            >
              <p className="text-xs font-medium text-muted-foreground">Example report · {name}</p>
              <p className="mt-1 text-sm">{issue}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
