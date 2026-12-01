import { useEffect, useRef } from "react";

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  alpha: number;
}

interface LightningBolt {
  segments: BoltSegment[];
  life: number;
  maxLife: number;
  color: string;
  glowColor: string;
  flicker: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

function generateFractalBolt(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displacement: number,
  width: number,
  depth: number,
  segments: BoltSegment[],
  allowBranch = true,
) {
  if (depth <= 0 || displacement < 2.2) {
    segments.push({ x1, y1, x2, y2, width, alpha: 1 });
    return;
  }

  const midX = (x1 + x2) / 2 + (Math.random() - 0.5) * displacement;
  const midY = (y1 + y2) / 2 + (Math.random() - 0.5) * (displacement * 0.45);

  generateFractalBolt(x1, y1, midX, midY, displacement * 0.54, width, depth - 1, segments, allowBranch);
  generateFractalBolt(midX, midY, x2, y2, displacement * 0.54, width, depth - 1, segments, allowBranch);

  // Ramificações orgânicas de raio
  if (allowBranch && depth >= 2 && Math.random() < 0.38) {
    const branchAngle = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.55);
    const dx = x2 - midX;
    const dy = y2 - midY;
    const len = Math.hypot(dx, dy) * (0.45 + Math.random() * 0.35);
    const baseAngle = Math.atan2(dy, dx) + branchAngle;
    const bx = midX + Math.cos(baseAngle) * len;
    const by = midY + Math.sin(baseAngle) * len;

    generateFractalBolt(
      midX,
      midY,
      bx,
      by,
      displacement * 0.42,
      Math.max(0.6, width * 0.55),
      depth - 2,
      segments,
      false,
    );
  }
}

export function ElectricLogoStorm() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const bolts: LightningBolt[] = [];
    const sparks: Spark[] = Array.from({ length: 22 }, () => ({
      x: Math.random() * (width || 400),
      y: Math.random() * (height || 400),
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.25 - Math.random() * 0.55,
      size: 1 + Math.random() * 1.8,
      alpha: 0.25 + Math.random() * 0.55,
      color: Math.random() < 0.7 ? "#38bdf8" : "#facc15",
    }));

    let flashAlpha = 0;
    let nextStrikeAt = performance.now() + 450;

    const spawnBolt = () => {
      if (!width || !height) return;
      const isGold = Math.random() < 0.22;
      const startX = width * (0.14 + Math.random() * 0.72);
      const startY = -6;
      const centerX = width * 0.5;
      const centerY = height * 0.43;
      const hitLogo = Math.random() < 0.65;

      const endX = hitLogo
        ? centerX + (Math.random() - 0.5) * (width * 0.34)
        : startX + (Math.random() - 0.5) * (width * 0.35);
      const endY = hitLogo
        ? centerY + (Math.random() - 0.5) * (height * 0.22)
        : height * (0.55 + Math.random() * 0.28);

      const segments: BoltSegment[] = [];
      generateFractalBolt(startX, startY, endX, endY, width * 0.16, 2.2, 5, segments, true);

      bolts.push({
        segments,
        life: 0,
        maxLife: 18 + Math.random() * 14,
        color: isGold ? "#fef08a" : "#e0f2fe",
        glowColor: isGold ? "#facc15" : "#38bdf8",
        flicker: Math.random() < 0.6,
      });

      flashAlpha = Math.max(flashAlpha, isGold ? 0.16 : 0.24);
    };

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      // Flash atmosférico suave quando um raio cai
      if (flashAlpha > 0.005) {
        const grad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.36,
          10,
          width * 0.5,
          height * 0.42,
          width * 0.68,
        );
        grad.addColorStop(0, `rgba(56, 189, 248, ${flashAlpha})`);
        grad.addColorStop(0.55, `rgba(37, 99, 235, ${flashAlpha * 0.4})`);
        grad.addColorStop(1, "rgba(7, 9, 14, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        flashAlpha *= 0.86;
      }

      // Faíscas sutis flutuando
      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -5) {
          s.y = height + 5;
          s.x = Math.random() * width;
        }
        if (s.x < -5) s.x = width + 5;
        if (s.x > width + 5) s.x = -5;

        ctx.save();
        ctx.globalAlpha = s.alpha * (0.6 + 0.4 * Math.sin(now * 0.004 + s.x));
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dispara novos raios caindo do topo
      if (now >= nextStrikeAt) {
        spawnBolt();
        if (Math.random() < 0.35) {
          spawnBolt();
        }
        nextStrikeAt = now + 950 + Math.random() * 1700;
      }

      // Desenha raios com núcleo branco e brilho elétrico realista
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]!;
        b.life += 1;
        const progress = b.life / b.maxLife;
        if (progress >= 1) {
          bolts.splice(i, 1);
          continue;
        }

        let opacity = 1 - progress;
        if (b.flicker && b.life > 4 && b.life < 9) {
          opacity *= b.life % 2 === 0 ? 0.25 : 1;
        }

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Halo externo elétrico
        ctx.strokeStyle = b.glowColor;
        ctx.shadowColor = b.glowColor;
        ctx.shadowBlur = 18;
        ctx.globalAlpha = opacity * 0.75;
        for (const seg of b.segments) {
          ctx.lineWidth = seg.width * 2.1;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        }

        // Núcleo branco incandescente
        ctx.strokeStyle = b.color;
        ctx.shadowColor = "#ffffff";
        ctx.shadowBlur = 6;
        ctx.globalAlpha = opacity;
        for (const seg of b.segments) {
          ctx.lineWidth = Math.max(0.7, seg.width * 0.75);
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        }

        ctx.restore();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
