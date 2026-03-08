/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Play, 
  RotateCcw, 
  Square, 
  Flame, 
  Skull, 
  Target, 
  User, 
  Code, 
  Settings2,
  ChevronRight,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---

type CellType = 'empty' | 'wall' | 'lava' | 'enemy' | 'start' | 'goal';

interface Cell {
  x: number;
  y: number;
  type: CellType;
  g: number;
  h: number;
  f: number;
  parent?: { x: number; y: number };
  isPath?: boolean;
  isVisited?: boolean;
  isCurrent?: boolean;
  isOpen?: boolean;
}

const GRID_SIZE = 15;

const CPP_CODE = `
#include <iostream>
#include <vector>
#include <queue>
#include <stack>
#include <cmath>
#include <algorithm>
#include <random>

struct Node {
    int x, y;
    int g, h, f;
    Node* parent;
    Node(int x, int y, int g, int h, Node* p = nullptr) : x(x), y(y), g(g), h(h), f(g+h), parent(p) {}
};

// --- A* Search ---
std::vector<std::pair<int, int>> aStar(...) {
    auto compare = [](Node* a, Node* b) { return a->f > b->f; };
    std::priority_queue<Node*, std::vector<Node*>, decltype(compare)> frontier(compare);
    // ... logic ...
}

// --- Breadth First Search ---
std::vector<std::pair<int, int>> bfs(...) {
    std::queue<Node*> frontier;
    frontier.push(new Node(start.x, start.y, 0, 0));
    // ... logic (FIFO) ...
}

// --- Depth First Search ---
std::vector<std::pair<int, int>> dfs(...) {
    std::stack<Node*> frontier;
    frontier.push(new Node(start.x, start.y, 0, 0));
    // ... logic (LIFO) ...
}

// --- Random Search ---
std::vector<std::pair<int, int>> randomSearch(...) {
    std::vector<Node*> frontier;
    // Pick random index from frontier vector
}
`.trim();

// --- Components ---

type Algorithm = 'astar' | 'bfs' | 'dfs' | 'random';

