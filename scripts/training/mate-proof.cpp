// Offline importer helper. See docs/learning-map.md for the source revision.
// stdin: depth, checking piece and FEN separated by tabs. One result per line.
#include "chess.hpp"
#include <algorithm>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

using namespace chess;
using Lines = std::vector<std::string>;

bool canForce(Board& board, int turns, PieceType finisher, Lines* lines = nullptr) {
    Movelist candidates;
    movegen::legalmoves(candidates, board);
    bool found = false;
    for (const auto move : candidates) {
        if (turns == 1 && board.givesCheck(move) == CheckType::NO_CHECK) continue;
        board.makeMove(move);
        Movelist defenses;
        movegen::legalmoves(defenses, board);
        bool wins = false;
        Lines continuations;
        if (defenses.empty()) {
            wins = board.inCheck() && (finisher == PieceType::NONE ||
                bool(board.checkers() & board.pieces(finisher, ~board.sideToMove())));
        } else if (turns > 1) {
            wins = true;
            Move reply = defenses[0];
            int longest = 0;
            for (const auto defense : defenses) {
                board.makeMove(defense);
                const bool forcesMate = canForce(board, turns - 1, finisher);
                if (lines && forcesMate) {
                    int distance = 1;
                    while (distance < turns - 1 && !canForce(board, distance, finisher)) ++distance;
                    if (distance > longest) {
                        longest = distance;
                        reply = defense;
                    }
                }
                board.unmakeMove(defense);
                if (!forcesMate) { wins = false; break; }
            }
            if (wins && lines) {
                board.makeMove(reply);
                canForce(board, longest, finisher, &continuations);
                board.unmakeMove(reply);
                for (auto& tail : continuations) tail = uci::moveToUci(reply) + " " + tail;
            }
        }
        board.unmakeMove(move);
        if (!wins) continue;
        if (!lines) return true;
        found = true;
        auto prefix = uci::moveToUci(move);
        if (continuations.empty()) lines->push_back(prefix);
        for (const auto& tail : continuations) lines->push_back(prefix + " " + tail);
    }
    return found;
}

int main() {
    std::string input;
    while (std::getline(std::cin, input)) {
        std::istringstream row(input);
        int depth;
        std::string piece, fen;
        row >> depth >> piece >> std::ws;
        std::getline(row, fen);
        Board board(fen);
        Lines solutions;
        if (depth == 1 || !canForce(board, depth - 1, PieceType::NONE))
            canForce(board, depth, PieceType(piece), &solutions);
        // Only import full-length exercises in which every stored move can
        // be entered by its two squares (no promotion selection needed).
        for (const auto& line : solutions) {
            if (int(line.size()) != (depth * 2 - 1) * 5 - 1) { solutions.clear(); break; }
        }
        for (const auto& line : solutions) std::cout << line << '|';
        std::cout << std::endl;
    }
}
