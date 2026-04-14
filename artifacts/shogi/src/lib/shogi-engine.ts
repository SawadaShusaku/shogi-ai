export type Player = "sente" | "gote";

export type PieceType =
  | "king"
  | "rook"
  | "bishop"
  | "gold"
  | "silver"
  | "knight"
  | "lance"
  | "pawn"
  | "promoted_rook"
  | "promoted_bishop"
  | "promoted_silver"
  | "promoted_knight"
  | "promoted_lance"
  | "promoted_pawn";

export interface Cell {
  piece: PieceType | null;
  owner: Player | null;
}

export type Board = Cell[][];
export type Hand = PieceType[];

export interface Position {
  row: number;
  col: number;
}

export interface Move {
  type: "move" | "drop";
  from?: Position;
  to: Position;
  piece: PieceType;
  promote: boolean;
  captured?: PieceType | null;
}

export interface GameState {
  board: Board;
  senteHand: Hand;
  goteHand: Hand;
  currentPlayer: Player;
  moveHistory: Move[];
  gameOver: boolean;
  winner: Player | null;
  gameOverReason: string | null;
  senteTime: number;
  goteTime: number;
}

export const PIECE_KANJI: Record<PieceType, string> = {
  king: "王",
  rook: "飛",
  bishop: "角",
  gold: "金",
  silver: "銀",
  knight: "桂",
  lance: "香",
  pawn: "歩",
  promoted_rook: "龍",
  promoted_bishop: "馬",
  promoted_silver: "全",
  promoted_knight: "圭",
  promoted_lance: "杏",
  promoted_pawn: "と",
};

export const PIECE_KANJI_GOTE: Record<PieceType, string> = {
  king: "玉",
  rook: "飛",
  bishop: "角",
  gold: "金",
  silver: "銀",
  knight: "桂",
  lance: "香",
  pawn: "歩",
  promoted_rook: "龍",
  promoted_bishop: "馬",
  promoted_silver: "全",
  promoted_knight: "圭",
  promoted_lance: "杏",
  promoted_pawn: "と",
};

const PROMOTABLE: PieceType[] = ["rook", "bishop", "silver", "knight", "lance", "pawn"];

const PROMOTION_MAP: Partial<Record<PieceType, PieceType>> = {
  rook: "promoted_rook",
  bishop: "promoted_bishop",
  silver: "promoted_silver",
  knight: "promoted_knight",
  lance: "promoted_lance",
  pawn: "promoted_pawn",
};

const DEMOTION_MAP: Partial<Record<PieceType, PieceType>> = {
  promoted_rook: "rook",
  promoted_bishop: "bishop",
  promoted_silver: "silver",
  promoted_knight: "knight",
  promoted_lance: "lance",
  promoted_pawn: "pawn",
};

export function demotePiece(piece: PieceType): PieceType {
  return DEMOTION_MAP[piece] ?? piece;
}

export function isPromoted(piece: PieceType): boolean {
  return piece.startsWith("promoted_");
}

export function canPromote(piece: PieceType): boolean {
  return PROMOTABLE.includes(piece);
}

export function getPromoted(piece: PieceType): PieceType | null {
  return PROMOTION_MAP[piece] ?? null;
}

export function createInitialBoard(): Board {
  const board: Board = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => ({ piece: null, owner: null }))
  );

  const setPiece = (row: number, col: number, piece: PieceType, owner: Player) => {
    board[row][col] = { piece, owner };
  };

  setPiece(0, 0, "lance", "gote");
  setPiece(0, 1, "knight", "gote");
  setPiece(0, 2, "silver", "gote");
  setPiece(0, 3, "gold", "gote");
  setPiece(0, 4, "king", "gote");
  setPiece(0, 5, "gold", "gote");
  setPiece(0, 6, "silver", "gote");
  setPiece(0, 7, "knight", "gote");
  setPiece(0, 8, "lance", "gote");

  setPiece(1, 1, "rook", "gote");
  setPiece(1, 7, "bishop", "gote");

  for (let c = 0; c < 9; c++) {
    setPiece(2, c, "pawn", "gote");
  }

  for (let c = 0; c < 9; c++) {
    setPiece(6, c, "pawn", "sente");
  }

  setPiece(7, 1, "bishop", "sente");
  setPiece(7, 7, "rook", "sente");

  setPiece(8, 0, "lance", "sente");
  setPiece(8, 1, "knight", "sente");
  setPiece(8, 2, "silver", "sente");
  setPiece(8, 3, "gold", "sente");
  setPiece(8, 4, "king", "sente");
  setPiece(8, 5, "gold", "sente");
  setPiece(8, 6, "silver", "sente");
  setPiece(8, 7, "knight", "sente");
  setPiece(8, 8, "lance", "sente");

  return board;
}

