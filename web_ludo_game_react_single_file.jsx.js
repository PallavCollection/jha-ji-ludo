import React, { useState, useEffect } from "react";

/**
 * Single-file React Ludo (simplified rules)
 * - Tailwind CSS classes used for styling (no explicit import)
 * - 2-4 local players (hotseat)
 * - Simplified track: 52 squares around the board. No separate home-stretch.
 * - Token states: -1 = yard (not on board), 0..51 = position on track, 52 = finished
 * - Enter onto board only on a roll of 6
 * - Capture: if a token lands on opponent's token, opponent token returns to yard
 * - Win: first player to get all 4 tokens to `finished` wins
 *
 * How to use:
 * 1. Put this component in a React app (create-react-app / Vite).
 * 2. Ensure Tailwind is enabled or replace classes with your styles.
 * 3. Import and render <LudoGame /> in your app.
 *
 */

const DEFAULT_PLAYERS = 4;
const TOKENS_PER_PLAYER = 4;
const TRACK_LENGTH = 52; // simplified track

function uid(playerIndex, tokenIndex) {
  return `p${playerIndex}t${tokenIndex}`;
}

function startingSquareForPlayer(playerIndex) {
  // evenly spaced starting squares for 4 players
  // player 0 -> square 0, player1 -> 13, player2 -> 26, player3 -> 39
  return Math.floor((TRACK_LENGTH / DEFAULT_PLAYERS) * playerIndex) % TRACK_LENGTH;
}

