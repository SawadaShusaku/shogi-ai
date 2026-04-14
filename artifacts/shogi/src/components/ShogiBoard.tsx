import { useState, useCallback, useMemo } from "react";
import type {
  Board,
  Cell,
  Position,
  Player,
  PieceType,
  Hand,
  Move,
} from "@/lib/shogi-engine";
import {
  PIECE_KANJI,
  PIECE_KANJI_GOTE,
  getValidMovesForPiece,
  getDropMoves,
  isPromoted,
} from "@/lib/shogi-engine";

interface ShogiBoardProps {
  board: Board;
  currentPlayer: Player;
  senteHand: Hand;
  goteHand: Hand;
  onMove: (move: Move) => void;
  disabled: boolean;
  lastMove: Move | null;
  inCheck: boolean;
}

export default function ShogiBoard({
  board,
  currentPlayer,
  senteHand,
  goteHand,
  onMove,
  disabled,
  lastMove,
  inCheck,
}: ShogiBoardProps) {
  const [selectedPiece, setSelectedPiece] = useState<Position | null>(null);
  const [selectedHandPiece, setSelectedHandPiece] = useState<PieceType | null>(
    null
  );
  const [validTargets, setValidTargets] = useState<
    { to: Position; promote: boolean }[]
  >([]);
  const [showPromoteDialog, setShowPromoteDialog] = useState<{
    to: Position;
    from: Position;
    piece: PieceType;
  } | null>(null);

  const hand = currentPlayer === "sente" ? senteHand : goteHand;

  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (disabled || currentPlayer !== "sente") return;

      if (showPromoteDialog) return;

      if (selectedHandPiece) {
        const opponentHand = currentPlayer === "sente" ? goteHand : senteHand;
        const dropMoves = getDropMoves(board, "sente", hand, opponentHand);
        const isValidDrop = dropMoves.some(
          (d) =>
            d.piece === selectedHandPiece && d.to.row === row && d.to.col === col
        );
        if (isValidDrop) {
          onMove({
            type: "drop",
            to: { row, col },
            piece: selectedHandPiece,
            promote: false,
          });
          setSelectedHandPiece(null);
          setValidTargets([]);
        }
        return;
      }

      if (selectedPiece) {
        const target = validTargets.filter(
          (t) => t.to.row === row && t.to.col === col
        );

        if (target.length > 0) {
          const hasPromote = target.some((t) => t.promote);
          const hasNoPromote = target.some((t) => !t.promote);

          if (hasPromote && hasNoPromote) {
            setShowPromoteDialog({
              to: { row, col },
              from: selectedPiece,
              piece: board[selectedPiece.row][selectedPiece.col].piece!,
            });
            return;
          }

          const captured = board[row][col].piece;
          onMove({
            type: "move",
            from: selectedPiece,
            to: { row, col },
            piece: board[selectedPiece.row][selectedPiece.col].piece!,
            promote: hasPromote,
            captured: captured ?? null,
          });
          setSelectedPiece(null);
          setValidTargets([]);
          return;
        }

        if (
          board[row][col].piece &&
          board[row][col].owner === "sente"
        ) {
          const pos = { row, col };
          const moves = getValidMovesForPiece(board, pos, "sente", hand);
          setSelectedPiece(pos);
          setValidTargets(moves);
          setSelectedHandPiece(null);
          return;
        }

        setSelectedPiece(null);
        setValidTargets([]);
        return;
      }

      const cell = board[row][col];
      if (cell.piece && cell.owner === "sente") {
        const pos = { row, col };
        const moves = getValidMovesForPiece(board, pos, "sente", hand);
        setSelectedPiece(pos);
        setValidTargets(moves);
        setSelectedHandPiece(null);
      }
    },
    [
      board,
      selectedPiece,
      selectedHandPiece,
      validTargets,
      disabled,
      currentPlayer,
      hand,
      onMove,
      showPromoteDialog,
    ]
  );

  const handleHandClick = useCallback(
    (piece: PieceType) => {
      if (disabled || currentPlayer !== "sente") return;
      if (selectedHandPiece === piece) {
        setSelectedHandPiece(null);
        setValidTargets([]);
        return;
      }
      setSelectedPiece(null);
      setSelectedHandPiece(piece);
      const opponentHand = currentPlayer === "sente" ? goteHand : senteHand;
      const drops = getDropMoves(board, "sente", hand, opponentHand);
      const filtered = drops.filter((d) => d.piece === piece);
      setValidTargets(filtered.map((d) => ({ to: d.to, promote: false })));
    },
    [board, disabled, currentPlayer, hand, senteHand, goteHand, selectedHandPiece]
  );

  const handlePromoteChoice = useCallback(
    (promote: boolean) => {
      if (!showPromoteDialog) return;
      const { to, from, piece } = showPromoteDialog;
      const captured = board[to.row][to.col].piece;
      onMove({
        type: "move",
        from,
        to,
        piece,
        promote,
        captured: captured ?? null,
      });
      setShowPromoteDialog(null);
      setSelectedPiece(null);
      setValidTargets([]);
    },
    [showPromoteDialog, board, onMove]
  );

  const isValidTarget = useCallback(
    (row: number, col: number) => {
      return validTargets.some((t) => t.to.row === row && t.to.col === col);
    },
    [validTargets]
  );

  const isLastMoveCell = useCallback(
    (row: number, col: number) => {
      if (!lastMove) return false;
      if (lastMove.to.row === row && lastMove.to.col === col) return true;
      if (
        lastMove.from &&
        lastMove.from.row === row &&
        lastMove.from.col === col
      )
        return true;
      return false;
    },
    [lastMove]
  );

  const kingPos = useMemo(() => {
    if (!inCheck) return null;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (
          board[r][c].piece === "king" &&
          board[r][c].owner === currentPlayer
        ) {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }, [board, inCheck, currentPlayer]);

  const handCounts = (pieces: Hand) => {
    const counts: Partial<Record<PieceType, number>> = {};
    for (const p of pieces) {
      counts[p] = (counts[p] || 0) + 1;
    }
    return counts;
  };

  const renderHandPiece = (piece: PieceType, count: number, owner: Player) => {
    const isSelected = owner === "sente" && selectedHandPiece === piece;
    const kanji = owner === "sente" ? PIECE_KANJI[piece] : PIECE_KANJI_GOTE[piece];
    return (
      <button
        key={`${owner}-${piece}`}
        onClick={() => owner === "sente" && handleHandClick(piece)}
        className={`
          w-10 h-10 flex items-center justify-center relative text-lg font-bold
          border border-amber-800/30 rounded
          transition-all duration-150
          ${
            isSelected
              ? "bg-amber-400 ring-2 ring-amber-500 shadow-lg scale-105"
              : owner === "sente"
              ? "bg-amber-100 hover:bg-amber-200 cursor-pointer"
              : "bg-amber-100/70"
          }
          ${owner === "gote" ? "rotate-180" : ""}
        `}
        disabled={owner !== "sente" || disabled}
      >
        <span className="text-amber-950">{kanji}</span>
        {count > 1 && (
          <span className={`absolute -top-1 -right-1 text-xs bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center ${owner === "gote" ? "rotate-180" : ""}`}>
            {count}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="relative">
      {showPromoteDialog && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 rounded-lg">
          <div className="bg-white rounded-xl p-6 shadow-2xl border-2 border-amber-600">
            <p className="text-center mb-4 font-bold text-lg text-amber-950">
              成りますか？
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => handlePromoteChoice(true)}
                className="px-6 py-3 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 transition-colors shadow-md"
              >
                成る
              </button>
              <button
                onClick={() => handlePromoteChoice(false)}
                className="px-6 py-3 bg-gray-600 text-white rounded-lg font-bold hover:bg-gray-700 transition-colors shadow-md"
              >
                不成
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-6 items-start">
        <div className="flex flex-col items-center gap-2">
          <div className="text-sm font-semibold text-amber-800 mb-1">
            後手持ち駒
          </div>
          <div className="flex flex-wrap gap-1 max-w-[120px] justify-center min-h-[44px] p-2 bg-amber-50 rounded-lg border border-amber-200">
            {Object.entries(handCounts(goteHand)).map(([piece, count]) =>
              renderHandPiece(piece as PieceType, count, "gote")
            )}
            {goteHand.length === 0 && (
              <span className="text-xs text-amber-400">なし</span>
            )}
          </div>
        </div>

        <div className="relative">
          <div className="flex mb-1 ml-1">
            {[9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
              <div
                key={n}
                className="w-12 h-5 flex items-center justify-center text-xs text-amber-700 font-medium"
              >
                {n}
              </div>
            ))}
          </div>

          <div className="flex">
            <div
              className="bg-amber-100 border-2 border-amber-800 shadow-xl"
              style={{
                backgroundImage:
                  "linear-gradient(135deg, #f5e6c8 25%, #eddbb3 25%, #eddbb3 50%, #f5e6c8 50%, #f5e6c8 75%, #eddbb3 75%)",
                backgroundSize: "4px 4px",
              }}
            >
              {board.map((row, rowIdx) => (
                <div key={rowIdx} className="flex">
                  {row.map((cell, colIdx) => {
                    const isSelected =
                      selectedPiece?.row === rowIdx &&
                      selectedPiece?.col === colIdx;
                    const isTarget = isValidTarget(rowIdx, colIdx);
                    const isLast = isLastMoveCell(rowIdx, colIdx);
                    const isKingCheck =
                      kingPos?.row === rowIdx && kingPos?.col === colIdx;

                    return (
                      <button
                        key={`${rowIdx}-${colIdx}`}
                        onClick={() => handleCellClick(rowIdx, colIdx)}
                        className={`
                          w-12 h-12 flex items-center justify-center relative
                          border border-amber-800/40
                          transition-all duration-100
                          ${isSelected ? "bg-amber-300/80 ring-2 ring-amber-500 z-10" : ""}
                          ${isTarget ? "bg-green-300/50" : ""}
                          ${isLast ? "bg-blue-200/40" : ""}
                          ${isKingCheck ? "bg-red-300/60" : ""}
                          ${!isSelected && !isTarget && !isLast && !isKingCheck ? "hover:bg-amber-200/50" : ""}
                        `}
                      >
                        {cell.piece && (
                          <span
                            className={`
                              text-xl font-bold select-none
                              ${cell.owner === "gote" ? "rotate-180" : ""}
                              ${isPromoted(cell.piece) ? "text-red-700" : "text-amber-950"}
                            `}
                          >
                            {cell.owner === "gote"
                              ? PIECE_KANJI_GOTE[cell.piece]
                              : PIECE_KANJI[cell.piece]}
                          </span>
                        )}
                        {isTarget && !cell.piece && (
                          <div className="w-3 h-3 rounded-full bg-green-500/60" />
                        )}
                        {isTarget && cell.piece && (
                          <div className="absolute inset-0 border-3 border-green-500/60 rounded-sm" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex flex-col ml-1">
              {["一", "二", "三", "四", "五", "六", "七", "八", "九"].map(
                (n, i) => (
                  <div
                    key={i}
                    className="w-5 h-12 flex items-center justify-center text-xs text-amber-700 font-medium"
                  >
                    {n}
                  </div>
                )
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="text-sm font-semibold text-amber-800 mb-1">
            先手持ち駒
          </div>
          <div className="flex flex-wrap gap-1 max-w-[120px] justify-center min-h-[44px] p-2 bg-amber-50 rounded-lg border border-amber-200">
            {Object.entries(handCounts(senteHand)).map(([piece, count]) =>
              renderHandPiece(piece as PieceType, count, "sente")
            )}
            {senteHand.length === 0 && (
              <span className="text-xs text-amber-400">なし</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
