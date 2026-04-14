import { useState, useEffect, useCallback, useRef } from "react";
import ShogiBoard from "@/components/ShogiBoard";
import GameClock from "@/components/GameClock";
import type { Move, GameState } from "@/lib/shogi-engine";
import {
  createInitialGameState,
  applyMove,
  isInCheck,
  getAllLegalMoves,
  moveToNotation,
} from "@/lib/shogi-engine";

const AI_MOVE_ENDPOINT = "/api/shogi/ai-move";
const DEFAULT_TIME = 600;

export default function Game() {
  const [gameState, setGameState] = useState<GameState>(
    createInitialGameState(DEFAULT_TIME)
  );
  const [aiThinking, setAiThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (gameState.gameOver) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setGameState((prev) => {
        if (prev.gameOver) return prev;
        const key =
          prev.currentPlayer === "sente" ? "senteTime" : "goteTime";
        const newTime = prev[key] - 1;
        if (newTime <= 0) {
          return {
            ...prev,
            [key]: 0,
            gameOver: true,
            winner: prev.currentPlayer === "sente" ? "gote" : "sente",
            gameOverReason: "時間切れ",
          };
        }
        return { ...prev, [key]: newTime };
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState.gameOver, gameState.currentPlayer]);

  const handlePlayerMove = useCallback(
    (move: Move) => {
      if (gameState.gameOver || gameState.currentPlayer !== "sente") return;
      const newState = applyMove(gameState, move);
      setGameState(newState);
      setAiError(null);
    },
    [gameState]
  );

  useEffect(() => {
    if (
      gameState.currentPlayer !== "gote" ||
      gameState.gameOver ||
      aiThinking
    )
      return;

    const fetchAiMove = async () => {
      setAiThinking(true);
      setAiError(null);

      try {
        const boardData = gameState.board.map((row) =>
          row.map((cell) => ({
            piece: cell.piece,
            owner: cell.owner,
          }))
        );

        const response = await fetch(AI_MOVE_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            board: boardData,
            senteHand: gameState.senteHand,
            goteHand: gameState.goteHand,
            moveHistory: gameState.moveHistory.map(moveToNotation),
          }),
        });

        if (!response.ok) {
          const errData = (await response.json()) as { message?: string };
          throw new Error(errData.message || "AI error");
        }

        const rawAiMove = (await response.json()) as Record<string, unknown>;
        const rawTo = rawAiMove.to as { row?: unknown; col?: unknown } | undefined;
        const rawFrom = rawAiMove.from as { row?: unknown; col?: unknown } | null | undefined;

        if (
          !rawTo ||
          typeof rawTo.row !== "number" ||
          typeof rawTo.col !== "number" ||
          typeof rawAiMove.piece !== "string"
        ) {
          throw new Error("AI returned malformed move data");
        }

        const aiTo = { row: rawTo.row, col: rawTo.col };
        const aiFrom = rawFrom && typeof rawFrom.row === "number" && typeof rawFrom.col === "number"
          ? { row: rawFrom.row, col: rawFrom.col }
          : null;
        const aiPiece = rawAiMove.piece as string;
        const aiMoveType = rawAiMove.moveType === "drop" ? "drop" : "move";
        const aiPromote = typeof rawAiMove.promote === "boolean" ? rawAiMove.promote : false;

        setGameState((prev) => {
          const legalMoves = getAllLegalMoves(
            prev.board,
            "gote",
            prev.goteHand,
            prev.senteHand
          );

          let matchedMove: Move | null = null;

          if (aiMoveType === "drop") {
            matchedMove = legalMoves.find(
              (m) =>
                m.type === "drop" &&
                m.piece === aiPiece &&
                m.to.row === aiTo.row &&
                m.to.col === aiTo.col
            ) ?? null;
          } else {
            matchedMove = legalMoves.find(
              (m) =>
                m.type === "move" &&
                m.from?.row === aiFrom?.row &&
                m.from?.col === aiFrom?.col &&
                m.to.row === aiTo.row &&
                m.to.col === aiTo.col &&
                m.promote === aiPromote
            ) ?? null;

            if (!matchedMove && aiFrom) {
              matchedMove = legalMoves.find(
                (m) =>
                  m.type === "move" &&
                  m.from?.row === aiFrom.row &&
                  m.from?.col === aiFrom.col &&
                  m.to.row === aiTo.row &&
                  m.to.col === aiTo.col
              ) ?? null;
            }
          }

          if (!matchedMove) {
            if (legalMoves.length > 0) {
              const randomIdx = Math.floor(Math.random() * legalMoves.length);
              matchedMove = legalMoves[randomIdx];
              setAiError("AIの手が不正だったため、ランダムな手を指しました");
            } else {
              return {
                ...prev,
                gameOver: true,
                winner: "sente" as const,
                gameOverReason: "AIの合法手なし",
              };
            }
          }

          return applyMove(prev, matchedMove);
        });
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : "Unknown error";
        setGameState((prev) => {
          const legalMoves = getAllLegalMoves(
            prev.board,
            "gote",
            prev.goteHand,
            prev.senteHand
          );
          if (legalMoves.length > 0) {
            const randomIdx = Math.floor(Math.random() * legalMoves.length);
            const fallbackMove = legalMoves[randomIdx];
            setAiError(
              `AI接続エラー: ${errMsg}。ランダムな手を指しました。`
            );
            return applyMove(prev, fallbackMove);
          }
          setAiError(`AI接続エラー: ${errMsg}`);
          return {
            ...prev,
            gameOver: true,
            winner: "sente" as const,
            gameOverReason: "AIの合法手なし",
          };
        });
      } finally {
        setAiThinking(false);
      }
    };

    const timeout = setTimeout(fetchAiMove, 500);
    return () => clearTimeout(timeout);
  }, [gameState.currentPlayer, gameState.gameOver, aiThinking]);

  const handleNewGame = useCallback(() => {
    setGameState(createInitialGameState(DEFAULT_TIME));
    setAiThinking(false);
    setAiError(null);
  }, []);

  const lastMove =
    gameState.moveHistory.length > 0
      ? gameState.moveHistory[gameState.moveHistory.length - 1]
      : null;

  const currentCheck = isInCheck(gameState.board, gameState.currentPlayer);

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 flex flex-col items-center py-6 px-4">
      <h1 className="text-3xl font-bold text-amber-900 mb-2 tracking-wide">
        将棋
      </h1>
      <p className="text-sm text-amber-700 mb-6">AI対戦</p>

      {gameState.gameOver && (
        <div className="mb-4 p-4 rounded-xl bg-white/90 shadow-lg border-2 border-amber-600 text-center max-w-md">
          <div className="text-2xl font-bold text-amber-900 mb-2">
            {gameState.winner === "sente" ? "あなたの勝ち！" : "AIの勝ち"}
          </div>
          <div className="text-sm text-amber-700 mb-3">
            {gameState.gameOverReason}
          </div>
          <button
            onClick={handleNewGame}
            className="px-6 py-2 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors shadow"
          >
            新規対局
          </button>
        </div>
      )}

      {aiError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm max-w-md text-center">
          {aiError}
        </div>
      )}

      <div className="flex gap-8 items-start">
        <div className="flex flex-col gap-4">
          <GameClock
            senteTime={gameState.senteTime}
            goteTime={gameState.goteTime}
            currentPlayer={gameState.currentPlayer}
            gameOver={gameState.gameOver}
          />

          <div className="p-3 rounded-lg bg-white/80 border border-amber-200 text-center">
            <div className="text-xs text-amber-600 mb-1">手番</div>
            <div className="text-lg font-bold text-amber-900">
              {gameState.currentPlayer === "sente" ? "先手 (あなた)" : "後手 (AI)"}
            </div>
            {aiThinking && (
              <div className="flex items-center justify-center gap-2 mt-2">
                <div className="w-2 h-2 bg-amber-500 rounded-full animate-bounce" />
                <div
                  className="w-2 h-2 bg-amber-500 rounded-full animate-bounce"
                  style={{ animationDelay: "0.1s" }}
                />
                <div
                  className="w-2 h-2 bg-amber-500 rounded-full animate-bounce"
                  style={{ animationDelay: "0.2s" }}
                />
                <span className="text-xs text-amber-600 ml-1">思考中...</span>
              </div>
            )}
            {currentCheck && !gameState.gameOver && (
              <div className="mt-2 text-red-600 font-bold text-sm animate-pulse">
                王手！
              </div>
            )}
          </div>

          {!gameState.gameOver && (
            <button
              onClick={handleNewGame}
              className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors border border-gray-300"
            >
              投了（新規対局）
            </button>
          )}
        </div>

        <ShogiBoard
          board={gameState.board}
          currentPlayer={gameState.currentPlayer}
          senteHand={gameState.senteHand}
          goteHand={gameState.goteHand}
          onMove={handlePlayerMove}
          disabled={
            gameState.gameOver ||
            aiThinking ||
            gameState.currentPlayer !== "sente"
          }
          lastMove={lastMove}
          inCheck={currentCheck}
        />

        <div className="w-48 max-h-[500px] overflow-y-auto bg-white/80 rounded-lg border border-amber-200 p-3">
          <div className="text-xs font-semibold text-amber-700 mb-2">
            棋譜
          </div>
          {gameState.moveHistory.length === 0 ? (
            <p className="text-xs text-amber-400">まだ手が指されていません</p>
          ) : (
            <div className="space-y-1">
              {gameState.moveHistory.map((move, idx) => (
                <div
                  key={idx}
                  className={`text-xs p-1 rounded ${idx % 2 === 0 ? "bg-amber-50" : "bg-white"}`}
                >
                  <span className="font-mono text-amber-600 mr-1">
                    {idx + 1}.
                  </span>
                  <span className="text-amber-900">
                    {idx % 2 === 0 ? "先手" : "後手"}{" "}
                    {moveToNotation(move)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
