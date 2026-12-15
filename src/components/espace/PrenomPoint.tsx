"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Stage } from "@/components/espace/prenom-scene";

export type PrenomHandle = { hello: () => void };

/**
 * Le prénom d'un nouveau membre, relevé lettre à lettre par le point bleu.
 * Le prénom est d'abord écrit en texte : il reste affiché si la 3D n'est
 * pas disponible, et s'efface quand la scène est prête.
 */
export function PrenomPoint({ name, ref }: { name: string; ref?: Ref<PrenomHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const wanted = useRef(name);
  const [ready, setReady] = useState(false);

  useImperativeHandle(ref, () => ({ hello: () => stage.current?.hello() }), []);

  useEffect(() => {
    let gone = false;
    import("@/components/espace/prenom-scene")
      .then(({ createStage }) => {
        if (gone || !canvas.current) return;
        stage.current = createStage(canvas.current);
        stage.current.show(wanted.current);
        setReady(true);
      })
      .catch(() => {
        /* Pas de WebGL, ou réseau coupé : le prénom en texte suffit. */
      });
    return () => {
      gone = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    if (wanted.current === name) return;
    wanted.current = name;
    stage.current?.show(name);
  }, [name]);

  return (
    <div
      className="@container relative aspect-[16/10] overflow-hidden bg-[#131316] sm:aspect-[16/7.4]"
      onPointerMove={(e) => {
        if (e.pointerType === "touch") return;
        const r = e.currentTarget.getBoundingClientRect();
        stage.current?.point((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => stage.current?.point(0, 0)}
    >
      <p
        style={{ fontSize: `min(16cqw, ${110 / Math.max(4, name.length + 1)}cqw)` }}
        className={`absolute inset-0 flex items-center justify-center font-display leading-none font-bold tracking-[-0.03em] whitespace-nowrap text-white uppercase transition-opacity duration-300 ${ready ? "opacity-0" : ""}`}
      >
        <span>
          {name}
          <span className="text-[#2b8cff]">.</span>
        </span>
      </p>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onClick={() => stage.current?.hello()}
        className={`absolute inset-0 size-full cursor-pointer transition-opacity duration-300 ${ready ? "" : "opacity-0"}`}
      />
    </div>
  );
}
