"use client";

import { useEffect, useRef, useState } from "react";
import { isOpbouw, isTilt } from "../lib/models";
import type { SiktaLook, SiktaPart, SiktaScene } from "../lib/scene-types";
import styles from "./sikta.module.css";

export function SiktaViewer({
  look,
  showBack,
  onPick,
}: {
  look: SiktaLook;
  /** Counts the heatsink choices made by the user; each one turns the spot around. */
  showBack: number;
  onPick: (part: SiktaPart) => void;
}) {
  const viewRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SiktaScene | null>(null);
  const lookRef = useRef(look);
  const pickRef = useRef(onPick);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [tilted, setTilted] = useState(true);
  const [ceiled, setCeiled] = useState(false);
  const opbouw = isOpbouw(look.model);

  useEffect(() => {
    pickRef.current = onPick;
  });

  useEffect(() => {
    lookRef.current = look;
    sceneRef.current?.paint(look);
  }, [look]);

  useEffect(() => {
    // The heatsink is only visible from behind when there is a coat.
    if (showBack > 0 && lookRef.current.coat) sceneRef.current?.view(2);
  }, [showBack]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [{ createSiktaScene }, response] = await Promise.all([
          import("../lib/scene"),
          fetch("/sikta/model.json"),
        ]);
        if (!response.ok) throw new Error("model niet geladen");
        const model: unknown = await response.json();
        if (cancelled || !viewRef.current) return;
        sceneRef.current = createSiktaScene(viewRef.current, model, (part) => pickRef.current(part));
        sceneRef.current.paint(lookRef.current);
        setStatus("ready");
      } catch (error) {
        console.error(error);
        if (!cancelled) setStatus("failed");
      }
    }
    void load();
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  return (
    <div ref={viewRef} className={styles.view}>
      {status !== "ready" && (
        <p className={styles.message}>
          {status === "loading"
            ? "3D-model laden…"
            : "Het 3D-model kan hier niet getoond worden. De keuzelijst werkt wel."}
        </p>
      )}
      {status === "ready" && (
        <div className={styles.tools}>
          {["Zijkant", "In de spot", "Achterkant"].map((name, index) => (
            <button key={name} type="button" className={styles.pill} onClick={() => sceneRef.current?.view(index)}>
              {name}
            </button>
          ))}
          <i />
          {!opbouw && (
            <button
              type="button"
              className={styles.pill}
              aria-pressed={ceiled}
              onClick={() => {
                sceneRef.current?.setCeiled(!ceiled);
                setCeiled(!ceiled);
              }}
            >
              In plafond
            </button>
          )}
          {(opbouw || isTilt(look.model)) && (
            <button
              type="button"
              className={styles.pill}
              aria-pressed={tilted}
              onClick={() => {
                sceneRef.current?.setTilted(!tilted);
                setTilted(!tilted);
              }}
            >
              30° gekanteld
            </button>
          )}
        </div>
      )}
    </div>
  );
}
