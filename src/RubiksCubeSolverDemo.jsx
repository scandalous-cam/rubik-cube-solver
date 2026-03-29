import React, { useEffect, useMemo, useRef, useState } from "react";
import Cube from "cubejs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ── Constants ──────────────────────────────────────────────────────────────────

const FACE_ORDER = ["U", "R", "F", "D", "L", "B"];

const FACE_COLORS = {
  U: "bg-white border-gray-400",
  R: "bg-red-500 border-red-700",
  F: "bg-green-500 border-green-700",
  D: "bg-yellow-300 border-yellow-500",
  L: "bg-orange-500 border-orange-700",
  B: "bg-blue-500 border-blue-700",
};

// Hex values matching the Tailwind classes above (used for inline 3D sticker styles)
const STICKER_HEX = {
  U: "#ffffff",
  R: "#ef4444",
  F: "#22c55e",
  D: "#fde047",
  L: "#f97316",
  B: "#3b82f6",
};

const COLOR_LABELS = {
  U: "White",
  R: "Red",
  F: "Green",
  D: "Yellow",
  L: "Orange",
  B: "Blue",
};

const SOLVED = {
  U: Array(9).fill("U"),
  R: Array(9).fill("R"),
  F: Array(9).fill("F"),
  D: Array(9).fill("D"),
  L: Array(9).fill("L"),
  B: Array(9).fill("B"),
};

const DEMO_SOLUTION = ["U'", "R'"];
const DEMO_SCRAMBLE = ["R", "U"];
const FACE_INDEX_GUIDE = [[0, 1, 2], [3, 4, 5], [6, 7, 8]];
const SPEED_OPTIONS = [
  { label: "0.5×", value: 0.5 },
  { label: "1×", value: 1 },
  { label: "2×", value: 2 },
  { label: "4×", value: 4 },
];

// 3D cube geometry
const CUBE_SIZE = 162;
const HALF = CUBE_SIZE / 2;
const FACE_TRANSFORMS_3D = {
  U: `rotateX(90deg) translateZ(${HALF}px)`,
  D: `rotateX(-90deg) translateZ(${HALF}px)`,
  F: `translateZ(${HALF}px)`,
  B: `rotateY(180deg) translateZ(${HALF}px)`,
  R: `rotateY(90deg) translateZ(${HALF}px)`,
  L: `rotateY(-90deg) translateZ(${HALF}px)`,
};

// ── Cube logic ─────────────────────────────────────────────────────────────────

function cloneCube(cube) {
  return { U: [...cube.U], R: [...cube.R], F: [...cube.F], D: [...cube.D], L: [...cube.L], B: [...cube.B] };
}

function rotateFaceCW(face) {
  return [face[6], face[3], face[0], face[7], face[4], face[1], face[8], face[5], face[2]];
}

function cycleEdges(cube, move) {
  const next = cloneCube(cube);
  const get = (face, idxs) => idxs.map((i) => cube[face][i]);
  const set = (face, idxs, vals) => idxs.forEach((i, k) => (next[face][i] = vals[k]));

  if (move === "U") {
    next.U = rotateFaceCW(cube.U);
    const f = get("F", [0, 1, 2]); const r = get("R", [0, 1, 2]);
    const b = get("B", [0, 1, 2]); const l = get("L", [0, 1, 2]);
    set("R", [0, 1, 2], f); set("B", [0, 1, 2], r);
    set("L", [0, 1, 2], b); set("F", [0, 1, 2], l);
  }
  if (move === "D") {
    next.D = rotateFaceCW(cube.D);
    const f = get("F", [6, 7, 8]); const l = get("L", [6, 7, 8]);
    const b = get("B", [6, 7, 8]); const r = get("R", [6, 7, 8]);
    set("L", [6, 7, 8], f); set("B", [6, 7, 8], l);
    set("R", [6, 7, 8], b); set("F", [6, 7, 8], r);
  }
  if (move === "F") {
    next.F = rotateFaceCW(cube.F);
    const u = get("U", [6, 7, 8]); const r = get("R", [0, 3, 6]);
    const d = get("D", [2, 1, 0]); const l = get("L", [8, 5, 2]);
    set("R", [0, 3, 6], u); set("D", [2, 1, 0], r);
    set("L", [8, 5, 2], d); set("U", [6, 7, 8], l);
  }
  if (move === "B") {
    next.B = rotateFaceCW(cube.B);
    const u = get("U", [2, 1, 0]); const l = get("L", [0, 3, 6]);
    const d = get("D", [6, 7, 8]); const r = get("R", [8, 5, 2]);
    set("L", [0, 3, 6], u); set("D", [6, 7, 8], l);
    set("R", [8, 5, 2], d); set("U", [2, 1, 0], r);
  }
  if (move === "R") {
    next.R = rotateFaceCW(cube.R);
    const u = get("U", [2, 5, 8]); const f = get("F", [2, 5, 8]);
    const d = get("D", [2, 5, 8]); const b = get("B", [6, 3, 0]);
    set("F", [2, 5, 8], u); set("D", [2, 5, 8], f);
    set("B", [6, 3, 0], d); set("U", [2, 5, 8], b);
  }
  if (move === "L") {
    next.L = rotateFaceCW(cube.L);
    const u = get("U", [0, 3, 6]); const b = get("B", [8, 5, 2]);
    const d = get("D", [0, 3, 6]); const f = get("F", [0, 3, 6]);
    set("B", [8, 5, 2], u); set("D", [0, 3, 6], b);
    set("F", [0, 3, 6], d); set("U", [0, 3, 6], f);
  }
  return next;
}

