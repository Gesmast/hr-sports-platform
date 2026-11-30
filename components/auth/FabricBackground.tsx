'use client';

import React, { useEffect, useRef, useState } from 'react';

export type FabricType = 'aerovent' | 'titanknit' | 'liquid';

interface FabricBackgroundProps {
  initialFabric?: FabricType;
  onFabricChange?: (fabric: FabricType) => void;
  showControls?: boolean;
}

export function FabricBackground({
  initialFabric = 'aerovent',
  onFabricChange,
  showControls = true,
}: FabricBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeFabric, setActiveFabric] = useState<FabricType>(initialFabric);
  const mouseRef = useRef({ x: -1000, y: -1000, vx: 0, vy: 0, lastX: 0, lastY: 0, isHovering: false });

  const handleSelectFabric = (type: FabricType) => {
    setActiveFabric(type);
    onFabricChange?.(type);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Grid configuration for the cloth simulation
    let time = 0;

    const render = () => {
      time += 0.015;
      ctx.clearRect(0, 0, width, height);

      // Deep, luxury technical background base
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      if (activeFabric === 'titanknit') {
        bgGrad.addColorStop(0, '#0a0a0c');
        bgGrad.addColorStop(0.5, '#121216');
        bgGrad.addColorStop(1, '#070709');
      } else if (activeFabric === 'aerovent') {
        bgGrad.addColorStop(0, '#090a0f');
        bgGrad.addColorStop(0.5, '#0f1422');
        bgGrad.addColorStop(1, '#080a12');
      } else {
        bgGrad.addColorStop(0, '#0d0d10');
        bgGrad.addColorStop(0.5, '#18171f');
        bgGrad.addColorStop(1, '#0a0a0d');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Mouse speed tracking
      const mouse = mouseRef.current;
      mouse.vx = (mouse.x - mouse.lastX) * 0.15;
      mouse.vy = (mouse.y - mouse.lastY) * 0.15;
      mouse.lastX = mouse.x;
      mouse.lastY = mouse.y;

      // Draw flowing textile weave curves (Warps & Wefts)
      const lineCount = activeFabric === 'titanknit' ? 38 : activeFabric === 'aerovent' ? 30 : 22;
      const stepY = height / lineCount;

      ctx.save();
      for (let i = 0; i < lineCount; i++) {
        const baseY = i * stepY;
        const progress = i / lineCount;

        ctx.beginPath();
        let prevX = 0;
        let prevY = baseY;

        const segments = 45;
        const stepX = width / segments;

        for (let j = 0; j <= segments; j++) {
          const x = j * stepX;

          // Wave equation creating silky fabric folds
          const freq1 = activeFabric === 'titanknit' ? 0.0035 : 0.0025;
          const freq2 = 0.006;
          const amp = activeFabric === 'liquid' ? 42 : activeFabric === 'aerovent' ? 26 : 18;

          let wave =
            Math.sin(x * freq1 + time + progress * 3.5) * amp +
            Math.cos(x * freq2 - time * 0.8 + progress * 2) * (amp * 0.5);

          // Interactive mouse fabric tension deflection
          const dx = x - mouse.x;
          const dy = baseY + wave - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const maxDist = 260;

          if (dist < maxDist) {
            const force = (1 - dist / maxDist) * 35;
            wave -= force * Math.sin(dist * 0.035 - time * 2);
          }

          const y = baseY + wave;

          if (j === 0) {
            ctx.moveTo(x, y);
          } else {
            // Cubic smoothing for ultra-fluid textile look
            const cpx = (prevX + x) / 2;
            const cpy = (prevY + y) / 2;
            ctx.quadraticCurveTo(prevX, prevY, cpx, cpy);
          }

          prevX = x;
          prevY = y;
        }

        // Color and luminosity per fabric style
        if (activeFabric === 'titanknit') {
          // Carbon weave metallic sheen
          ctx.strokeStyle = `rgba(215, 225, 240, ${0.06 + Math.sin(time + progress * 4) * 0.035})`;
          ctx.lineWidth = 1.0;
        } else if (activeFabric === 'aerovent') {
          // Electric athletic cobalt accent
          const glow = Math.max(0, Math.sin(time * 1.5 + progress * 5));
          ctx.strokeStyle = `rgba(56, 130, 255, ${0.08 + glow * 0.07})`;
          ctx.lineWidth = 1.2;
        } else {
          // Liquid champagne / platinum silk
          ctx.strokeStyle = `rgba(240, 230, 220, ${0.09 + Math.cos(time + progress * 2) * 0.04})`;
          ctx.lineWidth = 1.4;
        }

        ctx.stroke();

        // If AeroVent Pinhole Mesh: draw subtle micro-perforations along intersections
        if (activeFabric === 'aerovent' && i % 2 === 0) {
          ctx.fillStyle = 'rgba(100, 170, 255, 0.15)';
          for (let k = 2; k < segments; k += 4) {
            const px = k * stepX;
            const py = baseY + Math.sin(px * 0.0025 + time + progress * 3.5) * 26;
            ctx.beginPath();
            ctx.arc(px, py, 1.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // Interactive Specular Spotlight following cursor
      if (mouse.x > 0 && mouse.y > 0) {
        const spotGrad = ctx.createRadialGradient(mouse.x, mouse.y, 10, mouse.x, mouse.y, 340);
        if (activeFabric === 'aerovent') {
          spotGrad.addColorStop(0, 'rgba(56, 140, 255, 0.18)');
          spotGrad.addColorStop(0.5, 'rgba(56, 140, 255, 0.05)');
          spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else if (activeFabric === 'titanknit') {
          spotGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
          spotGrad.addColorStop(0.5, 'rgba(180, 200, 230, 0.04)');
          spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          spotGrad.addColorStop(0, 'rgba(255, 220, 180, 0.14)');
          spotGrad.addColorStop(0.5, 'rgba(220, 180, 150, 0.04)');
          spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = spotGrad;
        ctx.fillRect(0, 0, width, height);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      mouseRef.current.isHovering = true;
    };

    const handleMouseLeave = () => {
      mouseRef.current.x = -1000;
      mouseRef.current.y = -1000;
      mouseRef.current.isHovering = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      cancelAnimationFrame(animationFrameId);
    };
  }, [activeFabric]);

  const fabrics: { id: FabricType; label: string; badge: string; desc: string }[] = [
    {
      id: 'aerovent',
      label: 'AeroVent™ Pinhole Mesh',
      badge: '180 GSM • Poly-Interlock',
      desc: 'Interactive engineered micro-ventilation weave',
    },
    {
      id: 'titanknit',
      label: 'TitanKnit™ Carbon Weave',
      badge: '260 GSM • Ripstop Grid',
      desc: 'High-tensile rugby & compression structure',
    },
    {
      id: 'liquid',
      label: 'ProSpun™ HydroSilk',
      badge: '160 GSM • Performance Drape',
      desc: 'Fluid low-drag aero speedsuit textile',
    },
  ];

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0">
      {/* 2D HTML5 Physics Fabric Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Subtle Micro-Grain Texture Overlay for Textile Touch */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(rgba(255, 255, 255, 0.8) 1px, transparent 0)`,
          backgroundSize: '16px 16px',
        }}
      />

      {/* Vignette border fade */}
      <div className="absolute inset-0 bg-radial-gradient pointer-events-none [background:radial-gradient(circle_at_center,transparent_30%,rgba(5,5,8,0.75)_100%)]" />

      {/* Interactive Fabric Switcher Bar (Clickable) */}
      {showControls && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-2 p-1.5 bg-black/60 backdrop-blur-xl border border-white/10 rounded-full shadow-2xl max-w-full overflow-x-auto">
          <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 pl-3 pr-1 hidden sm:inline">
            Fabric Simulation:
          </span>
          {fabrics.map((f) => {
            const isSelected = activeFabric === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => handleSelectFabric(f.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-300 cursor-pointer ${
                  isSelected
                    ? 'bg-white text-black shadow-lg scale-105'
                    : 'text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
                title={f.desc}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    f.id === 'aerovent'
                      ? 'bg-blue-400'
                      : f.id === 'titanknit'
                      ? 'bg-zinc-300'
                      : 'bg-amber-300'
                  } ${isSelected ? 'animate-pulse' : ''}`}
                />
                <span>{f.label.split(' ')[0]}</span>
                <span className="text-[9px] font-mono opacity-60 hidden md:inline">
                  {f.badge.split('•')[0].trim()}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