export function createInitialGameState(timeLimit: number = 600): GameState {
  return {
    board: createInitialBoard(),
    senteHand: [],
    goteHand: [],
    currentPlayer: "sente",
    moveHistory: [],
    gameOver: false,
    winner: null,
    gameOverReason: null,
    senteTime: timeLimit,
    goteTime: timeLimit,
  };
}

function getPieceMovements(
  piece: PieceType,
  owner: Player
): { dr: number; dc: number; sliding: boolean }[] {
  const dir = owner === "sente" ? -1 : 1;
  const moves: { dr: number; dc: number; sliding: boolean }[] = [];

  switch (piece) {
    case "king":
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          moves.push({ dr, dc, sliding: false });
        }
      }
      break;
    case "rook":
      moves.push({ dr: -1, dc: 0, sliding: true });
      moves.push({ dr: 1, dc: 0, sliding: true });
      moves.push({ dr: 0, dc: -1, sliding: true });
      moves.push({ dr: 0, dc: 1, sliding: true });
      break;
    case "bishop":
      moves.push({ dr: -1, dc: -1, sliding: true });
      moves.push({ dr: -1, dc: 1, sliding: true });
      moves.push({ dr: 1, dc: -1, sliding: true });
      moves.push({ dr: 1, dc: 1, sliding: true });
      break;
    case "gold":
    case "promoted_silver":
    case "promoted_knight":
    case "promoted_lance":
    case "promoted_pawn":
      moves.push({ dr: dir, dc: -1, sliding: false });
      moves.push({ dr: dir, dc: 0, sliding: false });
      moves.push({ dr: dir, dc: 1, sliding: false });
      moves.push({ dr: 0, dc: -1, sliding: false });
      moves.push({ dr: 0, dc: 1, sliding: false });
      moves.push({ dr: -dir, dc: 0, sliding: false });
      break;
    case "silver":
      moves.push({ dr: dir, dc: -1, sliding: false });
      moves.push({ dr: dir, dc: 0, sliding: false });
      moves.push({ dr: dir, dc: 1, sliding: false });
      moves.push({ dr: -dir, dc: -1, sliding: false });
      moves.push({ dr: -dir, dc: 1, sliding: false });
      break;
    case "knight":
      moves.push({ dr: dir * 2, dc: -1, sliding: false });
      moves.push({ dr: dir * 2, dc: 1, sliding: false });
      break;
    case "lance":
      moves.push({ dr: dir, dc: 0, sliding: true });
      break;
    case "pawn":
      moves.push({ dr: dir, dc: 0, sliding: false });
      break;
    case "promoted_rook":
      moves.push({ dr: -1, dc: 0, sliding: true });
      moves.push({ dr: 1, dc: 0, sliding: true });
      moves.push({ dr: 0, dc: -1, sliding: true });
      moves.push({ dr: 0, dc: 1, sliding: true });
      moves.push({ dr: -1, dc: -1, sliding: false });
      moves.push({ dr: -1, dc: 1, sliding: false });
      moves.push({ dr: 1, dc: -1, sliding: false });
      moves.push({ dr: 1, dc: 1, sliding: false });
      break;
    case "promoted_bishop":
      moves.push({ dr: -1, dc: -1, sliding: true });
      moves.push({ dr: -1, dc: 1, sliding: true });
      moves.push({ dr: 1, dc: -1, sliding: true });
      moves.push({ dr: 1, dc: 1, sliding: true });
      moves.push({ dr: -1, dc: 0, sliding: false });
      moves.push({ dr: 1, dc: 0, sliding: false });
      moves.push({ dr: 0, dc: -1, sliding: false });
      moves.push({ dr: 0, dc: 1, sliding: false });
      break;
  }

  return moves;
}

function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < 9 && col >= 0 && col < 9;
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

export function findKing(board: Board, player: Player): Position | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c].piece === "king" && board[r][c].owner === player) {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function isInCheck(board: Board, player: Player): boolean {
  const kingPos = findKing(board, player);
  if (!kingPos) return false;

  const opponent: Player = player === "sente" ? "gote" : "sente";

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = board[r][c];
      if (cell.piece && cell.owner === opponent) {
        const movements = getPieceMovements(cell.piece, opponent);
        for (const m of movements) {
          if (m.sliding) {
            let nr = r + m.dr;
            let nc = c + m.dc;
            while (inBounds(nr, nc)) {
              if (nr === kingPos.row && nc === kingPos.col) return true;
              if (board[nr][nc].piece) break;
              nr += m.dr;
              nc += m.dc;
            }
          } else {
            const nr = r + m.dr;
            const nc = c + m.dc;
            if (nr === kingPos.row && nc === kingPos.col) return true;
          }
        }
      }
    }
  }

  return false;
}