function applyMove(cube, move) {
  const base = move[0];
  const suffix = move.slice(1);
  let times = suffix === "2" ? 2 : suffix === "'" ? 3 : 1;
  let cur = cloneCube(cube);
  for (let i = 0; i < times; i++) cur = cycleEdges(cur, base);
  return cur;
}

function applyMoves(cube, moves) {
  return moves.reduce((acc, m) => applyMove(acc, m), cube);
}

function invertMove(move) {
  if (move.endsWith("2")) return move;
  if (move.endsWith("'")) return move[0];
  return `${move}'`;
}

function inverseSequence(moves) {
  return [...moves].reverse().map(invertMove);
}

function randomScramble(length = 12) {
  const bases = ["U", "R", "F", "D", "L", "B"];
  const suffixes = ["", "'", "2"];
  const out = [];
  while (out.length < length) {
    const base = bases[Math.floor(Math.random() * bases.length)];
    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
    if (!out.length || out[out.length - 1][0] !== base) out.push(`${base}${suffix}`);
  }
  return out;
}

function cubeToFaceletString(cube) {
  return FACE_ORDER.map((f) => cube[f].join("")).join("");
}

function movesToMotorCommands(moves) {
  return moves.map((move) => ({
    face: move[0],
    turns: move.endsWith("2") ? 2 : move.endsWith("'") ? -1 : 1,
  }));
}

// ── 3D Cube component ──────────────────────────────────────────────────────────

