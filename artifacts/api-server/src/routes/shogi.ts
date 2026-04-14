import { Router, type Request, type Response } from "express";
import { GetShogiAiMoveBody } from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router = Router();

const LM_STUDIO_URL = process.env.LM_STUDIO_URL || "http://localhost:1234";

interface BoardCell {
  piece: string | null;
  owner: string | null;
}

interface AiCompletionChoice {
  message: { content: string };
}

interface AiCompletionResponse {
  choices: AiCompletionChoice[];
}

interface AiMoveResult {
  moveType?: string;
  from?: { row: number; col: number } | null;
  to?: { row: number; col: number };
  piece?: string;
  promote?: boolean;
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

    const response = await fetch(`${LM_STUDIO_URL}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemma-4-31b",
        messages: [
          {
            role: "system",
            content:
              "あなたは将棋AIです。JSON形式でのみ応答してください。余計なテキストは含めないでください。",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 200,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      logger.error({ status: response.status, body: errText }, "LM Studio API error");
      res.status(500).json({
        error: "ai_error",
        message: `LM Studio returned ${response.status}`,
      });
      return;
    }

    const data = (await response.json()) as AiCompletionResponse;
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      res.status(500).json({
        error: "ai_error",
        message: "Empty response from AI",
      });
      return;
    }

    let parsed: AiMoveResult;
    try {
      const cleanContent = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
      parsed = JSON.parse(cleanContent) as AiMoveResult;
    } catch {
      logger.error({ content }, "Failed to parse AI JSON response");
      res.status(500).json({
        error: "parse_error",
        message: "AI returned invalid JSON",
      });
      return;
    }

    const aiMove = {
      moveType: parsed.moveType || "move",
      from: parsed.from || null,
      to: parsed.to,
      piece: parsed.piece,
      promote: parsed.promote || false,
    };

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
