import { useRef, useEffect, useCallback, useState } from 'react';
import './LineEscapeGame.css';

// Game configuration
const CELL_SIZE = 50;
const LINE_WIDTH = 12;
const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#F1948A'];

// Types
interface Point {
  r: number;
  c: number;
}

interface Direction {
  dr: number;
  dc: number;
}

interface Line {
  id: number;
  points: Point[];
  dir: Direction;
  color: string;
}

type Grid = (number | null)[][];
type Difficulty = 'easy' | 'medium' | 'hard';

const DIRECTIONS: Direction[] = [
  { dr: -1, dc: 0 }, // Up
  { dr: 0, dc: 1 },  // Right
  { dr: 1, dc: 0 },  // Down
  { dr: 0, dc: -1 }  // Left
];

// Fisher-Yates shuffle algorithm for proper randomization
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Helper functions outside component (pure functions)
function checkPathClear(r: number, c: number, dir: Direction, currentGrid: Grid): boolean {
  if (currentGrid.length === 0) return true;
  const gridRows = currentGrid.length;
  const gridCols = currentGrid[0]?.length || 0;
  let curr = r + dir.dr;
  let curc = c + dir.dc;
  while (curr >= 0 && curr < gridRows && curc >= 0 && curc < gridCols) {
    if (currentGrid[curr][curc] !== null) return false;
    curr += dir.dr;
    curc += dir.dc;
  }
  return true;
}

function generateBody(head: Point, tempGrid: Grid, minLen: number, maxLen: number): Point[] | null {
  if (tempGrid.length === 0) return null;
  const gridRows = tempGrid.length;
  const gridCols = tempGrid[0]?.length || 0;
  const currentPoints = [head];
  
  // Temporarily mark grid to avoid self-intersection
  tempGrid[head.r][head.c] = -1;

  const targetLen = Math.floor(Math.random() * (maxLen - minLen + 1)) + minLen;
  
  for (let i = 0; i < targetLen - 1; i++) {
    const curr = currentPoints[currentPoints.length - 1];
    
    // Find available neighbors (up, down, left, right)
    const neighbors = [
      { r: curr.r - 1, c: curr.c },
      { r: curr.r + 1, c: curr.c },
      { r: curr.r, c: curr.c - 1 },
      { r: curr.r, c: curr.c + 1 }
    ].filter(n =>
      n.r >= 0 && n.r < gridRows &&
      n.c >= 0 && n.c < gridCols &&
      tempGrid[n.r][n.c] === null
    );

    if (neighbors.length === 0) break;

    const next = neighbors[Math.floor(Math.random() * neighbors.length)];
    tempGrid[next.r][next.c] = -1;
    currentPoints.push(next);
  }

  // Restore grid -1 state
  currentPoints.forEach(p => { tempGrid[p.r][p.c] = null; });

  if (currentPoints.length < 2) return null;

  return [...currentPoints].reverse();
}

function addLine(id: number, tempGrid: Grid, currentLines: Line[]): boolean {
  if (tempGrid.length === 0) return false;
  const gridRows = tempGrid.length;
  const gridCols = tempGrid[0]?.length || 0;
  
  // Proper Fisher-Yates shuffle for direction indices
  const dirIndices = shuffleArray([0, 1, 2, 3]);

  for (const dirIdx of dirIndices) {
    const exitDir = DIRECTIONS[dirIdx];

    // Find valid head positions
    const candidates: Point[] = [];
    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        if (tempGrid[r][c] === null && checkPathClear(r, c, exitDir, tempGrid)) {
          candidates.push({ r, c });
        }
      }
    }

    if (candidates.length === 0) continue;

    // Random pick a valid head
    const head = candidates[Math.floor(Math.random() * candidates.length)];

    // Generate body
    const points = generateBody(head, tempGrid, 3, 6);

    if (points) {
      const color = COLORS[(id - 1) % COLORS.length];
      const newLine: Line = {
        id,
        points,
        dir: exitDir,
        color
      };

      currentLines.push(newLine);

      // Mark grid
      points.forEach(p => {
        tempGrid[p.r][p.c] = id;
      });
      return true;
    }
  }
  return false;
}

function generateLevel(rows: number, cols: number): { grid: Grid; lines: Line[] } {
  const newGrid: Grid = Array(rows).fill(null).map(() => Array(cols).fill(null));
  const newLines: Line[] = [];

  const targetLines = Math.floor((rows * cols) / 3);
  let lineIdCounter = 1;

  for (let i = 0; i < targetLines * 2; i++) {
    const added = addLine(lineIdCounter, newGrid, newLines);
    if (added) {
      lineIdCounter++;
    }
  }

  return { grid: newGrid, lines: newLines };
}

function drawArrow(ctx: CanvasRenderingContext2D, r: number, c: number, dir: Direction, color: string) {
  const cx = c * CELL_SIZE + CELL_SIZE / 2;
  const cy = r * CELL_SIZE + CELL_SIZE / 2;
  const offset = CELL_SIZE / 3;

  ctx.fillStyle = color;
  ctx.beginPath();

  const tx = cx + dir.dc * offset;
  const ty = cy + dir.dr * offset;

  ctx.save();
  ctx.translate(tx, ty);
  let angle = 0;
  if (dir.dc === 1) angle = 0;
  else if (dir.dr === 1) angle = Math.PI / 2;
  else if (dir.dc === -1) angle = Math.PI;
  else if (dir.dr === -1) angle = -Math.PI / 2;

  ctx.rotate(angle);

  ctx.moveTo(5, 0);
  ctx.lineTo(-5, 5);
  ctx.lineTo(-5, -5);
  ctx.fill();
  ctx.restore();

  // Draw small circle at head
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'white';
  ctx.fill();
}