function RubiksCube3D({ cube, editable, onPaint }) {
  const [rotX, setRotX] = useState(-22);
  const [rotY, setRotY] = useState(38);
  const [isGrabbing, setIsGrabbing] = useState(false);
  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e) => {
      if (!isDragging.current) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const dx = clientX - lastPos.current.x;
      const dy = clientY - lastPos.current.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasDragged.current = true;
      setRotY((p) => p + dx * 0.5);
      setRotX((p) => Math.max(-88, Math.min(88, p - dy * 0.5)));
      lastPos.current = { x: clientX, y: clientY };
    };
    const onUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      setIsGrabbing(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const handlePointerDown = (e) => {
    isDragging.current = true;
    hasDragged.current = false;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setIsGrabbing(true);
    e.preventDefault();
  };

  const handleStickerClick = (face, idx) => {
    if (hasDragged.current || !editable || idx === 4) return;
    onPaint(face, idx);
  };

  const PAD = 48; // padding around cube inside the stage

  return (
    <div className="flex flex-col items-center gap-3">
      {/*
        CRITICAL RULES for CSS 3D:
        1. The element with `perspective` must be an ancestor of the preserve-3d element.
        2. NO ancestor between them may have: overflow≠visible, opacity<1, filter, will-change:transform, isolation.
        3. The cube div must have position:relative so absolute-positioned faces resolve against it.
      */}
      <div
        style={{
          /* perspective lives here — direct parent of the scene */
          perspective: "800px",
          perspectiveOrigin: "50% 50%",
          width: `${CUBE_SIZE + PAD * 2}px`,
          height: `${CUBE_SIZE + PAD * 2}px`,
          /* dark stage background — no border-radius+overflow trick needed */
          background: "radial-gradient(ellipse at 40% 35%, #1e293b 0%, #0f172a 100%)",
          borderRadius: "16px",
          cursor: isGrabbing ? "grabbing" : "grab",
          userSelect: "none",
          /* display:flex to center the cube */
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        onPointerDown={handlePointerDown}
      >
        {/* The rotating cube — position:relative so child faces use it as containing block */}
        <div
          style={{
            position: "relative",
            width: `${CUBE_SIZE}px`,
            height: `${CUBE_SIZE}px`,
            transformStyle: "preserve-3d",
            transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
          }}
        >
          {Object.entries(FACE_TRANSFORMS_3D).map(([face, transform]) => (
            <div
              key={face}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                transform,
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                backgroundColor: "#0f172a",
                borderRadius: "10px",
                padding: "7px",
                boxSizing: "border-box",
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "5px",
              }}
            >
              {cube[face].map((sticker, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={!editable || idx === 4}
                  onClick={() => handleStickerClick(face, idx)}
                  title={editable && idx !== 4 ? `Paint ${COLOR_LABELS[sticker]}` : undefined}
                  style={{
                    backgroundColor: STICKER_HEX[sticker],
                    borderRadius: "5px",
                    border: "none",
                    cursor: editable && idx !== 4 ? "pointer" : "default",
                    transition: "background-color 0.18s ease",
                    boxShadow: "inset 0 -2px 0 rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.35)",
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span>Drag to rotate</span>
        {editable && (
          <>
            <span className="opacity-40">·</span>
            <span>Click stickers to paint</span>
          </>
        )}
        <span className="opacity-40">·</span>
        <button
          type="button"
          onClick={() => { setRotX(-22); setRotY(38); }}
          className="font-medium text-blue-400 transition-colors hover:text-blue-300"
        >
          Reset view
        </button>
      </div>
    </div>
  );
}

// ── 2D Net components ──────────────────────────────────────────────────────────

function Tile({ value, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={COLOR_LABELS[value]}
      className={`h-8 w-8 rounded-sm border transition-all duration-150 ${FACE_COLORS[value]} ${
        disabled ? "cursor-default" : "cursor-pointer hover:scale-110 hover:shadow-md relative z-10"
      }`}
    />
  );
}

function Face({ label, tiles, editable = false, onPaint }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-2 shadow-sm">
        {tiles.map((tile, idx) => (
          <Tile
            key={`${label}-${idx}`}
            value={tile}
            disabled={!editable || idx === 4}
            onClick={editable && idx !== 4 ? () => onPaint(label, idx) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

function CubeNet({ cube, editable = false, onPaint }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Face label="U" tiles={cube.U} editable={editable} onPaint={onPaint} />
      <div className="grid grid-cols-4 gap-3">
        <Face label="L" tiles={cube.L} editable={editable} onPaint={onPaint} />
        <Face label="F" tiles={cube.F} editable={editable} onPaint={onPaint} />
        <Face label="R" tiles={cube.R} editable={editable} onPaint={onPaint} />
        <Face label="B" tiles={cube.B} editable={editable} onPaint={onPaint} />
      </div>
      <Face label="D" tiles={cube.D} editable={editable} onPaint={onPaint} />
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function RubiksCubeSolverDemo() {
  const [cube, setCube] = useState(() => cloneCube(SOLVED));
  const [baseCube, setBaseCube] = useState(() => cloneCube(SOLVED));
  const [paintHistory, setPaintHistory] = useState([]);
  const [scramble, setScramble] = useState(DEMO_SCRAMBLE.join(" "));
  const [solution, setSolution] = useState(DEMO_SOLUTION.join(" "));
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState("U");
  const [solverReady, setSolverReady] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1);
  const [copiedKey, setCopiedKey] = useState(null);
  const [view, setView] = useState("3d");

  const actionsRef = useRef({});
  const currentCmdRef = useRef(null);

  useEffect(() => {
    try {
      Cube.initSolver();
      setSolverReady(true);
    } catch {
      setStatusMessage("Solver library could not initialize in this preview.");
    }
  }, []);

  const scrambleMoves = useMemo(
    () => (scramble.trim() ? scramble.trim().split(/\s+/) : []),
    [scramble]
  );
  const solutionMoves = useMemo(
    () => (solution.trim() ? solution.trim().split(/\s+/) : []),
    [solution]
  );
  const motorCommands = useMemo(() => movesToMotorCommands(solutionMoves), [solutionMoves]);

  const colorCounts = useMemo(() => {
    const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
    FACE_ORDER.forEach((f) => cube[f].forEach((s) => counts[s]++));
    return counts;
  }, [cube]);

  const isColorCountValid = Object.values(colorCounts).every((c) => c === 9);
  const faceletString = cubeToFaceletString(cube);
  const isSolved = faceletString === "UUUUUUUUURRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
  const progress = solutionMoves.length > 0 ? (stepIndex / solutionMoves.length) * 100 : 0;

  // Auto-play: chained timeouts that re-fire on stepIndex change
  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= solutionMoves.length) { setIsPlaying(false); return; }
    const timer = setTimeout(() => {
      setCube((prev) => applyMove(prev, solutionMoves[stepIndex]));
      setStepIndex((prev) => prev + 1);
    }, 1000 / playSpeed);
    return () => clearTimeout(timer);
  }, [isPlaying, stepIndex, solutionMoves, playSpeed]);

  // Auto-scroll current machine command into view
  useEffect(() => {
    currentCmdRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [stepIndex]);

  // Step helpers stored in ref so keyboard handler is always current
  const stepForward = () => {
    if (stepIndex >= solutionMoves.length) return;
    setCube((prev) => applyMove(prev, solutionMoves[stepIndex]));
    setStepIndex((prev) => prev + 1);
  };
  const stepBackward = () => {
    if (stepIndex <= 0) return;
    setIsPlaying(false);
    const ni = stepIndex - 1;
    setCube(applyMoves(cloneCube(baseCube), solutionMoves.slice(0, ni)));
    setStepIndex(ni);
  };
  const jumpToStep = (idx) => {
    setIsPlaying(false);
    setCube(applyMoves(cloneCube(baseCube), solutionMoves.slice(0, idx)));
    setStepIndex(idx);
  };

  actionsRef.current = { stepForward, stepBackward };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") { e.preventDefault(); actionsRef.current.stepForward(); }
      if (e.key === "ArrowLeft")  { e.preventDefault(); actionsRef.current.stepBackward(); }
      if (e.key === " ")          { e.preventDefault(); setIsPlaying((p) => !p); }
      const num = parseInt(e.key);
      if (num >= 1 && num <= 6) setSelectedColor(FACE_ORDER[num - 1]);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };

  // ── Cube actions ─────────────────────────────────────────────────────────────

  const setBase = (c) => { setBaseCube(c); setCube(c); setStepIndex(0); setIsPlaying(false); };

  const loadScramble = () => setBase(applyMoves(cloneCube(SOLVED), scrambleMoves));

  const generateRandom = () => {
    const moves = randomScramble(12);
    setScramble(moves.join(" "));
    const scrambled = applyMoves(cloneCube(SOLVED), moves);
    setBase(scrambled);
    setSolution(inverseSequence(moves).join(" "));
    setPaintHistory([]);
  };

  const demoPreset = () => {
    setScramble(DEMO_SCRAMBLE.join(" "));
    setSolution(DEMO_SOLUTION.join(" "));
    setBase(applyMoves(cloneCube(SOLVED), DEMO_SCRAMBLE));
    setPaintHistory([]);
  };

  const reset = () => {
    setBase(cloneCube(SOLVED));
    setStatusMessage("");
    setPaintHistory([]);
  };

  const paintSticker = (face, idx) => {
    setPaintHistory((h) => [...h, cloneCube(cube)]);
    setCube((prev) => { const n = cloneCube(prev); n[face][idx] = selectedColor; return n; });
  };

  const undoPaint = () => {
    if (!paintHistory.length) return;
    setCube(paintHistory[paintHistory.length - 1]);
    setPaintHistory((h) => h.slice(0, -1));
  };

  const solveFromColors = () => {
    if (!isColorCountValid) { setStatusMessage("Each color must appear exactly 9 times."); return; }
    if (!solverReady) { setStatusMessage("Solver not ready yet."); return; }
    try {
      const solved = Cube.fromString(faceletString).solve();
      setBaseCube(cloneCube(cube));
      setSolution(solved);
      setStepIndex(0);
      setIsPlaying(false);
      setStatusMessage("Solution generated from your painted cube.");
    } catch {
      setStatusMessage("Not a valid solvable 3×3 state in this orientation.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">

        {/* ── Left column ──────────────────────────────────────────────────── */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="text-2xl">Rubik's Cube Solver Demo</CardTitle>
                <p className="mt-1 text-sm text-slate-500">
                  Scramble → solve → step through machine commands.
                </p>
              </div>
              {isSolved && (
                <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                  ✓ Solved
                </span>
              )}
            </div>

            {/* Keyboard hints */}
            <div className="rounded-xl bg-blue-50 p-3 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Keyboard: </span>
              <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono shadow-sm">←</kbd> back &nbsp;
              <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono shadow-sm">→</kbd> forward &nbsp;
              <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono shadow-sm">Space</kbd> play/pause &nbsp;
              <kbd className="rounded border bg-white px-1.5 py-0.5 font-mono shadow-sm">1–6</kbd> color
            </div>
          </CardHeader>

          <CardContent className="space-y-5">

            {/* View toggle */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
              {["3d", "net"].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${
                    view === v
                      ? "bg-white shadow text-slate-900"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {v === "3d" ? "3D View" : "Net View"}
                </button>
              ))}
            </div>

            {/* Cube visualization */}
            {view === "3d" ? (
              <RubiksCube3D cube={cube} editable onPaint={paintSticker} />
            ) : (
              <CubeNet cube={cube} editable onPaint={paintSticker} />
            )}

            {/* Color picker */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-medium text-slate-700">Paint color</div>
                <button
                  type="button"
                  disabled={!paintHistory.length}
                  onClick={undoPaint}
                  className="flex items-center gap-1 text-xs text-slate-500 transition-colors hover:text-slate-800 disabled:opacity-40"
                >
                  ↩ Undo
                  {paintHistory.length > 0 && (
                    <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-xs tabular-nums">
                      {paintHistory.length}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap gap-2 rounded-xl bg-slate-100 p-3">
                {FACE_ORDER.map((face, i) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => setSelectedColor(face)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-all ${
                      selectedColor === face
                        ? "border-slate-900 bg-white shadow-sm"
                        : "border-transparent bg-slate-200 hover:bg-white"
                    }`}
                  >
                    <span className={`h-4 w-4 rounded-full border ${FACE_COLORS[face]}`} />
                    <span className="font-mono text-xs text-slate-400">{i + 1}</span>
                    {face} · {COLOR_LABELS[face]}
                  </button>
                ))}
              </div>
            </div>

            {/* Cube action buttons */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <Button onClick={demoPreset} variant="outline">Load demo</Button>
              <Button onClick={generateRandom} variant="secondary">Random scramble</Button>
              <Button onClick={loadScramble} variant="secondary">Apply scramble</Button>
              <Button onClick={reset} variant="outline">Reset solved</Button>
              <Button onClick={solveFromColors} disabled={!isColorCountValid || !solverReady}>
                {solverReady ? "Solve painted" : "Loading…"}
              </Button>
            </div>

            {/* Color counts */}
            <div className="rounded-xl bg-emerald-50 p-4">
              <div className="mb-2 text-sm font-semibold text-slate-900">Color counts</div>
              <div className="flex flex-wrap gap-2">
                {FACE_ORDER.map((face) => (
                  <span
                    key={face}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      colorCounts[face] === 9
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {face}: {colorCounts[face]}/9
                  </span>
                ))}
              </div>
              {statusMessage && (
                <div className="mt-3 rounded-lg bg-white p-3 text-sm text-slate-700">
                  {statusMessage}
                </div>
              )}
            </div>

            {/* Scramble / Solution inputs */}
            <div className="grid gap-3">
              <div>
                <div className="mb-1.5 text-sm font-medium text-slate-700">Scramble sequence</div>
                <Input value={scramble} onChange={(e) => setScramble(e.target.value)} placeholder="e.g. R U R' U'" />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <div className="text-sm font-medium text-slate-700">Solution sequence</div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(solution, "solution")}
                    className="text-xs text-slate-500 transition-colors hover:text-slate-800"
                  >
                    {copiedKey === "solution" ? "✓ Copied!" : "Copy"}
                  </button>
                </div>
                <Input
                  value={solution}
                  onChange={(e) => { setSolution(e.target.value); setStepIndex(0); setIsPlaying(false); }}
                  placeholder="e.g. U' R'"
                />
              </div>
            </div>

            {/* Playback controls */}
            <div className="space-y-3 rounded-xl bg-slate-100 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" disabled={stepIndex === 0} onClick={() => jumpToStep(0)} title="Back to start">
                  ⏮
                </Button>
                <Button variant="outline" disabled={stepIndex === 0} onClick={stepBackward} title="Step back (←)">
                  ◀ Back
                </Button>
                <Button disabled={!solutionMoves.length} onClick={() => setIsPlaying((p) => !p)} className="min-w-24">
                  {isPlaying ? "⏸ Pause" : "▶ Play"}
                </Button>
                <Button variant="secondary" disabled={stepIndex >= solutionMoves.length} onClick={stepForward} title="Step forward (→)">
                  Next ▶
                </Button>
                <Button
                  variant="secondary"
                  disabled={stepIndex >= solutionMoves.length}
                  onClick={() => {
                    setIsPlaying(false);
                    setCube((prev) => applyMoves(prev, solutionMoves.slice(stepIndex)));
                    setStepIndex(solutionMoves.length);
                  }}
                >
                  Skip all ⏭
                </Button>
              </div>

              {/* Speed */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-600">Speed:</span>
                {SPEED_OPTIONS.map(({ label, value }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPlaySpeed(value)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      playSpeed === value ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Move {stepIndex} / {solutionMoves.length}</span>
                  <span>{solutionMoves.length > 0 ? `${Math.round(progress)}%` : "—"}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-300">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Right column ──────────────────────────────────────────────────── */}
        <div className="space-y-6">

          {/* Move pills */}
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Move sequence</CardTitle>
              <p className="text-xs text-slate-500">Click any move to jump to that step.</p>
            </CardHeader>
            <CardContent>
              {solutionMoves.length === 0 ? (
                <p className="text-sm text-slate-400">No solution loaded.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {solutionMoves.map((move, idx) => (
                    <button
                      key={`${move}-${idx}`}
                      type="button"
                      onClick={() => jumpToStep(idx)}
                      className={`rounded-full px-3 py-1 text-sm font-medium transition-all hover:scale-105 ${
                        idx < stepIndex
                          ? "bg-emerald-100 text-emerald-700"
                          : idx === stepIndex
                          ? "bg-blue-200 text-blue-800 ring-2 ring-blue-400"
                          : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                      }`}
                    >
                      {idx + 1}. {move}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Machine commands */}
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Machine commands</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-h-56 space-y-1 overflow-y-auto pr-1 font-mono text-sm">
                {motorCommands.length === 0 ? (
                  <p className="font-sans text-sm text-slate-400">No commands yet.</p>
                ) : (
                  motorCommands.map((cmd, idx) => (
                    <div
                      key={idx}
                      ref={idx === stepIndex ? currentCmdRef : null}
                      onClick={() => jumpToStep(idx)}
                      className={`cursor-pointer rounded-lg px-3 py-2 transition-colors ${
                        idx < stepIndex
                          ? "bg-emerald-50 text-emerald-700"
                          : idx === stepIndex
                          ? "bg-blue-100 text-blue-800 font-semibold ring-1 ring-blue-300"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <span className="mr-2 select-none text-slate-400">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      TURN {cmd.face}{" "}
                      {cmd.turns === 1 ? "CW" : cmd.turns === -1 ? "CCW" : "180°"}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Cube state */}
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Cube state</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-slate-600">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-medium text-slate-800">Facelet string</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(faceletString, "facelet")}
                    className="text-xs text-slate-500 transition-colors hover:text-slate-800"
                  >
                    {copiedKey === "facelet" ? "✓ Copied!" : "Copy"}
                  </button>
                </div>
                <code className="block break-all rounded-lg bg-slate-100 px-3 py-2 text-xs leading-relaxed">
                  {faceletString}
                </code>
              </div>

              <div className="rounded-xl bg-amber-50 p-3 text-xs">
                <div className="mb-1.5 font-semibold text-amber-800">Sticker index per face</div>
                <div className="grid w-fit grid-cols-3 gap-0.5 rounded-lg bg-white p-1.5 font-mono shadow-sm">
                  {FACE_INDEX_GUIDE.flat().map((n) => (
                    <div key={n} className="flex h-6 w-6 items-center justify-center rounded border bg-slate-50 text-xs">
                      {n}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-slate-600">
                  Order: <span className="font-mono">U R F D L B</span>, 9 stickers each.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