export default function LudoGame() {
  const [numPlayers, setNumPlayers] = useState(4);
  const [players, setPlayers] = useState(() => initPlayers(4));
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [dice, setDice] = useState(null);
  const [message, setMessage] = useState("Welcome to Ludo — simplified rules");
  const [selectedToken, setSelectedToken] = useState(null);
  const [rollsLeft, setRollsLeft] = useState(1);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    // reset when numPlayers changes
    setPlayers(initPlayers(numPlayers));
    setCurrentPlayer(0);
    setDice(null);
    setMessage("Game reset — ready!");
    setSelectedToken(null);
    setRollsLeft(1);
    setHistory([]);
  }, [numPlayers]);

  function resetGame() {
    setPlayers(initPlayers(numPlayers));
    setCurrentPlayer(0);
    setDice(null);
    setMessage("Game reset — ready!");
    setSelectedToken(null);
    setRollsLeft(1);
    setHistory([]);
  }

  function rollDice() {
    if (rollsLeft <= 0) return;
    const r = Math.floor(Math.random() * 6) + 1;
    setDice(r);
    setRollsLeft((v) => v - 1);
    setMessage(`Player ${currentPlayer + 1} rolled a ${r}`);

    // If roll gives no possible moves, pass turn after brief pause
    setTimeout(() => {
      const moves = getAvailableMoves(players, currentPlayer, r);
      if (moves.length === 0) {
        setMessage((m) => m + " — no moves available, passing turn.");
        passTurn();
      } else if (moves.length === 1) {
        // auto-move if only one choice
        moveToken(currentPlayer, moves[0], r);
      } else {
        // multiple options: user must select token
        setMessage((m) => m + " — select a token to move.");
      }
    }, 300);
  }

  function passTurn() {
    setSelectedToken(null);
    setDice(null);
    setRollsLeft(1);
    setCurrentPlayer((p) => (p + 1) % numPlayers);
  }

  function moveToken(playerIndex, tokenIndex, diceValue) {
    setPlayers((prev) => {
      const next = prev.map((pl, pi) => ({ ...pl, tokens: pl.tokens.map((t) => ({ ...t })) }));
      const player = next[playerIndex];
      const token = player.tokens[tokenIndex];

      // rules:
      // if token is in yard (-1): can only enter if diceValue === 6 -> place on starting square
      if (token.pos === -1) {
        if (diceValue !== 6) return prev; // invalid
        token.pos = startingSquareForPlayer(playerIndex);
      } else if (token.pos === TRACK_LENGTH) {
        // already finished
        return prev;
      } else {
        // move forward
        token.pos = (token.pos + diceValue) % TRACK_LENGTH;
      }

      // check capture: if any other player's token is on same square -> send them to yard
      for (let pi = 0; pi < next.length; pi++) {
        if (pi === playerIndex) continue;
        for (let ti = 0; ti < next[pi].tokens.length; ti++) {
          const other = next[pi].tokens[ti];
          if (other.pos === token.pos && other.pos !== -1 && other.pos !== TRACK_LENGTH) {
            // capture
            other.pos = -1;
            next[pi].captured += 1;
            addHistory(`${next[playerIndex].name} captured ${next[pi].name}'s token`);
          }
        }
      }

      // check finish condition: very simplified — if a token makes full loop and lands on its starting square after at least one full lap, mark finished
      // We'll track steps moved in token.steps.
      token.steps = (token.steps || 0) + (token.pos === -1 ? 0 : diceValue);
      if (token.steps >= TRACK_LENGTH) {
        token.pos = TRACK_LENGTH; // finished
        addHistory(`${next[playerIndex].name} finished a token!`);
      }

      // if dice was 6 give an extra roll to same player
      if (diceValue === 6) {
        setCurrentPlayer(playerIndex);
        setRollsLeft(1);
        setMessage(`${next[playerIndex].name} rolled a 6 — roll again!`);
      } else {
        setCurrentPlayer((p) => (p + 1) % numPlayers);
        setRollsLeft(1);
      }

      setSelectedToken(null);
      setDice(null);

      // check win
      const winner = next.find((pl) => pl.tokens.every((t) => t.pos === TRACK_LENGTH));
      if (winner) setMessage(`${winner.name} wins! 🎉`);

      return next;
    });
  }

  function addHistory(text) {
    setHistory((h) => [`${new Date().toLocaleTimeString()}: ${text}`, ...h].slice(0, 50));
  }

  function handleTokenClick(pi, ti) {
    if (pi !== currentPlayer) return; // only current player's tokens clickable
    if (dice == null) return; // must roll first
    const moves = getAvailableMoves(players, currentPlayer, dice);
    const allowed = moves.find((m) => m === ti);
    if (allowed === undefined) {
      setMessage('Selected token cannot move with this roll');
      return;
    }
    moveToken(pi, ti, dice);
  }

  return (
    <div className="p-4 min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">Ludo — Web (Simplified)</h1>
          <div>
            <label className="mr-2">Players:</label>
            <select
              value={numPlayers}
              onChange={(e) => setNumPlayers(Number(e.target.value))}
              className="p-1 border rounded"
            >
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
            </select>
            <button onClick={resetGame} className="ml-3 px-3 py-1 border rounded">Reset</button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {/* Board area */}
          <div className="col-span-2">
            <BoardView players={players} onTokenClick={handleTokenClick} currentPlayer={currentPlayer} />

            <div className="mt-4 p-3 border rounded bg-white">
              <div className="flex items-center gap-4">
                <div>
                  <button
                    onClick={rollDice}
                    className="px-4 py-2 bg-indigo-600 text-white rounded disabled:opacity-50"
                    disabled={rollsLeft <= 0}
                  >
                    Roll Dice
                  </button>
                </div>
                <div className="text-lg">Dice: <span className="font-bold">{dice ?? '-'}</span></div>
                <div>Turn: <strong>{players[currentPlayer]?.name}</strong></div>
                <div className="ml-auto text-sm text-slate-600">{message}</div>
              </div>

              <div className="mt-3">
                <small className="text-slate-500">How to play: Roll the dice. Roll a 6 to enter token from yard. Click your token to move when multiple moves possible. Capture opponents by landing on them.</small>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {players.map((pl, i) => (
                <div key={pl.name} className="p-3 border rounded bg-white">
                  <div className="font-semibold">{pl.name}</div>
                  <div className="text-sm text-slate-600">Captured: {pl.captured}</div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {pl.tokens.map((t, ti) => (
                      <div key={ti} className="p-2 border rounded text-center cursor-pointer" onClick={() => handleTokenClick(i, ti)}>
                        <div className="text-xs">Token {ti + 1}</div>
                        <div className="font-bold">{t.pos === -1 ? 'Yard' : t.pos === TRACK_LENGTH ? '🏁' : t.pos}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

          </div>

          {/* Right column: history & rules */}
          <div>
            <div className="p-3 border rounded bg-white mb-4">
              <h3 className="font-semibold mb-2">Game History</h3>
              <div className="max-h-48 overflow-auto text-sm">
                {history.length === 0 ? <div className="text-slate-500">No moves yet</div> : history.map((h, idx) => <div key={idx} className="py-1">{h}</div>)}
              </div>
            </div>

            <div className="p-3 border rounded bg-white">
              <h3 className="font-semibold mb-2">Rules (Simplified)</h3>
              <ul className="text-sm list-disc list-inside text-slate-600">
                <li>Roll a 6 to move a token from yard to your start square.</li>
                <li>Tokens move forward by the dice number.</li>
                <li>Landing on an opponent's token sends it back to their yard.</li>
                <li>Complete one full loop (52 steps) to finish a token.</li>
                <li>First player to finish all tokens wins.</li>
              </ul>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

function initPlayers(count) {
  const arr = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      id: i,
      name: `Player ${i + 1}`,
      color: playerColor(i),
      captured: 0,
      tokens: new Array(TOKENS_PER_PLAYER).fill(0).map(() => ({ pos: -1, steps: 0 })),
    });
  }
  return arr;
}

function playerColor(i) {
  const colors = ["bg-red-500", "bg-green-500", "bg-yellow-500", "bg-blue-500"];
  return colors[i % colors.length];
}

function getAvailableMoves(players, playerIndex, diceValue) {
  const pl = players[playerIndex];
  const moves = [];
  for (let i = 0; i < pl.tokens.length; i++) {
    const t = pl.tokens[i];
    if (t.pos === TRACK_LENGTH) continue; // finished
    if (t.pos === -1) {
      if (diceValue === 6) moves.push(i);
    } else {
      // normal move
      moves.push(i);
    }
  }
  return moves;
}

function BoardView({ players, onTokenClick, currentPlayer }) {
  // render the track as a horizontal list of squares (simplified visual)
  const squares = new Array(TRACK_LENGTH).fill(0).map((_, i) => i);

  // compute tokens per square
  const tokensOnSquare = {};
  players.forEach((pl, pi) => {
    pl.tokens.forEach((t, ti) => {
      if (t.pos >= 0 && t.pos < TRACK_LENGTH) {
        const key = t.pos;
        tokensOnSquare[key] = tokensOnSquare[key] || [];
        tokensOnSquare[key].push({ playerIndex: pi, tokenIndex: ti });
      }
    });
  });

  return (
    <div className="p-3 border rounded bg-white">
      <div className="mb-2 font-semibold">Board</div>
      <div className="overflow-auto">
        <div className="flex flex-wrap gap-1">
          {squares.map((s) => (
            <div key={s} className={`w-12 h-12 border rounded flex flex-col items-center justify-center relative bg-white`}>
              <div className="absolute top-1 left-1 text-xs text-slate-400">{s}</div>
              <div className="flex items-center gap-1">{
                (tokensOnSquare[s] || []).map((tk) => (
                  <div key={uid(tk.playerIndex, tk.tokenIndex)} onClick={() => onTokenClick(tk.playerIndex, tk.tokenIndex)} className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs cursor-pointer ${playerColor(tk.playerIndex)}`}>
                    {tk.tokenIndex + 1}
                  </div>
                ))
              }</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 text-xs text-slate-500">Tip: Tokens are clickable. Only current player's tokens are actionable.</div>
    </div>
  );
}