function mustPromote(piece: PieceType, owner: Player, toRow: number): boolean {
  if (owner === "sente") {
    if (piece === "pawn" || piece === "lance") return toRow === 0;
    if (piece === "knight") return toRow <= 1;
  } else {
    if (piece === "pawn" || piece === "lance") return toRow === 8;
    if (piece === "knight") return toRow >= 7;
  }
  return false;
}

function canEnterPromotionZone(piece: PieceType, owner: Player, fromRow: number, toRow: number): boolean {
  if (!canPromote(piece)) return false;
  if (owner === "sente") {
    return toRow <= 2 || fromRow <= 2;
  } else {
    return toRow >= 6 || fromRow >= 6;
  }
}

export function getValidMovesForPiece(
  board: Board,
  pos: Position,
  player: Player,
  hand: Hand
): { to: Position; promote: boolean }[] {
  const cell = board[pos.row][pos.col];
  if (!cell.piece || cell.owner !== player) return [];

  const results: { to: Position; promote: boolean }[] = [];
  const movements = getPieceMovements(cell.piece, player);

  for (const m of movements) {
    if (m.sliding) {
      let nr = pos.row + m.dr;
      let nc = pos.col + m.dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (target.piece && target.owner === player) break;
        if (target.piece === "king") break;

        const testBoard = cloneBoard(board);
        testBoard[pos.row][pos.col] = { piece: null, owner: null };
        testBoard[nr][nc] = { piece: cell.piece, owner: player };
        if (!isInCheck(testBoard, player)) {
          const forced = mustPromote(cell.piece, player, nr);
          const canProm = canEnterPromotionZone(cell.piece, player, pos.row, nr);

          if (forced) {
            results.push({ to: { row: nr, col: nc }, promote: true });
          } else if (canProm) {
            results.push({ to: { row: nr, col: nc }, promote: false });
            results.push({ to: { row: nr, col: nc }, promote: true });
          } else {
            results.push({ to: { row: nr, col: nc }, promote: false });
          }
        }

        if (target.piece) break;
        nr += m.dr;
        nc += m.dc;
      }
    } else {
      const nr = pos.row + m.dr;
      const nc = pos.col + m.dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (target.piece && target.owner === player) continue;
      if (target.piece === "king") continue;

      const testBoard = cloneBoard(board);
      testBoard[pos.row][pos.col] = { piece: null, owner: null };
      testBoard[nr][nc] = { piece: cell.piece, owner: player };
      if (!isInCheck(testBoard, player)) {
        const forced = mustPromote(cell.piece, player, nr);
        const canProm = canEnterPromotionZone(cell.piece, player, pos.row, nr);

        if (forced) {
          results.push({ to: { row: nr, col: nc }, promote: true });
        } else if (canProm) {
          results.push({ to: { row: nr, col: nc }, promote: false });
          results.push({ to: { row: nr, col: nc }, promote: true });
        } else {
          results.push({ to: { row: nr, col: nc }, promote: false });
        }
      }
    }
  }

  return results;
}

function hasPawnInColumn(board: Board, col: number, player: Player): boolean {
  for (let r = 0; r < 9; r++) {
    if (board[r][col].piece === "pawn" && board[r][col].owner === player) {
      return true;
    }
  }
  return false;
}

export function getDropMoves(
  board: Board,
  player: Player,
  hand: Hand,
  opponentHandForPawnMate: Hand = []
): { piece: PieceType; to: Position }[] {
  const uniquePieces = [...new Set(hand)];
  const results: { piece: PieceType; to: Position }[] = [];

  for (const piece of uniquePieces) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c].piece) continue;

        if (piece === "pawn") {
          if (hasPawnInColumn(board, c, player)) continue;
          if ((player === "sente" && r === 0) || (player === "gote" && r === 8)) continue;

          const testBoard = cloneBoard(board);
          testBoard[r][c] = { piece: "pawn", owner: player };
          if (isInCheck(testBoard, player)) continue;

          const opponent: Player = player === "sente" ? "gote" : "sente";
          const handAfterDrop = hand.filter((_, i) => i !== hand.indexOf("pawn"));
          if (isInCheck(testBoard, opponent) && isCheckmate(testBoard, opponent, opponentHandForPawnMate, handAfterDrop)) continue;
        } else {
          if (piece === "lance") {
            if ((player === "sente" && r === 0) || (player === "gote" && r === 8)) continue;
          }

          if (piece === "knight") {
            if (player === "sente" && r <= 1) continue;
            if (player === "gote" && r >= 7) continue;
          }
        }

        const testBoard = cloneBoard(board);
        testBoard[r][c] = { piece, owner: player };
        if (!isInCheck(testBoard, player)) {
          results.push({ piece, to: { row: r, col: c } });
        }
      }
    }
  }

  return results;
}