function getGridSizeFromDifficulty(difficulty: Difficulty): { rows: number; cols: number } {
  switch (difficulty) {
    case 'easy':
      return { rows: 6, cols: 6 };
    case 'hard':
      return { rows: 10, cols: 10 };
    default:
      return { rows: 8, cols: 8 };
  }
}

function LineEscapeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [gameState, setGameState] = useState(() => {
    const { rows, cols } = getGridSizeFromDifficulty('medium');
    const { grid, lines } = generateLevel(rows, cols);
    return {
      lines,
      grid,
      gridSize: { rows, cols },
      status: `剩余线条: ${lines.length}`,
      statusColor: '#555'
    };
  });
  const [isAnimating, setIsAnimating] = useState(false);

  // Initialize game
  const initGame = useCallback(() => {
    const { rows, cols } = getGridSizeFromDifficulty(difficulty);
    const { grid: newGrid, lines: newLines } = generateLevel(rows, cols);
    setGameState({
      lines: newLines,
      grid: newGrid,
      gridSize: { rows, cols },
      status: `剩余线条: ${newLines.length}`,
      statusColor: '#555'
    });
  }, [difficulty]);

  // Draw the game
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { lines, gridSize } = gameState;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw grid background
    ctx.strokeStyle = '#eee';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= gridSize.cols; i++) {
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, canvas.height);
    }
    for (let i = 0; i <= gridSize.rows; i++) {
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(canvas.width, i * CELL_SIZE);
    }
    ctx.stroke();

    // Draw lines
    lines.forEach(line => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = LINE_WIDTH;
      ctx.strokeStyle = line.color;

      ctx.beginPath();
      const start = line.points[0];
      ctx.moveTo(start.c * CELL_SIZE + CELL_SIZE / 2, start.r * CELL_SIZE + CELL_SIZE / 2);

      for (let i = 1; i < line.points.length; i++) {
        const p = line.points[i];
        ctx.lineTo(p.c * CELL_SIZE + CELL_SIZE / 2, p.r * CELL_SIZE + CELL_SIZE / 2);
      }
      ctx.stroke();

      // Draw arrow at head
      const head = line.points[line.points.length - 1];
      drawArrow(ctx, head.r, head.c, line.dir, line.color);
    });
  }, [gameState]);

  // Shake canvas effect using CSS animation class
  const shakeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    canvas.classList.add('shake');
    // Remove the class after animation completes
    const handleAnimationEnd = () => {
      canvas.classList.remove('shake');
      canvas.removeEventListener('animationend', handleAnimationEnd);
    };
    canvas.addEventListener('animationend', handleAnimationEnd);
  }, []);

  // Attempt to remove a line
  const attemptRemoveLine = useCallback((id: number) => {
    const { lines, grid } = gameState;
    const lineIndex = lines.findIndex(l => l.id === id);
    if (lineIndex === -1) return;

    const line = lines[lineIndex];
    const head = line.points[line.points.length - 1];

    if (checkPathClear(head.r, head.c, line.dir, grid)) {
      // Success - remove line
      setIsAnimating(true);

      // Clear grid occupation
      const newGrid = grid.map(row => [...row]);
      line.points.forEach(p => { newGrid[p.r][p.c] = null; });

      // Remove from lines array
      const newLines = lines.filter((_, i) => i !== lineIndex);

      const count = newLines.length;
      setGameState(prev => ({
        ...prev,
        grid: newGrid,
        lines: newLines,
        status: count === 0 ? '🎉 胜利！所有线条已消除！' : `剩余线条: ${count}`,
        statusColor: count === 0 ? '#4CAF50' : '#555'
      }));

      setIsAnimating(false);
    } else {
      // Blocked - shake effect
      shakeCanvas();
    }
  }, [gameState, shakeCanvas]);

  // Handle click
  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isAnimating) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const { grid, gridSize } = gameState;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const c = Math.floor(x / CELL_SIZE);
    const r = Math.floor(y / CELL_SIZE);

    if (r >= 0 && r < gridSize.rows && c >= 0 && c < gridSize.cols) {
      const lineId = grid[r]?.[c] ?? null;
      if (lineId) {
        attemptRemoveLine(lineId);
      }
    }
  }, [gameState, isAnimating, attemptRemoveLine]);

  // Draw whenever game state changes
  useEffect(() => {
    draw();
  }, [draw]);

  const { gridSize, status, statusColor } = gameState;

  return (
    <div className="line-escape-game">
      <h1>线条逃脱 (Line Escape)</h1>

      <div className="controls">
        <span>难度: </span>
        <select 
          id="difficulty" 
          value={difficulty} 
          onChange={(e) => setDifficulty(e.target.value as Difficulty)}
        >
          <option value="easy">简单 (6x6)</option>
          <option value="medium">中等 (8x8)</option>
          <option value="hard">困难 (10x10)</option>
        </select>
        <button onClick={initGame}>新游戏</button>
      </div>

      <div className="game-container">
        <canvas
          ref={canvasRef}
          width={gridSize.cols * CELL_SIZE}
          height={gridSize.rows * CELL_SIZE}
          onClick={handleClick}
        />
      </div>
      <div className="status" style={{ color: statusColor }}>{status}</div>
    </div>
  );
}

export default LineEscapeGame;
