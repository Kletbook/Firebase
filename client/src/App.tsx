import React, { useState, useEffect, useCallback, useMemo } from "react";
import "@fontsource/inter";

const PLAYER_COLORS: Record<string, string> = { R: "bg-red-500", Y: "bg-yellow-400" };
const PLAYER_NAMES: Record<string, string> = { R: "Rood", Y: "Geel" };
const HEIGHT = 8;
const WIDTH = 9;
const POINTS = { WIN_AI: 100, WIN_LOCAL: 50, WIN_MULTI: 200 };

const RANK_SYSTEM = [
  { minWins: 0, id: "b_new", name: "Rekruut", icon: "🌱" },
  { minWins: 2, id: "b_star", name: "Soldaat", icon: "⭐" },
  { minWins: 5, id: "b_fire", name: "Sergeant", icon: "🔥" },
  { minWins: 10, id: "b_crown", name: "Kapitein", icon: "👑" },
  { minWins: 25, id: "b_dia", name: "Kolonel", icon: "💎" },
  { minWins: 50, id: "b_nl", name: "Generaal", icon: "🦁" },
];

const AI_LEVELS: Record<string, any> = {
  EASY: { id: "easy", name: "Rekruut", depth: 2, badge: "b_new", smiley: "s_happy", persona: "Je bent een onervaren rekruut." },
  MEDIUM: { id: "medium", name: "Sergeant", depth: 3, badge: "b_fire", smiley: "s_cool", persona: "Je bent een strenge sergeant." },
  HARD: { id: "hard", name: "Generaal", depth: 5, badge: "b_nl", smiley: "s_robot", persona: "Je bent een meesterstrateeg." },
};

const SHOP_ITEMS = {
  SMILEYS: [
    { id: "s_happy", icon: "🙂", name: "Blij", price: 0 },
    { id: "s_cool", icon: "😎", name: "Cool", price: 150 },
    { id: "s_love", icon: "😍", name: "Liefde", price: 300 },
    { id: "s_angry", icon: "😡", name: "Boos", price: 450 },
    { id: "s_clown", icon: "🤡", name: "Clown", price: 600 },
    { id: "s_robot", icon: "🤖", name: "Bot", price: 800 },
    { id: "s_ghost", icon: "👻", name: "Spook", price: 1000 },
  ],
};

const TROPHIES = [
  { id: "win_1", icon: "🥉", name: "Eerste Bloed", desc: "Win je eerste spel", req: (s: any) => s.wins >= 1 },
  { id: "pts_500", icon: "🥈", name: "Amateur", desc: "Behaal 500 totaal punten", req: (s: any) => s.lifetimePoints >= 500 },
  { id: "pts_1500", icon: "🥇", name: "Pro", desc: "Behaal 1500 totaal punten", req: (s: any) => s.lifetimePoints >= 1500 },
  { id: "pts_5000", icon: "👑", name: "Legende", desc: "Behaal 5000 totaal punten", req: (s: any) => s.lifetimePoints >= 5000 },
];

const GAME_MODES = {
  LOCAL: "Lokaal (2P)",
  AI: "Tegen AI (1P)",
  MULTIPLAYER_LOBBY: "Multiplayer Lobby",
  MULTIPLAYER_ACTIVE: "Multiplayer Actief",
};

type ViewType = "start" | "menu" | "modes" | "lobby" | "game" | "shop" | "trophies" | "saves" | "ranking";

const emptyBoard = () => Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(null));
const inBounds = (r: number, c: number) => r >= 0 && r < HEIGHT && c >= 0 && c < WIDTH;
const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];

function checkWinner(board: (string | null)[][]) {
  for (let r = 0; r < HEIGHT; r++) {
    for (let c = 0; c < WIDTH; c++) {
      const p = board[r][c];
      if (!p) continue;
      for (const [dr, dc] of directions) {
        if (
          inBounds(r + dr * 3, c + dc * 3) &&
          board[r + dr][c + dc] === p &&
          board[r + dr * 2][c + dc * 2] === p &&
          board[r + dr * 3][c + dc * 3] === p
        )
          return p;
      }
    }
  }
  return null;
}

function getWinningCells(board: (string | null)[][]) {
  for (let r = 0; r < HEIGHT; r++) {
    for (let c = 0; c < WIDTH; c++) {
      const p = board[r][c];
      if (!p) continue;
      for (const [dr, dc] of directions) {
        if (
          inBounds(r + dr * 3, c + dc * 3) &&
          board[r + dr][c + dc] === p &&
          board[r + dr * 2][c + dc * 2] === p &&
          board[r + dr * 3][c + dc * 3] === p
        ) {
          return [
            [r, c],
            [r + dr, c + dc],
            [r + dr * 2, c + dc * 2],
            [r + dr * 3, c + dc * 3],
          ];
        }
      }
    }
  }
  return null;
}

function simulateDrop(board: (string | null)[][], col: number, player: string) {
  const newBoard = board.map((row) => [...row]);
  for (let r = HEIGHT - 1; r >= 0; r--) {
    if (newBoard[r][col] === null) {
      newBoard[r][col] = player;
      return { newBoard, row: r, col };
    }
  }
  return null;
}

function getValidLocations(board: (string | null)[][]) {
  const locs: number[] = [];
  for (let c = 0; c < WIDTH; c++) {
    if (board[0][c] === null) locs.push(c);
  }
  return locs;
}

const SCORES_AI = { WIN: 1000000, THREE: 100, TWO: 10, CENTER: 5, OPP_THREE: -150 };

function evaluateWindow(window: (string | null)[], piece: string) {
  let score = 0;
  const opp = piece === "R" ? "Y" : "R";
  const countPiece = window.filter((c) => c === piece).length;
  const countEmpty = window.filter((c) => c === null).length;
  const countOpp = window.filter((c) => c === opp).length;
  if (countPiece === 4) score += SCORES_AI.WIN;
  else if (countPiece === 3 && countEmpty === 1) score += SCORES_AI.THREE;
  else if (countPiece === 2 && countEmpty === 2) score += SCORES_AI.TWO;
  if (countOpp === 3 && countEmpty === 1) score += SCORES_AI.OPP_THREE;
  return score;
}

