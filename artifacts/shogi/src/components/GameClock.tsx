import type { Player } from "@/lib/shogi-engine";

interface GameClockProps {
  senteTime: number;
  goteTime: number;
  currentPlayer: Player;
  gameOver: boolean;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export default function GameClock({
  senteTime,
  goteTime,
  currentPlayer,
  gameOver,
}: GameClockProps) {
  return (
    <div className="flex flex-col gap-3">
      <div
        className={`
        px-4 py-3 rounded-lg border-2 transition-all duration-300
        ${
          currentPlayer === "gote" && !gameOver
            ? "border-amber-600 bg-amber-50 shadow-md"
            : "border-gray-200 bg-gray-50"
        }
        ${goteTime <= 60 && currentPlayer === "gote" ? "border-red-500 bg-red-50" : ""}
      `}
      >
        <div className="text-xs font-semibold text-gray-500 mb-1">
          後手 (AI)
        </div>
        <div
          className={`text-2xl font-mono font-bold ${goteTime <= 60 ? "text-red-600" : "text-gray-800"}`}
        >
          {formatTime(goteTime)}
        </div>
      </div>
      <div
        className={`
        px-4 py-3 rounded-lg border-2 transition-all duration-300
        ${
          currentPlayer === "sente" && !gameOver
            ? "border-amber-600 bg-amber-50 shadow-md"
            : "border-gray-200 bg-gray-50"
        }
        ${senteTime <= 60 && currentPlayer === "sente" ? "border-red-500 bg-red-50" : ""}
      `}
      >
        <div className="text-xs font-semibold text-gray-500 mb-1">
          先手 (あなた)
        </div>
        <div
          className={`text-2xl font-mono font-bold ${senteTime <= 60 ? "text-red-600" : "text-gray-800"}`}
        >
          {formatTime(senteTime)}
        </div>
      </div>
    </div>
  );
}
