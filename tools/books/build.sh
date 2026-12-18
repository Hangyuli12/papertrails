#!/bin/sh
# One command for a book's files:  sh tools/books/build.sh <book>
# cards (cut-outs -> die-cut cards + cover), then voices (recorded takes -> game files, checked against the story).
set -e
[ -n "$1" ] || { echo "usage: sh tools/books/build.sh <book>"; exit 1; }
python3 tools/books/build_cards.py "$1"
python3 tools/books/build_voice.py "$1"
[ -f "tools/books/$1/make_music.py" ] && [ ! -d "public/books/$1/music" ] && python3 "tools/books/$1/make_music.py"
echo "done: public/books/$1"