function scorePosition(board: (string | null)[][], piece: string) {
  let score = 0;
  const center = board.map((row) => row[Math.floor(WIDTH / 2)]);
  score += center.filter((c) => c === piece).length * SCORES_AI.CENTER;
  for (let r = 0; r < HEIGHT; r++)
    for (let c = 0; c < WIDTH - 3; c++)
      score += evaluateWindow([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]], piece);
  for (let c = 0; c < WIDTH; c++)
    for (let r = 0; r < HEIGHT - 3; r++)
      score += evaluateWindow([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]], piece);
  for (let r = 0; r < HEIGHT - 3; r++)
    for (let c = 0; c < WIDTH - 3; c++)
      score += evaluateWindow([board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]], piece);
  for (let r = 0; r < HEIGHT - 3; r++)
    for (let c = 3; c < WIDTH; c++)
      score += evaluateWindow([board[r][c], board[r + 1][c - 1], board[r + 2][c - 2], board[r + 3][c - 3]], piece);
  return score;
}

function minimax(
  board: (string | null)[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean
): [number | null, number] {
  const valid = getValidLocations(board);
  const winner = checkWinner(board);
  if (depth === 0 || winner || valid.length === 0) {
    if (winner === "R") return [null, 100000000];
    if (winner === "Y") return [null, -100000000];
    if (valid.length === 0) return [null, 0];
    return [null, scorePosition(board, "R")];
  }
  if (maximizing) {
    let value = -Infinity;
    let bestCol = valid[Math.floor(Math.random() * valid.length)];
    for (const col of valid) {
      const result = simulateDrop(board, col, "R");
      if (!result) continue;
      const newScore = minimax(result.newBoard, depth - 1, alpha, beta, false)[1];
      if (newScore > value) {
        value = newScore;
        bestCol = col;
      }
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return [bestCol, value];
  } else {
    let value = Infinity;
    let bestCol = valid[Math.floor(Math.random() * valid.length)];
    for (const col of valid) {
      const result = simulateDrop(board, col, "Y");
      if (!result) continue;
      const newScore = minimax(result.newBoard, depth - 1, alpha, beta, true)[1];
      if (newScore < value) {
        value = newScore;
        bestCol = col;
      }
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return [bestCol, value];
  }
}

function getRankForWins(wins: number) {
  return RANK_SYSTEM.slice().reverse().find((r) => wins >= r.minWins) || RANK_SYSTEM[0];
}

async function apiCall(method: string, url: string, body?: any) {
  const opts: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

function LoginButton() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4 space-y-6">
      <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-yellow-400 to-red-500 bg-clip-text text-transparent text-center">
        Tzal wel zijn! 4 op een rij by Glenn!
      </h1>
      <div className="w-full max-w-md bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 text-center space-y-6">
        <p className="text-slate-300">Log in om te spelen</p>
        <script src="https://auth.util.repl.co/script.js" />
        <button
          onClick={() => {
            (window as any).LoginWithReplit();
          }}
          className="w-full py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition text-lg"
        >
          Inloggen met Replit
        </button>
      </div>
    </div>
  );
}

function Board({
  board,
  winningCells,
  onColumnClick,
  disabled,
  currentPlayer,
}: {
  board: (string | null)[][];
  winningCells: number[][] | null;
  onColumnClick: (col: number) => void;
  disabled: boolean;
  currentPlayer: string;
}) {
  const [hoverCol, setHoverCol] = useState<number | null>(null);

  const isWinCell = (r: number, c: number) => {
    if (!winningCells) return false;
    return winningCells.some(([wr, wc]) => wr === r && wc === c);
  };

  return (
    <div className="bg-blue-800 p-2 sm:p-3 rounded-2xl shadow-2xl border-4 border-blue-900 inline-block">
      <div className="flex gap-1 mb-2">
        {Array.from({ length: WIDTH }).map((_, c) => (
          <button
            key={c}
            className={`w-8 h-6 sm:w-10 sm:h-8 rounded-t flex items-center justify-center text-xs font-bold transition-all ${
              hoverCol === c && !disabled
                ? currentPlayer === "R"
                  ? "bg-red-400/50 text-red-200"
                  : "bg-yellow-400/50 text-yellow-200"
                : "bg-transparent text-blue-400 hover:text-white"
            }`}
            onMouseEnter={() => setHoverCol(c)}
            onMouseLeave={() => setHoverCol(null)}
            onClick={() => !disabled && onColumnClick(c)}
            disabled={disabled}
          >
            {hoverCol === c && !disabled ? "▼" : ""}
          </button>
        ))}
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${WIDTH}, 1fr)` }}>
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 transition-all duration-300 ${
                cell === "R"
                  ? `bg-red-500 border-red-600 ${isWinCell(r, c) ? "ring-4 ring-white animate-pulse shadow-lg shadow-red-400" : "shadow-inner"}`
                  : cell === "Y"
                  ? `bg-yellow-400 border-yellow-500 ${isWinCell(r, c) ? "ring-4 ring-white animate-pulse shadow-lg shadow-yellow-300" : "shadow-inner"}`
                  : "bg-blue-950 border-blue-700 hover:bg-blue-900"
              }`}
              onClick={() => !disabled && onColumnClick(c)}
              onMouseEnter={() => setHoverCol(c)}
              onMouseLeave={() => setHoverCol(null)}
              disabled={disabled}
            />
          ))
        )}
      </div>
    </div>
  );
}

