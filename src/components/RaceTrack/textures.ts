import { useMemo } from 'react';
import { canvasTex, mulberry32 } from './utils';

/* ═══════════════════════════════════════════════════════════════
   TEXTURES
═══════════════════════════════════════════════════════════════ */

function useDirtTexture() {
  return useMemo(() => canvasTex(512, 512, (ctx) => {
    // Base: đất nện vàng nâu
    ctx.fillStyle = '#C79A62';
    ctx.fillRect(0, 0, 512, 512);

    const rnd = mulberry32(42);
    // Lốm đốm đất sậm
    for (let i = 0; i < 1200; i++) {
      const x = rnd() * 512, y = rnd() * 512;
      const r = 1 + rnd() * 4;
      ctx.fillStyle = rnd() > 0.5 ? '#A07840' : '#B08850';
      ctx.beginPath(); ctx.ellipse(x, y, r, r*0.6, rnd()*Math.PI, 0, Math.PI*2);
      ctx.fill();
    }
    // Rơm rải ngẫu nhiên
    ctx.strokeStyle = '#D4B464';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 300; i++) {
      const x = rnd()*512, y = rnd()*512;
      const len = 8 + rnd()*20;
      const angle = rnd()*Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle)*len, y + Math.sin(angle)*len);
      ctx.stroke();
    }
    // Vệt bánh xe mờ dọc theo track
    ctx.strokeStyle = 'rgba(90,60,20,0.18)';
    ctx.lineWidth = 14;
    for (const yz of [170, 342]) {
      ctx.beginPath(); ctx.moveTo(0, yz); ctx.lineTo(512, yz); ctx.stroke();
    }
  }), []);
}

function useGrassTexture() {
  return useMemo(() => canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#5a9e44';
    ctx.fillRect(0, 0, 256, 256);
    const rnd = mulberry32(77);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#4e8f3a' : '#6ab050';
      ctx.fillRect(rnd()*256, rnd()*256, 2+rnd()*4, 2+rnd()*3);
    }
  }), []);
}

function useCheckerTex() {
  return useMemo(() => canvasTex(128, 128, (ctx) => {
    const cell = 16;
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
      ctx.fillStyle = (x+y)%2===0 ? '#fff' : '#222';
      ctx.fillRect(x*cell, y*cell, cell, cell);
    }
  }), []);
}

function useFlagTex(label: string, color: string) {
  return useMemo(() => canvasTex(256, 192, (ctx) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(256,0); ctx.lineTo(256,192); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.font = 'bold 90px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 100, 100);
  }), [label, color]);
}
export { useDirtTexture, useGrassTexture, useCheckerTex, useFlagTex };