export default function App() {
  const [startPos, setStartPos] = useState({ x: 1, y: 1 });
  const [goalPos, setGoalPos] = useState({ x: 13, y: 13 });
  const [grid, setGrid] = useState<Cell[][]>(() => {
    const initialGrid: Cell[][] = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      const row: Cell[] = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        let type: CellType = 'empty';
        if (x === 1 && y === 1) type = 'start';
        else if (x === 13 && y === 13) type = 'goal';
        row.push({ x, y, type, g: 0, h: 0, f: 0 });
      }
      initialGrid.push(row);
    }
    return initialGrid;
  });

  const [brush, setBrush] = useState<CellType>('wall');
  const [algorithm, setAlgorithm] = useState<Algorithm>('astar');
  const [isRunning, setIsRunning] = useState(false);
  const [activeTab, setActiveTab] = useState<'visualizer' | 'code'>('visualizer');
  const [speed, setSpeed] = useState(50);
  const [stats, setStats] = useState({ explored: 0, pathLength: 0 });

  const resetGrid = () => {
    setGrid(prev => prev.map(row => row.map(cell => ({
      ...cell,
      g: 0, h: 0, f: 0,
      parent: undefined,
      isPath: false,
      isVisited: false,
      isCurrent: false,
      isOpen: false
    }))));
    setIsRunning(false);
    setStats({ explored: 0, pathLength: 0 });
  };

  const clearObstacles = () => {
    setGrid(prev => prev.map(row => row.map(cell => ({
      ...cell,
      type: (cell.type === 'start' || cell.type === 'goal') ? cell.type : 'empty',
      g: 0, h: 0, f: 0,
      parent: undefined,
      isPath: false,
      isVisited: false,
      isCurrent: false,
      isOpen: false
    }))));
    setStats({ explored: 0, pathLength: 0 });
  };

  const handleCellClick = (x: number, y: number) => {
    if (isRunning) return;
    
    setGrid(prev => {
      const newGrid = prev.map(row => row.map(cell => ({ ...cell })));
      const cell = newGrid[y][x];

      if (brush === 'start') {
        const oldStart = newGrid[startPos.y][startPos.x];
        if (oldStart) oldStart.type = 'empty';
        cell.type = 'start';
        setStartPos({ x, y });
      } else if (brush === 'goal') {
        const oldGoal = newGrid[goalPos.y][goalPos.x];
        if (oldGoal) oldGoal.type = 'empty';
        cell.type = 'goal';
        setGoalPos({ x, y });
      } else {
        if (cell.type === 'start' || cell.type === 'goal') return prev;
        cell.type = cell.type === brush ? 'empty' : brush;
      }
      return newGrid;
    });
  };

  const manhattan = (x1: number, y1: number, x2: number, y2: number) => {
    return Math.abs(x1 - x2) + Math.abs(y1 - y2);
  };

  const runSearch = async () => {
    if (isRunning) return;
    setIsRunning(true);
    
    const currentGrid = grid.map(row => row.map(cell => ({
      ...cell,
      g: 0, h: 0, f: 0,
      parent: undefined,
      isPath: false,
      isVisited: false,
      isCurrent: false,
      isOpen: false
    })));

    const startNode = currentGrid[startPos.y][startPos.x];
    const frontier: Cell[] = [startNode];
    const closedSet = new Set<string>();
    let exploredCount = 0;

    while (frontier.length > 0) {
      let current: Cell;

      if (algorithm === 'astar') {
        frontier.sort((a, b) => a.f - b.f);
        current = frontier.shift()!;
      } else if (algorithm === 'bfs') {
        current = frontier.shift()!;
      } else if (algorithm === 'dfs') {
        current = frontier.pop()!;
      } else { // random
        const idx = Math.floor(Math.random() * frontier.length);
        current = frontier.splice(idx, 1)[0];
      }
      
      if (current.x === goalPos.x && current.y === goalPos.y) {
        let temp: Cell | undefined = current;
        let length = 0;
        while (temp) {
          temp.isPath = true;
          temp = temp.parent ? currentGrid[temp.parent.y][temp.parent.x] : undefined;
          length++;
        }
        setGrid([...currentGrid.map(row => [...row])]);
        setStats({ explored: exploredCount, pathLength: length });
        setIsRunning(false);
        return;
      }

      const key = `${current.x},${current.y}`;
      if (closedSet.has(key)) continue;
      
      closedSet.add(key);
      current.isVisited = true;
      current.isOpen = false;
      exploredCount++;

      const neighbors = [
        { dx: 0, dy: -1 }, // Up
        { dx: 0, dy: 1 },  // Down
        { dx: -1, dy: 0 }, // Left
        { dx: 1, dy: 0 }   // Right
      ];

      for (const { dx, dy } of neighbors) {
        const nx = current.x + dx;
        const ny = current.y + dy;

        if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
          const neighbor = currentGrid[ny][nx];
          if (neighbor.type === 'wall' || neighbor.type === 'lava' || neighbor.type === 'enemy' || closedSet.has(`${nx},${ny}`)) {
            continue;
          }

          const tentativeG = current.g + 1;
          const alreadyInFrontier = frontier.find(n => n.x === nx && n.y === ny);

          if (!alreadyInFrontier || (algorithm === 'astar' && tentativeG < neighbor.g)) {
            neighbor.parent = { x: current.x, y: current.y };
            neighbor.g = tentativeG;
            neighbor.h = manhattan(nx, ny, goalPos.x, goalPos.y);
            neighbor.f = neighbor.g + neighbor.h;
            
            if (!alreadyInFrontier) {
              neighbor.isOpen = true;
              frontier.push(neighbor);
            }
          }
        }
      }

      setGrid([...currentGrid.map(row => [...row])]);
      setStats(s => ({ ...s, explored: exploredCount }));
      await new Promise(resolve => setTimeout(resolve, 101 - speed));
    }

    setIsRunning(false);
    alert("No path found!");
  };

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-sans selection:bg-[#141414] selection:text-[#E4E3E0]">
      {/* Header */}
      <header className="border-b border-[#141414] p-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-serif italic tracking-tight">C++ Pathfinding Lab</h1>
          <p className="text-xs uppercase tracking-widest opacity-50 font-mono mt-1">
            3. Kompiuterinio žaidimo lygio perėjimas
          </p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setActiveTab('visualizer')}
            className={cn(
              "px-4 py-2 text-xs uppercase tracking-widest font-mono border border-[#141414] transition-all",
              activeTab === 'visualizer' ? "bg-[#141414] text-[#E4E3E0]" : "hover:bg-[#141414]/5"
            )}
          >
            Visualizer
          </button>
          <button 
            onClick={() => setActiveTab('code')}
            className={cn(
              "px-4 py-2 text-xs uppercase tracking-widest font-mono border border-[#141414] transition-all",
              activeTab === 'code' ? "bg-[#141414] text-[#E4E3E0]" : "hover:bg-[#141414]/5"
            )}
          >
            C++ Source
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {activeTab === 'visualizer' ? (
          <>
            {/* Controls Panel */}
            <div className="lg:col-span-3 space-y-8">
              <section>
                <h2 className="text-[11px] uppercase tracking-widest opacity-50 font-mono mb-4 flex items-center gap-2">
                  <Settings2 size={12} /> Toolset
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'wall', icon: Square, label: 'Wall' },
                    { id: 'lava', icon: Flame, label: 'Lava' },
                    { id: 'enemy', icon: Skull, label: 'Enemy' },
                    { id: 'start', icon: User, label: 'Start' },
                    { id: 'goal', icon: Target, label: 'Goal' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setBrush(item.id as CellType)}
                      className={cn(
                        "flex items-center gap-2 p-3 border border-[#141414] text-[10px] uppercase tracking-wider transition-all",
                        brush === item.id ? "bg-[#141414] text-[#E4E3E0]" : "bg-white/50 hover:bg-white"
                      )}
                    >
                      <item.icon size={14} />
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-[11px] uppercase tracking-widest opacity-50 font-mono mb-4 flex items-center gap-2">
                  <Play size={12} /> Algorithm
                </h2>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'astar', label: 'A* Search' },
                    { id: 'bfs', label: 'Breadth First' },
                    { id: 'dfs', label: 'Depth First' },
                    { id: 'random', label: 'Random Search' },
                  ].map((algo) => (
                    <button
                      key={algo.id}
                      onClick={() => setAlgorithm(algo.id as Algorithm)}
                      className={cn(
                        "w-full text-left px-4 py-3 border border-[#141414] text-[10px] uppercase tracking-wider transition-all",
                        algorithm === algo.id ? "bg-[#141414] text-[#E4E3E0]" : "bg-white/50 hover:bg-white"
                      )}
                    >
                      {algo.label}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-[11px] uppercase tracking-widest opacity-50 font-mono mb-4 flex items-center gap-2">
                  <Play size={12} /> Execution
                </h2>
                <div className="space-y-3">
                  <button
                    onClick={runSearch}
                    disabled={isRunning}
                    className="w-full bg-[#141414] text-[#E4E3E0] py-4 text-xs uppercase tracking-[0.2em] font-bold hover:bg-[#2a2a2a] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                  >
                    {isRunning ? "Searching..." : `Run ${algorithm.toUpperCase()}`}
                    {!isRunning && <ChevronRight size={16} />}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={resetGrid}
                      className="flex items-center justify-center gap-2 p-3 border border-[#141414] text-[10px] uppercase tracking-wider hover:bg-white transition-all"
                    >
                      <RotateCcw size={14} /> Reset
                    </button>
                    <button
                      onClick={() => {
                        setGrid(prev => prev.map(row => row.map(cell => ({
                          ...cell,
                          isPath: false,
                          isVisited: false,
                          isCurrent: false,
                          isOpen: false
                        }))));
                        setStats({ explored: 0, pathLength: 0 });
                      }}
                      className="flex items-center justify-center gap-2 p-3 border border-[#141414] text-[10px] uppercase tracking-wider hover:bg-white transition-all"
                    >
                      Clear Path
                    </button>
                    <button
                      onClick={clearObstacles}
                      className="col-span-2 flex items-center justify-center gap-2 p-3 border border-[#141414] text-[10px] uppercase tracking-wider hover:bg-white transition-all"
                    >
                      Clear All
                    </button>
                  </div>
                </div>
              </section>

              <section className="p-4 border border-[#141414] bg-white/30 space-y-2">
                <h2 className="text-[11px] uppercase tracking-widest opacity-50 font-mono flex items-center gap-2">
                  <Info size={12} /> Algorithm Info
                </h2>
                <p className="text-[10px] leading-relaxed opacity-70">
                  {algorithm === 'astar' && "A* uses heuristics to find the shortest path efficiently."}
                  {algorithm === 'bfs' && "BFS explores layer by layer, guaranteed to find the shortest path in unweighted grids."}
                  {algorithm === 'dfs' && "DFS goes deep before backtracking. Not guaranteed to find the shortest path."}
                  {algorithm === 'random' && "Randomly picks the next node. Unpredictable and inefficient."}
                </p>
              </section>

              <section>
                <h2 className="text-[11px] uppercase tracking-widest opacity-50 font-mono mb-4">Simulation Speed</h2>
                <input 
                  type="range" 
                  min="1" 
                  max="100" 
                  value={speed} 
                  onChange={(e) => setSpeed(parseInt(e.target.value))}
                  className="w-full accent-[#141414]"
                />
                <div className="flex justify-between text-[10px] font-mono opacity-50 mt-1 uppercase">
                  <span>Slow</span>
                  <span>Fast</span>
                </div>
              </section>

              <section className="p-4 border border-[#141414] bg-white/30 space-y-4">
                <h2 className="text-[11px] uppercase tracking-widest opacity-50 font-mono flex items-center gap-2">
                  <Info size={12} /> Statistics
                </h2>
                <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase opacity-50 font-mono">Nodes Explored</span>
                    <span className="text-xl font-mono leading-none">{stats.explored}</span>
                  </div>
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase opacity-50 font-mono">Path Length</span>
                    <span className="text-xl font-mono leading-none">{stats.pathLength || '--'}</span>
                  </div>
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase opacity-50 font-mono">Heuristic</span>
                    <span className="text-[10px] font-mono">Manhattan</span>
                  </div>
                </div>
              </section>
            </div>

            {/* Grid Display */}
            <div className="lg:col-span-9 flex flex-col items-center justify-center">
              <div 
                className="grid border-t border-l border-[#141414] bg-white shadow-2xl"
                style={{ 
                  gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
                  width: 'min(80vh, 100%)',
                  aspectRatio: '1/1'
                }}
              >
                {grid.map((row, y) => 
                  row.map((cell, x) => (
                    <div
                      key={`${x}-${y}`}
                      onMouseDown={() => handleCellClick(x, y)}
                      onMouseEnter={(e) => {
                        if (e.buttons === 1) handleCellClick(x, y);
                      }}
                      className={cn(
                        "border-r border-b border-[#141414] relative cursor-crosshair transition-all duration-200 flex items-center justify-center group",
                        cell.type === 'wall' && "bg-[#141414]",
                        cell.type === 'lava' && "bg-orange-500",
                        cell.type === 'enemy' && "bg-red-600",
                        cell.type === 'start' && "bg-emerald-500",
                        cell.type === 'goal' && "bg-blue-500",
                        cell.isPath && "bg-yellow-300",
                        !cell.isPath && cell.isVisited && "bg-emerald-100",
                        !cell.isPath && cell.isOpen && "bg-blue-50",
                        cell.isCurrent && "ring-2 ring-inset ring-[#141414] z-10"
                      )}
                    >
                      {cell.type === 'start' && <User size={16} className="text-white" />}
                      {cell.type === 'goal' && <Target size={16} className="text-white" />}
                      {cell.type === 'lava' && <Flame size={16} className="text-white/50" />}
                      {cell.type === 'enemy' && <Skull size={16} className="text-white/50" />}
                      
                      {/* Debug Info on Hover */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-white/90 z-20 flex flex-col items-center justify-center text-[8px] font-mono pointer-events-none transition-opacity">
                        <span>G:{cell.g}</span>
                        <span>H:{cell.h}</span>
                        <span className="font-bold">F:{cell.f}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              <div className="mt-6 flex gap-8 text-[10px] uppercase tracking-widest font-mono opacity-50">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-emerald-100 border border-[#141414]" /> Closed Set
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-blue-50 border border-[#141414]" /> Open Set
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-yellow-300 border border-[#141414]" /> Optimal Path
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="lg:col-span-12">
            <div className="bg-[#1e1e1e] rounded-lg overflow-hidden border border-[#141414] shadow-2xl">
              <div className="bg-[#2d2d2d] px-4 py-2 flex items-center justify-between border-b border-[#141414]">
                <div className="flex items-center gap-2">
                  <Code size={14} className="text-blue-400" />
                  <span className="text-[10px] uppercase tracking-widest font-mono text-gray-400">pathfinding.cpp</span>
                </div>
                <button 
                  onClick={() => navigator.clipboard.writeText(CPP_CODE)}
                  className="text-[10px] uppercase tracking-widest font-mono text-gray-400 hover:text-white transition-colors"
                >
                  Copy Code
                </button>
              </div>
              <SyntaxHighlighter 
                language="cpp" 
                style={vscDarkPlus}
                customStyle={{
                  margin: 0,
                  padding: '2rem',
                  fontSize: '13px',
                  lineHeight: '1.6',
                  fontFamily: '"JetBrains Mono", monospace'
                }}
              >
                {CPP_CODE}
              </SyntaxHighlighter>
            </div>
            
            <div className="mt-8 p-6 border border-[#141414] bg-white/50 space-y-4">
              <h3 className="font-serif italic text-lg">Implementation Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
                <div className="space-y-2">
                  <h4 className="font-mono text-[10px] uppercase tracking-widest opacity-50">State Representation</h4>
                  <p>The state is defined by <code>(x, y)</code> coordinates. In C++, we use a <code>Node</code> struct to store position, costs (g, h, f), and a parent pointer for path reconstruction.</p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-mono text-[10px] uppercase tracking-widest opacity-50">Heuristic Function</h4>
                  <p>We use <strong>Manhattan Distance</strong>: <code>|x1 - x2| + |y1 - y2|</code>. This is admissible for 4-directional movement as it never overestimates the true cost.</p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-mono text-[10px] uppercase tracking-widest opacity-50">Search Strategy</h4>
                  <p>A* algorithm uses a priority queue (min-heap) to always expand the node with the lowest <code>f = g + h</code>, ensuring an optimal path is found efficiently.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-[#141414] p-8 text-center">
        <p className="text-[10px] uppercase tracking-[0.3em] font-mono opacity-30">
          A* Search Algorithm &bull; Manhattan Heuristic &bull; C++ Implementation
        </p>
      </footer>
    </div>
  );
}
