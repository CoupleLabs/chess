"""Build bundled CC0 training data with python-chess. See docs/learning-map.md."""
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

import chess

DEST = Path(__file__).resolve().parents[2] / 'src/learning/catalog'


def write_rows(name, rows):
    encoded = [json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in rows]
    (DEST / name).write_text('[\n' + ',\n'.join(encoded) + '\n]\n')


def openings(source):
    rows = []
    previous = []
    for group in 'abcde':
        with open(Path(source) / f'{group}.tsv') as file:
            for row in csv.DictReader(file, delimiter='\t'):
                board = chess.Board()
                moves, notation = [], []
                for san in row['pgn'].split():
                    if san.endswith('.'):
                        continue
                    moves.append(board.push_san(san).uci())
                    notation.append(san)
                # The key is independent of the source row number.
                line = ' '.join(moves)
                key = hashlib.sha256((row['eco'] + row['name'] + line).encode()).hexdigest()[:12]
                # Adjacent variations often share a dozen or more plies.
                shared = 0
                for left, right in zip(previous, moves):
                    if left != right:
                        break
                    shared += 1
                rows.append([key, row['eco'], row['name'], shared,
                             ' '.join(notation[shared:]), ' '.join(moves[shared:])])
                previous = moves
    assert len({row[0] for row in rows}) == len(rows)
    write_rows('openings.json', rows)
    print(len(rows), 'opening lines')


def mates(proof_path):
    groups = {(d, p, color): [] for d in (1, 2, 3) for p in 'rnbqp' for color in 'wb'}
    used = set()
    original = (DEST.parent / 'gamePuzzles.ts').read_text()
    excluded = set(re.findall(r'// Lichess (\w+)', original))
    with subprocess.Popen([proof_path], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as proof:
        for row in csv.DictReader(sys.stdin):
            depth_tag = re.search(r'\bmateIn([1-3])\b', row['Themes'] or '')
            if not depth_tag or int(row['Popularity']) < 85 or row['PuzzleId'] in excluded:
                continue
            depth = int(depth_tag[1])
            moves = row['Moves'].split()
            if len(moves) != depth * 2 or any(len(move) != 4 for move in moves):
                continue
            board = chess.Board(row['FEN'])
            board.push_uci(moves[0])
            if board.castling_rights or board.has_legal_en_passant():
                continue
            placement = board.board_fen()
            side = 'w' if board.turn else 'b'
            if (placement, side) in used:
                continue
            for move in moves[1:]:
                board.push_uci(move)
            if not board.is_checkmate() or len(board.checkers()) != 1:
                continue
            piece = chess.piece_symbol(board.piece_type_at(next(iter(board.checkers()))))
            bucket = groups.get((depth, piece, side))
            if bucket is None or len(bucket) == 50:
                continue
            proof.stdin.write(f'{depth}\t{piece}\t{placement} {side} - - 0 1\n')
            proof.stdin.flush()
            lines = proof.stdout.readline().strip().strip('|').split('|')
            if not lines[0]:
                continue
            used.add((placement, side))
            bucket.append([row['PuzzleId'], depth, piece, side, int(row['Rating']), placement, lines])
            if len(used) % 100 == 0:
                print(len(used), 'verified', flush=True, file=sys.stderr)
            if len(used) == 1500:
                break
        proof.stdin.close()
    if any(len(group) != 50 for group in groups.values()):
        raise ValueError({str(k): len(v) for k, v in groups.items() if len(v) < 50})
    write_rows('mates.json', sorted((row for group in groups.values() for row in group),
                                    key=lambda r: (r[1], r[2], r[4], r[0])))


if __name__ == '__main__':
    if sys.argv[1] == 'openings':
        openings(sys.argv[2])
    elif sys.argv[1] == 'mates':
        mates(sys.argv[2])
