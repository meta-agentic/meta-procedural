#!/usr/bin/env sh
# build.sh — prepare the book's sources for book.tex, in gen/.
#
# A book is written in LaTeX or in Markdown, never both; the folder says which:
#   src/       *.tex  LaTeX chapters, input as they are
#   markdown/  *.md   Markdown chapters, converted by Pandoc 3 and
#                     pandoc/book.lua to gen/<name>.tex
# The book uses whichever folder holds files, and stops if both do.
# `./build.sh <folder>` uses that folder instead (its files' extension says
# which kind), for example `./build.sh examples/markdown`.
#
# File names order the book and place each file:
#   00-*   front matter (preface)  -> gen/front.tex
#   01-89  chapters                -> gen/main.tex
#   90-99  appendices              -> gen/appendix.tex
# then stamps the version into version.tex (BOOK_VERSION, else the tag or
# commit, "-dirty" if uncommitted). book.tex inputs the three lists.
# Run from book/.
set -eu

count() { ls "$1"/*."$2" 2>/dev/null | wc -l | tr -d ' '; }

if [ $# -gt 0 ]; then
  dir=$1
  if [ "$(count "$dir" md)" -gt 0 ]; then kind=md; else kind=tex; fi
else
  tex=$(count src tex)
  md=$(count markdown md)
  if [ "$tex" -gt 0 ] && [ "$md" -gt 0 ]; then
    echo "build.sh: both src/ (LaTeX) and markdown/ (Markdown) hold chapters;" >&2
    echo "          a book is written in one of them: empty the other." >&2
    exit 1
  elif [ "$md" -gt 0 ]; then dir=markdown; kind=md
  elif [ "$tex" -gt 0 ]; then dir=src; kind=tex
  else echo "build.sh: no chapters in src/ (*.tex) or markdown/ (*.md)" >&2; exit 1
  fi
fi

if [ "$(count "$dir" "$kind")" -eq 0 ]; then
  echo "build.sh: no *.$kind files in $dir" >&2; exit 1
fi
other=$([ "$kind" = md ] && echo tex || echo md)
if [ "$(count "$dir" "$other")" -gt 0 ]; then
  echo "build.sh: $dir mixes *.md and *.tex; a book uses one kind" >&2; exit 1
fi

mkdir -p gen
printf '' > gen/front.tex
printf '' > gen/main.tex
printf '' > gen/appendix.tex
for file in $(cd "$dir" && ls *."$kind" | sort); do
  name=${file%.*}
  if [ "$kind" = md ]; then
    pandoc "$dir/$file" -f markdown -t latex --natbib --top-level-division=chapter \
      --lua-filter=pandoc/book.lua -o "gen/$name.tex"
    target="gen/$name"
  else
    target="$dir/$name"
  fi
  case "$name" in
    00-*) list=front ;;
    9[0-9]-*) list=appendix ;;
    *) list=main ;;
  esac
  printf '\\input{%s}\n' "$target" >> "gen/$list.tex"
done
echo "build.sh: $(count "$dir" "$kind") chapter files ($kind) from $dir/" >&2

version=${BOOK_VERSION:-$(git describe --tags --always --dirty 2>/dev/null || echo draft)}
printf '\\def\\bookversion{%s}\n' "$version" > version.tex