function GameScreen({
  board,
  currentPlayer,
  winner,
  winningCells,
  isTie,
  onMove,
  onBack,
  statusMessage,
  gameMode,
  scoreR,
  scoreY,
  targetScore,
  onNewRound,
  onMatchReport,
  matchReport,
  isReportThinking,
  playerName,
  opponentProfile,
  userStats,
  onSaveSlot,
}: {
  board: (string | null)[][];
  currentPlayer: string;
  winner: string | null;
  winningCells: number[][] | null;
  isTie: boolean;
  onMove: (col: number) => void;
  onBack: () => void;
  statusMessage: string;
  gameMode: string | null;
  scoreR: number;
  scoreY: number;
  targetScore: number;
  onNewRound: () => void;
  onMatchReport: () => void;
  matchReport: string;
  isReportThinking: boolean;
  playerName: string;
  opponentProfile: any;
  userStats: any;
  onSaveSlot: (slot: string) => void;
}) {
  const [isDropProcessing, setIsDropProcessing] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);

  const gameOver = winner !== null || isTie;
  const isMyTurn =
    gameMode === GAME_MODES.AI ? currentPlayer === "Y" : true;
  const disabled = gameOver || isDropProcessing || !isMyTurn;

  const handleColClick = async (col: number) => {
    if (disabled) return;
    setIsDropProcessing(true);
    onMove(col);
    setTimeout(() => setIsDropProcessing(false), 500);
  };

  const playerBadge = getRankForWins(userStats?.wins || 0);
  const playerSmiley = SHOP_ITEMS.SMILEYS.find((s) => s.id === userStats?.equipped?.smiley)?.icon || "🙂";
  const oppBadge = opponentProfile?.badge || "🤖";
  const oppSmiley = opponentProfile?.smiley || "😐";

  const seriesWinner = targetScore > 1 ? (scoreR >= targetScore ? "R" : scoreY >= targetScore ? "Y" : null) : null;

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-2 sm:p-4">
      <div className="w-full max-w-2xl space-y-3">
        <div className="flex justify-between items-center">
          <button onClick={onBack} className="text-slate-400 hover:text-white text-sm px-3 py-1 bg-slate-800 rounded-lg border border-slate-700">
            ← Menu
          </button>
          <div className="text-xs text-slate-500">{gameMode}</div>
          {!gameOver && (
            <div className="relative">
              <button onClick={() => setShowSaveMenu(!showSaveMenu)} className="text-slate-400 hover:text-white text-sm px-3 py-1 bg-slate-800 rounded-lg border border-slate-700">
                💾 Save
              </button>
              {showSaveMenu && (
                <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-600 rounded-lg p-2 z-50 space-y-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} onClick={() => { onSaveSlot(`slot_${n}`); setShowSaveMenu(false); }} className="block w-full text-left px-3 py-1 text-sm hover:bg-slate-700 rounded">
                      Slot {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-between items-center bg-slate-800 rounded-xl p-3 border border-slate-700">
          <div className="flex items-center gap-2">
            <span className="text-xl">{oppBadge}</span>
            <span className="text-xl">{oppSmiley}</span>
            <div>
              <div className="text-xs text-slate-400">Rood (AI/P1)</div>
              <div className="font-bold text-red-400">{scoreR}</div>
            </div>
          </div>
          {targetScore > 1 && (
            <div className="text-center">
              <div className="text-xs text-slate-500">Best of {targetScore * 2 - 1}</div>
              <div className="text-sm font-bold text-slate-300">Eerst tot {targetScore}</div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-xs text-slate-400">{playerName || "Geel (Jij)"}</div>
              <div className="font-bold text-yellow-400">{scoreY}</div>
            </div>
            <span className="text-xl">{playerSmiley}</span>
            <span className="text-xl">{playerBadge.icon}</span>
          </div>
        </div>

        <div className="text-center">
          {statusMessage && (
            <div className="text-sm text-slate-300 bg-slate-800/80 rounded-lg px-3 py-1 inline-block">{statusMessage}</div>
          )}
        </div>

        <div className="flex justify-center overflow-x-auto">
          <Board board={board} winningCells={winningCells} onColumnClick={handleColClick} disabled={disabled} currentPlayer={currentPlayer} />
        </div>

        {!gameOver && (
          <div className="text-center">
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${currentPlayer === "R" ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-yellow-400/20 text-yellow-300 border border-yellow-400/30"}`}>
              <div className={`w-3 h-3 rounded-full ${currentPlayer === "R" ? "bg-red-500" : "bg-yellow-400"}`} />
              {PLAYER_NAMES[currentPlayer]} aan de beurt
            </div>
          </div>
        )}

        {gameOver && (
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 text-center space-y-3">
            {winner && (
              <div className="text-2xl font-black">
                <span className={winner === "R" ? "text-red-400" : "text-yellow-400"}>
                  {PLAYER_NAMES[winner]} wint!
                </span>
                {" "}🎉
              </div>
            )}
            {isTie && <div className="text-2xl font-black text-slate-300">Gelijkspel! 🤝</div>}

            {seriesWinner ? (
              <div className="text-lg font-bold text-green-400">
                {PLAYER_NAMES[seriesWinner]} wint de serie!
              </div>
            ) : null}

            <div className="flex gap-2 justify-center flex-wrap">
              {!seriesWinner && targetScore > 1 && (
                <button onClick={onNewRound} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold transition">
                  Volgende Ronde
                </button>
              )}
              <button onClick={onBack} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-bold transition">
                Terug naar Menu
              </button>
              <button onClick={onMatchReport} className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg font-bold transition" disabled={isReportThinking}>
                {isReportThinking ? "Laden..." : "📋 Wedstrijdverslag"}
              </button>
            </div>

            {matchReport && (
              <div className="mt-3 p-3 bg-slate-900 rounded-lg border border-slate-600 text-sm text-slate-300 italic">
                {matchReport}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MainMenu({
  onNew,
  onShop,
  onTrophies,
  onSaves,
  onLobby,
  onRanking,
  hasQuicksave,
  onResume,
  playerName,
  stats,
  onPrestige,
  onLogout,
  profileImage,
}: {
  onNew: () => void;
  onShop: () => void;
  onTrophies: () => void;
  onSaves: () => void;
  onLobby: () => void;
  onRanking: () => void;
  hasQuicksave: boolean;
  onResume: () => void;
  playerName: string;
  stats: any;
  onPrestige: () => void;
  onLogout: () => void;
  profileImage: string | null;
}) {
  const rank = getRankForWins(stats?.wins || 0);
  const isGeneraal = rank.id === "b_nl";

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-md bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 space-y-4">
        <div className="flex items-center justify-center gap-3 mb-2">
          {profileImage && (
            <img src={profileImage} alt="" className="w-10 h-10 rounded-full border-2 border-yellow-400" />
          )}
          <h2 className="text-2xl font-bold text-center">Welkom, {playerName}</h2>
        </div>

        <div className="flex justify-between items-center bg-slate-900 rounded-xl p-3 border border-slate-600">
          <div className="text-center">
            <div className="text-2xl">{rank.icon}</div>
            <div className="text-xs text-slate-400">{rank.name}</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-yellow-400">{stats?.balance || 0}</div>
            <div className="text-xs text-slate-400">Munten</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-green-400">{stats?.wins || 0}</div>
            <div className="text-xs text-slate-400">Wins</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-blue-400">{stats?.lifetimePoints || 0}</div>
            <div className="text-xs text-slate-400">Totaal XP</div>
          </div>
        </div>

        {stats?.prestigeMultiplier > 1 && (
          <div className="text-center text-sm text-yellow-400 font-bold">⚡ {stats.prestigeMultiplier}x Punten Actief!</div>
        )}

        {hasQuicksave && (
          <button onClick={onResume} className="w-full py-4 bg-green-600 hover:bg-green-500 rounded-xl font-bold transition flex items-center justify-center gap-2 animate-pulse border border-green-400">
            ▶️ Hervat Spel
          </button>
        )}
        <button onClick={onNew} className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition">
          Nieuw Spel Starten
        </button>
        <div className="grid grid-cols-2 gap-4">
          <button onClick={onShop} className="py-3 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold transition">
            🛒 Winkel
          </button>
          <button onClick={onTrophies} className="py-3 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold transition">
            🏆 Prijzen
          </button>
        </div>
        <button onClick={onLobby} className="w-full py-3 bg-purple-600 hover:bg-purple-500 rounded-xl font-bold transition border border-purple-500 flex justify-center items-center gap-2">
          🌍 Online Lobby
        </button>
        <button onClick={onRanking} className="w-full py-3 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold transition">
          🏅 Ranglijst
        </button>
        <button onClick={onSaves} className="w-full py-3 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold transition border border-slate-600">
          💾 Savebeheer
        </button>

        {isGeneraal && (
          <button onClick={onPrestige} className="w-full py-3 bg-gradient-to-r from-yellow-600 to-amber-700 hover:from-yellow-500 hover:to-amber-600 rounded-xl font-bold transition border border-yellow-500">
            🎖️ Prestige (x{(stats?.prestigeMultiplier || 1) * 2} Punten)
          </button>
        )}

        <button onClick={onLogout} className="w-full py-2 text-sm text-slate-500 hover:text-slate-300 transition">
          Uitloggen
        </button>
      </div>
    </div>
  );
}

function ModesScreen({ onSelect, onBack }: { onSelect: (mode: string, diff?: any, bestOf?: number) => void; onBack: () => void }) {
  const [bestOf, setBestOf] = useState(1);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-md bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 space-y-4">
        <div className="flex justify-between items-center pb-4 border-b border-slate-600">
          <h2 className="text-2xl font-bold">Nieuw Spel</h2>
          <button onClick={onBack} className="text-slate-400 hover:text-white">Terug</button>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-400">Serie modus</label>
          <div className="flex gap-2">
            {[1, 2, 3, 5].map((n) => (
              <button
                key={n}
                onClick={() => setBestOf(n)}
                className={`flex-1 py-2 rounded-lg font-bold transition ${bestOf === n ? "bg-blue-600 border-blue-400" : "bg-slate-700 border-slate-600"} border`}
              >
                {n === 1 ? "1 Ronde" : `Best of ${n * 2 - 1}`}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-600 pt-4 space-y-3">
          <h3 className="text-lg font-bold text-slate-300">Lokaal (2 Spelers)</h3>
          <button onClick={() => onSelect(GAME_MODES.LOCAL, null, bestOf)} className="w-full py-3 bg-green-600 hover:bg-green-500 rounded-xl font-bold transition">
            🎮 Start Lokaal Spel
          </button>
        </div>

        <div className="border-t border-slate-600 pt-4 space-y-3">
          <h3 className="text-lg font-bold text-slate-300">Tegen AI</h3>
          {Object.values(AI_LEVELS).map((level: any) => {
            const badge = RANK_SYSTEM.find((r) => r.id === level.badge);
            return (
              <button
                key={level.id}
                onClick={() => onSelect(GAME_MODES.AI, level, bestOf)}
                className="w-full py-3 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold transition flex items-center justify-between px-4 border border-slate-600"
              >
                <span>
                  {badge?.icon} {level.name}
                </span>
                <span className="text-xs text-slate-400">Diepte: {level.depth}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ShopScreen({ stats, onBuy, onEquip, onBack }: { stats: any; onBuy: (id: string, cost: number) => void; onEquip: (type: string, id: string) => void; onBack: () => void }) {
  const inventory: string[] = stats?.inventory || ["s_happy"];
  const equippedSmiley = stats?.equipped?.smiley || "s_happy";

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-md bg-slate-800 p-6 rounded-2xl shadow-2xl border border-slate-700 space-y-4">
        <div className="flex justify-between items-center pb-4 border-b border-slate-600">
          <h2 className="text-2xl font-bold">Winkel</h2>
          <div className="flex items-center gap-3">
            <span className="text-yellow-400 font-bold">{stats?.balance || 0} munten</span>
            <button onClick={onBack} className="text-slate-400 hover:text-white">Terug</button>
          </div>
        </div>

        <h3 className="text-lg font-bold text-slate-300">Smileys</h3>
        <div className="grid grid-cols-1 gap-2">
          {SHOP_ITEMS.SMILEYS.map((item) => {
            const owned = inventory.includes(item.id);
            const equipped = equippedSmiley === item.id;
            const canAfford = (stats?.balance || 0) >= item.price;
            return (
              <div key={item.id} className="flex items-center justify-between p-3 bg-slate-700 rounded-xl border border-slate-600">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{item.icon}</span>
                  <div>
                    <div className="font-bold">{item.name}</div>
                    <div className="text-xs text-slate-400">{item.price === 0 ? "Gratis" : `${item.price} munten`}</div>
                  </div>
                </div>
                {equipped ? (
                  <span className="px-3 py-1 bg-green-600 rounded-lg text-sm font-bold">Actief</span>
                ) : owned ? (
                  <button onClick={() => onEquip("smiley", item.id)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-bold transition">
                    Gebruik
                  </button>
                ) : (
                  <button
                    onClick={() => onBuy(item.id, item.price)}
                    disabled={!canAfford}
                    className={`px-3 py-1 rounded-lg text-sm font-bold transition ${canAfford ? "bg-yellow-600 hover:bg-yellow-500" : "bg-slate-600 text-slate-400 cursor-not-allowed"}`}
                  >
                    Koop
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TrophiesScreen({ stats, onBack }: { stats: any; onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-md bg-slate-800 p-6 rounded-2xl shadow-2xl border border-slate-700 space-y-4">
        <div className="flex justify-between items-center pb-4 border-b border-slate-600">
          <h2 className="text-2xl font-bold">Trofeeën</h2>
          <button onClick={onBack} className="text-slate-400 hover:text-white">Terug</button>
        </div>

        <h3 className="text-lg font-bold text-slate-300 mb-2">Rangen</h3>
        <div className="grid grid-cols-1 gap-2 mb-4">
          {RANK_SYSTEM.map((rank) => {
            const unlocked = (stats?.wins || 0) >= rank.minWins;
            return (
              <div key={rank.id} className={`flex items-center gap-3 p-3 rounded-xl border ${unlocked ? "bg-slate-700 border-yellow-500/50" : "bg-slate-800 border-slate-700 opacity-50"}`}>
                <span className="text-2xl">{rank.icon}</span>
                <div>
                  <div className="font-bold">{rank.name}</div>
                  <div className="text-xs text-slate-400">{rank.minWins} wins nodig</div>
                </div>
                {unlocked && <span className="ml-auto text-green-400 text-sm">✓</span>}
              </div>
            );
          })}
        </div>

        <h3 className="text-lg font-bold text-slate-300 mb-2">Prestaties</h3>
        <div className="grid grid-cols-1 gap-2">
          {TROPHIES.map((trophy) => {
            const unlocked = trophy.req(stats || {});
            return (
              <div key={trophy.id} className={`flex items-center gap-3 p-3 rounded-xl border ${unlocked ? "bg-slate-700 border-green-500/50" : "bg-slate-800 border-slate-700 opacity-50"}`}>
                <span className="text-2xl">{trophy.icon}</span>
                <div>
                  <div className="font-bold">{trophy.name}</div>
                  <div className="text-xs text-slate-400">{trophy.desc}</div>
                </div>
                {unlocked && <span className="ml-auto text-green-400 text-sm">✓</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SavesScreen({ saves, onLoad, onDelete, onBack }: { saves: any[]; onLoad: (slot: string) => void; onDelete: (slot: string) => void; onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-lg bg-slate-800 p-6 rounded-2xl shadow-2xl border border-slate-700 space-y-4">
        <div className="flex justify-between items-center pb-4 border-b border-slate-600">
          <h2 className="text-2xl font-bold">Savebeheer</h2>
          <button onClick={onBack} className="text-slate-400 hover:text-white">Terug</button>
        </div>

        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((num) => {
            const slotId = `slot_${num}`;
            const data = saves.find((s: any) => s.slotName === slotId);
            const dateStr = data?.timestamp ? new Date(data.timestamp).toLocaleString("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
            return (
              <div key={slotId} className="p-4 bg-slate-700 rounded-xl border border-slate-600 flex justify-between items-center">
                <div className="text-left">
                  <div className="font-bold text-yellow-400">Slot {num}</div>
                  {data ? (
                    <div className="text-sm text-slate-300 mt-1">
                      <div className="font-semibold text-white">{data.playerName}</div>
                      <div className="text-xs text-slate-500">{dateStr}</div>
                      <div className="text-xs text-slate-500 italic">{data.summary}</div>
                    </div>
                  ) : (
                    <div className="text-sm text-slate-500">Leeg</div>
                  )}
                </div>
                {data && (
                  <div className="flex gap-2">
                    <button onClick={() => onLoad(slotId)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-bold transition">
                      Laden
                    </button>
                    <button onClick={() => onDelete(slotId)} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-bold transition">
                      ✗
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function LobbyScreen({ games, onCreate, onJoin, onBack }: { games: any[]; onCreate: () => void; onJoin: (id: string) => void; onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-lg bg-slate-800 p-6 rounded-2xl shadow-2xl border border-slate-700 space-y-4 h-[80vh] flex flex-col">
        <div className="flex justify-between items-center pb-4 border-b border-slate-600">
          <h2 className="text-2xl font-bold">Online Lobby</h2>
          <button onClick={onBack} className="text-slate-400 hover:text-white">Terug</button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {games.length === 0 ? (
            <div className="text-center text-slate-500 mt-10">Geen spellen beschikbaar.<br />Start er zelf een!</div>
          ) : (
            games.map((game: any) => (
              <div key={game.id} className="flex justify-between items-center p-3 bg-slate-700 rounded-xl border border-slate-600">
                <div>
                  <div className="font-bold text-yellow-400">#{game.id}</div>
                  <div className="text-sm text-slate-300">{game.playerRName || "Wachtend..."}</div>
                </div>
                <button onClick={() => onJoin(game.id)} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-bold transition text-sm">
                  Join
                </button>
              </div>
            ))
          )}
        </div>
        <button onClick={onCreate} className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition">
          + Nieuw Spel Aanmaken
        </button>
      </div>
    </div>
  );
}

function RankingScreen({ rankings, playerName, onBack }: { rankings: any[]; playerName: string; onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      <div className="w-full max-w-lg bg-slate-800 p-6 rounded-2xl shadow-2xl border border-slate-700 space-y-4 h-[80vh] flex flex-col">
        <div className="flex justify-between items-center pb-4 border-b border-slate-600">
          <h2 className="text-2xl font-bold text-yellow-400">Ranglijst</h2>
          <button onClick={onBack} className="text-slate-400 hover:text-white">Terug</button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {rankings.map((r: any, i: number) => {
            const rank = getRankForWins(r.wins);
            const isMe = r.username === playerName;
            return (
              <div key={i} className={`flex justify-between items-center p-3 rounded-xl border ${isMe ? "bg-blue-900/50 border-blue-500" : "bg-slate-700 border-slate-600"}`}>
                <div className="flex items-center gap-3">
                  <span className={`text-xl font-bold w-8 ${i === 0 ? "text-yellow-400" : i === 1 ? "text-slate-300" : i === 2 ? "text-amber-700" : "text-slate-500"}`}>
                    {i + 1}.
                  </span>
                  <span className="text-2xl">{rank.icon}</span>
                  <span className="font-bold">{r.username}{isMe ? " (jij)" : ""}</span>
                </div>
                <div className="text-yellow-400 font-mono">{r.wins} wins</div>
              </div>
            );
          })}
          {rankings.length === 0 && <div className="text-center text-slate-500 mt-10">Nog geen spelers...</div>}
        </div>
      </div>
    </div>
  );
}

function PrestigeModal({ stats, onConfirm, onCancel }: { stats: any; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
      <div className="bg-gradient-to-b from-yellow-700 to-yellow-900 p-8 rounded-2xl border-4 border-yellow-400 max-w-md text-center shadow-2xl">
        <h2 className="text-4xl font-black text-yellow-200 mb-4">🎖️ PRESTIGE 🎖️</h2>
        <p className="text-white mb-6">
          Je hebt de rang van <strong>Generaal</strong> bereikt! Je bent een meester in 4 op een rij.
        </p>
        <p className="text-white mb-6">
          Wil je herbeginnen als Rekruut om <strong>DUBBELE PUNTEN</strong> te verdienen voor altijd?
        </p>
        <button onClick={onConfirm} className="w-full py-4 bg-red-600 hover:bg-red-500 rounded-xl font-bold text-white text-lg mb-3 shadow-lg transform hover:scale-105 transition border-2 border-red-400">
          🚀 JA! HERBEGINNEN (x{(stats?.prestigeMultiplier || 1) * 2} PUNTEN)
        </button>
        <button onClick={onCancel} className="w-full py-3 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold text-slate-300">
          Nee, ik blijf Generaal
        </button>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userStats, setUserStats] = useState<any>(null);
  const [currentView, setCurrentView] = useState<ViewType>("menu");
  const [saves, setSaves] = useState<any[]>([]);
  const [hasQuicksave, setHasQuicksave] = useState(false);
  const [lobbyGames, setLobbyGames] = useState<any[]>([]);
  const [rankings, setRankings] = useState<any[]>([]);
  const [showPrestige, setShowPrestige] = useState(false);

  const [gameMode, setGameMode] = useState<string | null>(null);
  const [gameId, setGameId] = useState<string | null>(null);
  const [localPlayer, setLocalPlayer] = useState<string | null>(null);
  const [opponentProfile, setOpponentProfile] = useState<any>(null);
  const [aiDifficulty, setAiDifficulty] = useState(AI_LEVELS.MEDIUM);
  const [board, setBoard] = useState(emptyBoard());
  const [currentPlayer, setCurrentPlayer] = useState("R");
  const [winner, setWinner] = useState<string | null>(null);
  const [winningCells, setWinningCells] = useState<number[][] | null>(null);
  const [isTie, setIsTie] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [scoreR, setScoreR] = useState(0);
  const [scoreY, setScoreY] = useState(0);
  const [targetScore, setTargetScore] = useState(1);
  const [matchReport, setMatchReport] = useState("");
  const [isReportThinking, setIsReportThinking] = useState(false);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://auth.util.repl.co/script.js";
    script.async = true;
    document.head.appendChild(script);
    return () => { document.head.removeChild(script); };
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const data = await apiCall("GET", "/api/auth/user");
      if (data.user) {
        setUser(data.user);
        setUserStats(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const refreshStats = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiCall("GET", "/api/stats");
      setUserStats(data);
    } catch {}
  }, [user]);

  const refreshSaves = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiCall("GET", "/api/saves");
      setSaves(data);
      setHasQuicksave(data.some((s: any) => s.slotName === "quicksave"));
    } catch {}
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshStats();
      refreshSaves();
    }
  }, [user, refreshStats, refreshSaves]);

  useEffect(() => {
    if (currentView === "lobby") {
      apiCall("GET", "/api/lobby").then(setLobbyGames).catch(() => {});
      const interval = setInterval(() => {
        apiCall("GET", "/api/lobby").then(setLobbyGames).catch(() => {});
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [currentView]);

  useEffect(() => {
    if (currentView === "ranking") {
      apiCall("GET", "/api/rankings").then(setRankings).catch(() => {});
    }
  }, [currentView]);

  useEffect(() => {
    if (gameMode === GAME_MODES.MULTIPLAYER_ACTIVE && gameId) {
      const interval = setInterval(async () => {
        try {
          const game = await apiCall("GET", `/api/lobby/${gameId}`);
          if (game) {
            let loadedBoard = game.board;
            if (typeof loadedBoard === "string") loadedBoard = JSON.parse(loadedBoard);
            setBoard(loadedBoard);
            setCurrentPlayer(game.currentPlayer);
            setWinner(game.winner);
            setIsTie(game.isTie);
            if (game.winner) setWinningCells(getWinningCells(loadedBoard));
            if (localPlayer === "R" && game.playerYName && statusMessage === "Wachten op tegenstander...") {
              setStatusMessage(`Tegenstander ${game.playerYName} is verbonden!`);
            }
          }
        } catch {}
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [gameMode, gameId, localPlayer, statusMessage]);

  useEffect(() => {
    if (currentView === "game" && gameMode === GAME_MODES.AI && currentPlayer === "R" && !winner && !isTie) {
      setStatusMessage(`${aiDifficulty.name} is aan het denken...`);
      const timer = setTimeout(() => {
        const depth = aiDifficulty?.depth || 3;
        const [col] = minimax(board, depth, -Infinity, Infinity, true);
        if (col !== null) handleMove(col);
        else {
          const valid = getValidLocations(board);
          if (valid.length > 0) handleMove(valid[0]);
        }
        setStatusMessage("Jouw beurt!");
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [currentPlayer, gameMode, winner, board, currentView, isTie]);

  const handleMove = async (col: number) => {
    const result = simulateDrop(board, col, currentPlayer);
    if (!result) return;

    const { newBoard } = result;
    const newWinner = checkWinner(newBoard);
    const newIsTie = !newWinner && newBoard.every((r) => r.every((c) => c !== null));
    const nextPlayer = currentPlayer === "R" ? "Y" : "R";

    if (newWinner) {
      setWinningCells(getWinningCells(newBoard));
      if (newWinner === "R") setScoreR((s) => s + 1);
      else setScoreY((s) => s + 1);
    }

    if (newWinner || newIsTie) {
      let pts = 0;
      let isWin = false;
      if (newIsTie) {
        pts = POINTS.WIN_AI / 2;
      } else if (
        (gameMode === GAME_MODES.AI && newWinner === "Y") ||
        (gameMode === GAME_MODES.LOCAL && newWinner) ||
        (gameMode === GAME_MODES.MULTIPLAYER_ACTIVE && newWinner === localPlayer)
      ) {
        pts = gameMode === GAME_MODES.MULTIPLAYER_ACTIVE ? POINTS.WIN_MULTI : gameMode === GAME_MODES.AI ? POINTS.WIN_AI : POINTS.WIN_LOCAL;
        isWin = true;
      }
      if (pts > 0) {
        try {
          const updated = await apiCall("POST", "/api/stats/award", { points: pts, isWin });
          setUserStats(updated);
        } catch {}
      }
    }

    if (gameMode === GAME_MODES.MULTIPLAYER_ACTIVE && gameId) {
      try {
        await apiCall("POST", `/api/lobby/${gameId}/move`, {
          board: JSON.stringify(newBoard),
          currentPlayer: newWinner || newIsTie ? currentPlayer : nextPlayer,
          winner: newWinner,
          isTie: newIsTie,
        });
      } catch {}
    }

    setBoard(newBoard);
    setWinner(newWinner);
    setIsTie(newIsTie);
    if (!newWinner && !newIsTie) setCurrentPlayer(nextPlayer);
  };

  const startNewGame = (mode: string, difficulty: any = null, bestOf: number = 1) => {
    setBoard(emptyBoard());
    setWinner(null);
    setWinningCells(null);
    setIsTie(false);
    setCurrentPlayer("R");
    setGameMode(mode);
    setLocalPlayer(mode === GAME_MODES.AI ? "Y" : null);
    setAiDifficulty(difficulty || AI_LEVELS.MEDIUM);
    setScoreR(0);
    setScoreY(0);
    setTargetScore(bestOf);
    setGameId(null);
    setMatchReport("");

    if (mode === GAME_MODES.AI) {
      const level = difficulty || AI_LEVELS.MEDIUM;
      const badgeIcon = RANK_SYSTEM.find((r) => r.id === level.badge)?.icon || "🤖";
      const smileyIcon = SHOP_ITEMS.SMILEYS.find((s) => s.id === level.smiley)?.icon || "😐";
      setOpponentProfile({ badge: badgeIcon, smiley: smileyIcon });
    } else {
      setOpponentProfile(null);
    }
    setCurrentView("game");
    setStatusMessage(`Nieuw spel gestart${bestOf > 1 ? ` (Best of ${bestOf * 2 - 1})` : ""}`);
  };

  const newRound = () => {
    setBoard(emptyBoard());
    setWinner(null);
    setWinningCells(null);
    setIsTie(false);
    setCurrentPlayer("R");
    setMatchReport("");
    setStatusMessage("Nieuwe ronde!");
  };

  const saveGame = async (slotName: string, isQuicksave = false) => {
    if (!user) return;
    try {
      await apiCall("POST", `/api/saves/${slotName}`, {
        board: JSON.stringify(board),
        currentPlayer,
        winner,
        isTie,
        gameMode,
        aiDifficulty,
        scoreR,
        scoreY,
        targetScore,
        playerName: user.username,
        summary: isQuicksave ? "Gepauzeerd Spel" : `${gameMode} - ${new Date().toLocaleString("nl-NL")}`,
      });
      if (!isQuicksave) setStatusMessage(`Opgeslagen in Slot ${slotName.replace("slot_", "")}!`);
      refreshSaves();
    } catch {}
  };

  const loadGame = async (slotName: string) => {
    try {
      const data = await apiCall("GET", `/api/saves/${slotName}`);
      if (!data) return;
      let loadedBoard = data.board;
      if (typeof loadedBoard === "string") loadedBoard = JSON.parse(loadedBoard);
      setBoard(loadedBoard);
      setCurrentPlayer(data.currentPlayer);
      setWinner(data.winner);
      setIsTie(data.isTie);
      setGameMode(data.gameMode);
      setAiDifficulty(data.aiDifficulty || AI_LEVELS.MEDIUM);
      setScoreR(data.scoreR || 0);
      setScoreY(data.scoreY || 0);
      setTargetScore(data.targetScore || 1);
      setWinningCells(data.winner ? getWinningCells(loadedBoard) : null);
      setCurrentView("game");
      setStatusMessage("Spel geladen!");
      setMatchReport("");

      if (data.gameMode === GAME_MODES.AI) {
        const level = data.aiDifficulty || AI_LEVELS.MEDIUM;
        const badgeIcon = RANK_SYSTEM.find((r: any) => r.id === level.badge)?.icon || "🤖";
        const smileyIcon = SHOP_ITEMS.SMILEYS.find((s) => s.id === level.smiley)?.icon || "😐";
        setOpponentProfile({ badge: badgeIcon, smiley: smileyIcon });
        setLocalPlayer("Y");
      }

      if (slotName === "quicksave") {
        await apiCall("DELETE", `/api/saves/quicksave`);
        refreshSaves();
      }
    } catch {}
  };

  const deleteSave = async (slotName: string) => {
    try {
      await apiCall("DELETE", `/api/saves/${slotName}`);
      refreshSaves();
    } catch {}
  };

  const goToMainMenu = async () => {
    if (currentView === "game" && !winner && !isTie && board.some((r) => r.some((c) => c !== null))) {
      await saveGame("quicksave", true);
    }
    setCurrentView("menu");
    setMatchReport("");
  };

  const createMultiplayerGame = async () => {
    try {
      const rank = getRankForWins(userStats?.wins || 0);
      const smiley = SHOP_ITEMS.SMILEYS.find((s) => s.id === userStats?.equipped?.smiley)?.icon || "🙂";
      const game = await apiCall("POST", "/api/lobby", {
        board: JSON.stringify(emptyBoard()),
        profile: { badge: rank.icon, smiley },
      });
      setGameId(game.id);
      setLocalPlayer("R");
      setGameMode(GAME_MODES.MULTIPLAYER_ACTIVE);
      setBoard(emptyBoard());
      setCurrentPlayer("R");
      setWinner(null);
      setWinningCells(null);
      setIsTie(false);
      setScoreR(0);
      setScoreY(0);
      setTargetScore(1);
      setCurrentView("game");
      setStatusMessage("Wachten op tegenstander...");
      setMatchReport("");
    } catch {}
  };

  const joinMultiplayerGame = async (id: string) => {
    try {
      const rank = getRankForWins(userStats?.wins || 0);
      const smiley = SHOP_ITEMS.SMILEYS.find((s) => s.id === userStats?.equipped?.smiley)?.icon || "🙂";
      const game = await apiCall("POST", `/api/lobby/${id}/join`, {
        profile: { badge: rank.icon, smiley },
      });
      setGameId(id);
      setLocalPlayer("Y");
      if (game.playerRProfile) setOpponentProfile(game.playerRProfile);
      setGameMode(GAME_MODES.MULTIPLAYER_ACTIVE);
      let loadedBoard = game.board;
      if (typeof loadedBoard === "string") loadedBoard = JSON.parse(loadedBoard);
      setBoard(loadedBoard);
      setCurrentPlayer(game.currentPlayer);
      setWinner(null);
      setWinningCells(null);
      setIsTie(false);
      setScoreR(0);
      setScoreY(0);
      setTargetScore(1);
      setCurrentView("game");
      setStatusMessage("Verbonden! Spel begint.");
      setMatchReport("");
    } catch {}
  };

  const buyItem = async (itemId: string, cost: number) => {
    try {
      const updated = await apiCall("POST", "/api/shop/buy", { itemId, cost });
      setUserStats(updated);
    } catch {}
  };

  const equipItem = async (type: string, itemId: string) => {
    try {
      const updated = await apiCall("POST", "/api/shop/equip", { type, itemId });
      setUserStats(updated);
    } catch {}
  };

  const doPrestige = async () => {
    try {
      const updated = await apiCall("POST", "/api/stats/prestige");
      setUserStats(updated);
      setShowPrestige(false);
    } catch {}
  };

  const generateMatchReport = () => {
    setIsReportThinking(true);
    const winText = winner ? `${PLAYER_NAMES[winner]} wint!` : "Gelijkspel!";
    const totalMoves = board.flat().filter((c) => c !== null).length;
    const reports = [
      `Wat een wedstrijd! Na ${totalMoves} zetten is het duidelijk: ${winText} Het publiek gaat uit z'n dak!`,
      `Een episch gevecht! ${winText} De strategie was meesterlijk en de spanning om te snijden.`,
      `${winText} Dit was een historische partij die we nog lang zullen herinneren. ${totalMoves} zetten vol spanning!`,
      `De arena trilt na deze ongelooflijke wedstrijd! ${winText} Wat. Een. Show!`,
      `Na ${totalMoves} briljante zetten komt het verdict: ${winText} De fans zijn door het dolle heen!`,
    ];
    setTimeout(() => {
      setMatchReport(reports[Math.floor(Math.random() * reports.length)]);
      setIsReportThinking(false);
    }, 1000);
  };

  const handleLogout = () => {
    document.cookie = "REPL_AUTH=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
    setUser(null);
    setUserStats(null);
    setCurrentView("menu");
    window.location.reload();
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900 text-white">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-yellow-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-400">Laden...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4 space-y-6">
        <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-yellow-400 to-red-500 bg-clip-text text-transparent text-center">
          Tzal wel zijn! 4 op een rij by Glenn!
        </h1>
        <div className="w-full max-w-md bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 text-center space-y-6">
          <div className="text-6xl mb-4">🎮</div>
          <p className="text-slate-300 text-lg">Log in om te spelen</p>
          <button
            onClick={() => {
              if ((window as any).LoginWithReplit) {
                (window as any).LoginWithReplit();
              } else {
                window.location.reload();
              }
            }}
            className="w-full py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition text-lg"
          >
            Inloggen met Replit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="font-sans">
      {showPrestige && <PrestigeModal stats={userStats} onConfirm={doPrestige} onCancel={() => setShowPrestige(false)} />}

      {currentView === "menu" && (
        <MainMenu
          onNew={() => setCurrentView("modes")}
          onShop={() => setCurrentView("shop")}
          onTrophies={() => setCurrentView("trophies")}
          onSaves={() => { refreshSaves(); setCurrentView("saves"); }}
          onLobby={() => setCurrentView("lobby")}
          onRanking={() => setCurrentView("ranking")}
          hasQuicksave={hasQuicksave}
          onResume={() => loadGame("quicksave")}
          playerName={user.username}
          stats={userStats}
          onPrestige={() => setShowPrestige(true)}
          onLogout={handleLogout}
          profileImage={user.profileImage}
        />
      )}

      {currentView === "modes" && (
        <ModesScreen
          onSelect={(mode, diff, bestOf) => startNewGame(mode, diff, bestOf)}
          onBack={() => setCurrentView("menu")}
        />
      )}

      {currentView === "game" && (
        <GameScreen
          board={board}
          currentPlayer={currentPlayer}
          winner={winner}
          winningCells={winningCells}
          isTie={isTie}
          onMove={handleMove}
          onBack={goToMainMenu}
          statusMessage={statusMessage}
          gameMode={gameMode}
          scoreR={scoreR}
          scoreY={scoreY}
          targetScore={targetScore}
          onNewRound={newRound}
          onMatchReport={generateMatchReport}
          matchReport={matchReport}
          isReportThinking={isReportThinking}
          playerName={user.username}
          opponentProfile={opponentProfile}
          userStats={userStats}
          onSaveSlot={(slot) => saveGame(slot)}
        />
      )}

      {currentView === "shop" && (
        <ShopScreen stats={userStats} onBuy={buyItem} onEquip={equipItem} onBack={() => setCurrentView("menu")} />
      )}

      {currentView === "trophies" && (
        <TrophiesScreen stats={userStats} onBack={() => setCurrentView("menu")} />
      )}

      {currentView === "saves" && (
        <SavesScreen saves={saves} onLoad={loadGame} onDelete={deleteSave} onBack={() => setCurrentView("menu")} />
      )}

      {currentView === "lobby" && (
        <LobbyScreen games={lobbyGames} onCreate={createMultiplayerGame} onJoin={joinMultiplayerGame} onBack={() => setCurrentView("menu")} />
      )}

      {currentView === "ranking" && (
        <RankingScreen rankings={rankings} playerName={user.username} onBack={() => setCurrentView("menu")} />
      )}
    </div>
  );
}

export default App;