export function getAllLegalMoves(
  board: Board,
  player: Player,
  hand: Hand,
  opponentHand: Hand = []
): Move[] {
  const moves: Move[] = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c].piece && board[r][c].owner === player) {
        const validMoves = getValidMovesForPiece(board, { row: r, col: c }, player, hand);
        for (const vm of validMoves) {
          const captured = board[vm.to.row][vm.to.col].piece;
          moves.push({
            type: "move",
            from: { row: r, col: c },
            to: vm.to,
            piece: board[r][c].piece!,
            promote: vm.promote,
            captured: captured ?? null,
          });
        }
      }
    }
  }

  const dropMoves = getDropMoves(board, player, hand, opponentHand);
  for (const dm of dropMoves) {
    moves.push({
      type: "drop",
      to: dm.to,
      piece: dm.piece,
      promote: false,
    });
  }

  return moves;
}

export function isCheckmate(board: Board, player: Player, hand: Hand = [], opponentHand: Hand = []): boolean {
  if (!isInCheck(board, player)) return false;
  const allMoves = getAllLegalMoves(board, player, hand, opponentHand);
  return allMoves.length === 0;
}

export function isStalemate(board: Board, player: Player, hand: Hand, opponentHand: Hand = []): boolean {
  if (isInCheck(board, player)) return false;
  const allMoves = getAllLegalMoves(board, player, hand, opponentHand);
  return allMoves.length === 0;
}

export function applyMove(state: GameState, move: Move): GameState {
  const newBoard = cloneBoard(state.board);
  const newSenteHand = [...state.senteHand];
  const newGoteHand = [...state.goteHand];
  const hand = state.currentPlayer === "sente" ? newSenteHand : newGoteHand;

  if (move.type === "move" && move.from) {
    const captured = newBoard[move.to.row][move.to.col];
    if (captured.piece) {
      const basePiece = demotePiece(captured.piece);
      if (basePiece !== "king") {
        hand.push(basePiece);
      }
    }

    const movingPiece = move.promote
      ? getPromoted(newBoard[move.from.row][move.from.col].piece!)!
      : newBoard[move.from.row][move.from.col].piece!;

    newBoard[move.to.row][move.to.col] = {
      piece: movingPiece,
      owner: state.currentPlayer,
    };
    newBoard[move.from.row][move.from.col] = { piece: null, owner: null };
  } else if (move.type === "drop") {
    newBoard[move.to.row][move.to.col] = {
      piece: move.piece,
      owner: state.currentPlayer,
    };
    const idx = hand.indexOf(move.piece);
    if (idx !== -1) hand.splice(idx, 1);
  }

  const nextPlayer: Player = state.currentPlayer === "sente" ? "gote" : "sente";
  const nextPlayerHand = nextPlayer === "sente" ? newSenteHand : newGoteHand;
  const currentPlayerHand = state.currentPlayer === "sente" ? newSenteHand : newGoteHand;

  let gameOver = false;
  let winner: Player | null = null;
  let gameOverReason: string | null = null;

  if (isCheckmate(newBoard, nextPlayer, nextPlayerHand, currentPlayerHand)) {
    gameOver = true;
    winner = state.currentPlayer;
    gameOverReason = "詰み";
  } else if (isStalemate(newBoard, nextPlayer, nextPlayerHand, currentPlayerHand)) {
    gameOver = true;
    winner = state.currentPlayer;
    gameOverReason = "ステイルメイト";
  }

  return {
    board: newBoard,
    senteHand: newSenteHand,
    goteHand: newGoteHand,
    currentPlayer: nextPlayer,
    moveHistory: [...state.moveHistory, move],
    gameOver,
    winner,
    gameOverReason,
    senteTime: state.senteTime,
    goteTime: state.goteTime,
  };
}

export function boardToNotation(board: Board): string[][] {
  return board.map((row) =>
    row.map((cell) => {
      if (!cell.piece) return "..";
      const prefix = cell.owner === "sente" ? "+" : "-";
      return prefix + cell.piece;
    })
  );
}

export function moveToNotation(move: Move): string {
  if (move.type === "drop") {
    return `${move.piece}*${9 - move.to.col}${String.fromCharCode(97 + move.to.row)}`;
  }
  const from = move.from!;
  const promStr = move.promote ? "+" : "";
  return `${move.piece}:${9 - from.col}${String.fromCharCode(97 + from.row)}-${9 - move.to.col}${String.fromCharCode(97 + move.to.row)}${promStr}`;
}
