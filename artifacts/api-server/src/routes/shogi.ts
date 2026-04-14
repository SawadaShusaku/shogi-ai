import { Router, type Request, type Response } from "express";
import { GetShogiAiMoveBody } from "@workspace/api-zod";
import { ai } from "@workspace/integrations-gemini-ai";
import { logger } from "../lib/logger";

const router = Router();

interface BoardCell {
  piece: string | null;
  owner: string | null;
}

const VALID_PIECES = [
  "king", "rook", "bishop", "gold", "silver", "knight", "lance", "pawn",
  "promoted_rook", "promoted_bishop", "promoted_silver", "promoted_knight",
  "promoted_lance", "promoted_pawn",
];

function isValidCoord(v: unknown): v is { row: number; col: number } {
  if (typeof v !== "object" || v === null) return false;
  const obj = v as Record<string, unknown>;
  return (
    typeof obj.row === "number" &&
    typeof obj.col === "number" &&
    Number.isInteger(obj.row) &&
    Number.isInteger(obj.col) &&
    obj.row >= 0 && obj.row <= 8 &&
    obj.col >= 0 && obj.col <= 8
  );
}

function validateAiMove(raw: unknown): {
  moveType: string;
  from: { row: number; col: number } | null;
  to: { row: number; col: number };
  piece: string;
  promote: boolean;
} | null {
  if (typeof raw !== "object" || raw === null) return null;
  const obj = raw as Record<string, unknown>;

  const moveType = obj.moveType === "drop" ? "drop" : "move";
  if (!isValidCoord(obj.to)) return null;
  const piece = typeof obj.piece === "string" && VALID_PIECES.includes(obj.piece) ? obj.piece : null;
  if (!piece) return null;

  let from: { row: number; col: number } | null = null;
  if (moveType === "move") {
    if (!isValidCoord(obj.from)) return null;
    from = obj.from as { row: number; col: number };
  }

  return {
    moveType,
    from,
    to: obj.to as { row: number; col: number },
    piece,
    promote: typeof obj.promote === "boolean" ? obj.promote : false,
  };
}

router.post("/shogi/ai-move", async (req: Request, res: Response) => {
  try {
    const parseResult = GetShogiAiMoveBody.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: "validation_error",
        message: "Invalid request body",
      });
      return;
    }

    const { board, senteHand, goteHand, moveHistory } = parseResult.data;

    const boardStr = (board as BoardCell[][])
      .map((row: BoardCell[], rowIdx: number) =>
        row
          .map((cell: BoardCell, colIdx: number) => {
            if (!cell.piece) return `(${9 - colIdx},${String.fromCharCode(97 + rowIdx)}):空`;
            const ownerStr = cell.owner === "sente" ? "先手" : "後手";
            return `(${9 - colIdx},${String.fromCharCode(97 + rowIdx)}):${ownerStr}${cell.piece}`;
          })
          .join(" ")
      )
      .join("\n");

    const prompt = `あなたは将棋AIです。現在の盤面を分析し、後手（gote）として最善の一手を返してください。

現在の盤面:
${boardStr}

後手の持ち駒: ${goteHand.length > 0 ? goteHand.join(", ") : "なし"}
先手の持ち駒: ${senteHand.length > 0 ? senteHand.join(", ") : "なし"}

${moveHistory && moveHistory.length > 0 ? `直近の手: ${moveHistory.slice(-5).join(", ")}` : ""}

以下のJSON形式で応答してください。他のテキストは含めないでください:
{
  "moveType": "move" または "drop",
  "from": {"row": 行番号0-8, "col": 列番号0-8} (moveの場合のみ),
  "to": {"row": 行番号0-8, "col": 列番号0-8},
  "piece": "駒の種類(king/rook/bishop/gold/silver/knight/lance/pawn/promoted_rook/promoted_bishop/promoted_silver/promoted_knight/promoted_lance/promoted_pawn)",
  "promote": true/false
}

行は上(0)から下(8)、列は左(0)から右(8)です。
後手の駒を動かしてください。駒を打つ場合はmoveTypeを"drop"にし、持ち駒から選んでください。
合法手のみを指してください。`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      config: {
        systemInstruction: "あなたは将棋AIです。JSON形式でのみ応答してください。余計なテキストは含めないでください。",
        temperature: 0.3,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    });

    const content = response.text;

    if (!content) {
      res.status(500).json({
        error: "ai_error",
        message: "Empty response from AI",
      });
      return;
    }

    let rawParsed: unknown;
    try {
      const cleanContent = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
      rawParsed = JSON.parse(cleanContent);
    } catch {
      logger.error({ content }, "Failed to parse AI JSON response");
      res.status(500).json({
        error: "parse_error",
        message: "AI returned invalid JSON",
      });
      return;
    }

    const aiMove = validateAiMove(rawParsed);
    if (!aiMove) {
      logger.error({ rawParsed }, "AI returned malformed move data");
      res.status(500).json({
        error: "parse_error",
        message: "AI returned malformed move data",
      });
      return;
    }

    res.json(aiMove);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    logger.error({ err: error }, "Error getting AI move");
    res.status(500).json({
      error: "server_error",
      message,
    });
  }
});

export default router;
