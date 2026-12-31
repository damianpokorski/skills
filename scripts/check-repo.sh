#!/usr/bin/env bash
# The correctness bar for this repository, as a command.
#
# Every rule CLAUDE.md states about the prose in this repository is checked
# here, so none of them depends on being remembered. Run from the repo root:
#
#   scripts/check-repo.sh            # human output, exit 1 on any failure
#   scripts/check-repo.sh --metrics  # also print the size and density table
#
# Thresholds are at the top so a change to the bar is a one-line diff.

set -u
cd "$(dirname "$0")/.." || exit 1

EMDASH_MAX=1.5          # em-dashes per 100 words, files over 200 words
DESC_WARN=500           # characters; the hard cap in Claude Code is 1536
DESC_MAX=1536
LONG_SENTENCE_WARN=25   # percent of sentences over 30 words, warn only

fail=0; warn=0
err()  { printf 'ERROR %s\n' "$*"; fail=$((fail+1)); }
wrn()  { printf 'warn  %s\n' "$*"; warn=$((warn+1)); }
ok()   { printf 'ok    %s\n' "$*"; }

md_files() { git ls-files --cached --others --exclude-standard -- '*.md' | grep -v '/fixtures/' | while IFS= read -r f; do [ -f "$f" ] && printf '%s\n' "$f"; done; }
skill_files() { ls sdlc/skills/*/SKILL.md; }
skills() { for d in sdlc/skills/*/; do basename "$d"; done | sort; }

# ---------------------------------------------------------------- manifests
for f in .claude-plugin/marketplace.json */.claude-plugin/plugin.json sdlc/hooks/hooks.json; do
  if python3 -c "import json,sys;json.load(open('$f'))" 2>/dev/null; then :; else err "$f does not parse as JSON"; fi
done
for p in $(python3 -c "import json;print(' '.join(x['name'] for x in json.load(open('.claude-plugin/marketplace.json'))['plugins']))"); do
  [ -f "$p/.claude-plugin/plugin.json" ] || err "marketplace lists $p but $p/.claude-plugin/plugin.json is missing"
  n=$(python3 -c "import json;print(json.load(open('$p/.claude-plugin/plugin.json'))['name'])" 2>/dev/null)
  [ "$n" = "$p" ] || err "$p/.claude-plugin/plugin.json name is '$n'"
done
ok "manifests parse and agree"

# --------------------------------------------------------------- frontmatter
for f in $(skill_files); do
  d=$(basename "$(dirname "$f")")
  n=$(sed -n 's/^name: *//p' "$f" | head -1)
  [ "$d" = "$n" ] || err "$f: frontmatter name '$n' does not match directory '$d'"
  desc=$(sed -n 's/^description: *//p' "$f" | head -1)
  [ -n "$desc" ] || err "$f: no description"
  len=${#desc}
  [ "$len" -le "$DESC_MAX" ] || err "$f: description is $len chars, over the $DESC_MAX cap"
  [ "$len" -le "$DESC_WARN" ] || wrn "$f: description is $len chars (target under $DESC_WARN)"
  grep -q '^## What this is not' "$f" || err "$f: no '## What this is not' section"
done
ok "frontmatter"

# -------------------------------------------------------------- xref: links
while IFS=: read -r f n link; do
  t=$(printf '%s' "$link" | sed -E 's/^\]\(//; s/\)$//; s/#.*//')
  case "$t" in http*|mailto*|"") continue;; esac
  [ -e "$(dirname "$f")/$t" ] || err "$f:$n: link target $t does not exist"
done < <(grep -rnoE '\]\([^)]+\)' --include='*.md' . | grep -v node_modules)

# references/<file>.md spellings, backticked or not, from any markdown file
while IFS=: read -r f n r; do
  t=$(printf '%s' "$r" | grep -oE '(\.\./)*references/[a-z-]+\.md' | head -1)
  [ -n "$t" ] || continue
  case "$r" in *"sdlc/references/"*|*"](../"*|*"](references/"*) continue;; esac
  [ -e "$(dirname "$f")/$t" ] || err "$f:$n: '$t' does not resolve from this file (cite the plugin and bare filename across plugins)"
done < <(grep -rnE '(^|[^/a-z])references/[a-z-]+\.md' --include='*.md' sdlc 2>/dev/null)

# cross-plugin citations: `sdlc-x`'s `y.md`
while IFS=: read -r f n m; do
  p=$(printf '%s' "$m" | grep -oE 'sdlc-[a-z]+' | head -1)
  file=$(printf '%s' "$m" | grep -oE '[a-z-]+\.md')
  [ -e "$p/references/$file" ] || err "$f:$n: $p has no references/$file"
done < <(grep -rnoE "\`sdlc-[a-z]+\`'s \`[a-z-]+\.md\`" --include='*.md' .)

# bare-name skill references: every backticked hyphenated name is a skill or allowlisted
known=$(skills)
allow=$(grep -vE '^\s*(#|$)' scripts/xref-allowlist.txt)
while read -r c name; do
  bare=$(printf '%s' "$name" | tr -d '`')
  printf '%s\n' "$known" | grep -qx "$bare" && continue
  printf '%s\n' "$allow" | grep -qx "$bare" && continue
  err "unknown hyphenated name \`$bare\` ($c uses); a renamed skill, or add it to scripts/xref-allowlist.txt"
done < <(grep -rhoE '`[a-z]+-[a-z]+(-[a-z]+)?`' --include='*.md' sdlc README.md CLAUDE.md | sort | uniq -c | sort -rn)
# templates cited by name must exist
while IFS=: read -r f n m; do
  name=$(printf '%s' "$m" | grep -oE 'templates/[a-z./-]+\.(md|yml|ts)')
  [ -e "sdlc/$name" ] || err "$f:$n: sdlc/$name does not exist"
done < <(grep -rnoE '`templates/[a-z./-]+\.(md|yml|ts)`' --include='*.md' sdlc README.md CLAUDE.md)
ok "cross-references resolve"

# every `sdlc <verb> [<sub>]` a skill cites must be a command the tool has
cmds=$(grep -oE '^  sdlc [a-z-]+( [a-z][a-z-]*)?' sdlc/cli/main.ts | sed 's/^  //' | sort -u; grep -oE '^  sdlc [a-z-]+' sdlc/cli/main.ts | sed 's/^  //' | sort -u; grep -oE '^  [a-z-]+' sdlc/cli/commands/board.ts | sed 's/^  /sdlc board /')
while IFS=: read -r f n m; do
  c=$(printf '%s' "$m" | tr -d '`')
  printf '%s\n' "$cmds" | grep -qx "$c" && continue
  first=$(printf '%s' "$c" | cut -d' ' -f1,2)
  printf '%s\n' "$cmds" | grep -qx "$first" && continue
  err "$f:$n: cites '$c', which is not a command the tool has (see sdlc/cli/main.ts)"
done < <(grep -rnoE '`sdlc [a-z-]+( [a-z-]+)?' --include='*.md' sdlc/skills sdlc/references sdlc/templates README.md CLAUDE.md | grep -vE 'sdlc (plugin|git|tool|skill|practice|help)')
ok "cited sdlc commands exist"

# README "Read by" column must match who actually cites each reference file
for r in sdlc/references/*.md; do
  base=$(basename "$r")
  claimed=$(grep -E "^\| \`$base\`" README.md | awk -F'|' '{print $4}' | grep -oE '`[a-z-]+`' | tr -d '`' | sort)
  actual=$(grep -lE "\b$base\b" sdlc/skills/*/SKILL.md 2>/dev/null | xargs -n1 dirname 2>/dev/null | xargs -n1 basename | sort)
  if [ "$claimed" != "$actual" ]; then
    err "README 'Read by' for $base says [$(echo $claimed)] but the citing skills are [$(echo $actual)]"
  fi
done
ok "README read-by table"

# ------------------------------------------------------------ prose rules
# census: a factual claim about a fleet of repos. Normative phrasings are allowlisted.
census_allow='Every repo on these practices|every repo (carrying|that|on these)|every project with|every project declares|(several|many) repos carry|any one repo|Two repo-level|Two of its rules|is no longer an exception|deleting the local note from every repo|census'
hits=$(grep -rniE '\b(one|two|three|four|five|[0-9]+|several|most|many|every|all|few|more than one) (of (the )?(four|five) )?(repo|repos|project|projects)\b|none of these repos' --include='*.md' sdlc README.md | grep -vE "$census_allow" || true)
if [ -n "$hits" ]; then printf '%s\n' "$hits" | while IFS= read -r l; do err "census: $l"; done; else ok "no census statements"; fi

# provenance tells named in CLAUDE.md
tells='not hypothetical|in practice\b|paid for the hard way|has already (produced|cost|bitten)|months of session|was written here|turned out to be rare|already been broken once|before it was caught|survived more than one real build|have fought this|two real cases|A worked example:'
hits=$(grep -rniE "$tells" --include='*.md' sdlc README.md || true)
if [ -n "$hits" ]; then printf '%s\n' "$hits" | while IFS= read -r l; do err "provenance: $l"; done; else ok "no provenance tells"; fi

# emoji
if grep -rnP '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B50}\x{2705}\x{274C}]' --include='*.md' --include='*.json' . 2>/dev/null | grep -v node_modules; then err "emoji present"; else ok "no emoji"; fi

# em-dash density
for f in $(md_files); do
  w=$(wc -w < "$f"); [ "$w" -gt 200 ] || continue
  d=$(grep -o '—' "$f" | wc -l)
  dens=$(awk -v d="$d" -v w="$w" 'BEGIN{printf "%.2f", 100*d/w}')
  awk -v x="$dens" -v m="$EMDASH_MAX" 'BEGIN{exit !(x>m)}' && err "$f: $dens em-dashes per 100 words (max $EMDASH_MAX)"
done
ok "em-dash density"

# sentence length (warn only)
mapfile -t prose_files < <(md_files | grep -v /templates/)
python3 - "$LONG_SENTENCE_WARN" "${prose_files[@]}" <<'EOF'
import re,sys
limit=float(sys.argv[1]); files=sys.argv[2:]
for f in files:
    t=open(f).read()
    t=re.sub(r'```.*?```','',t,flags=re.S); t=re.sub(r'^\|.*$','',t,flags=re.M); t=re.sub(r'^#.*$','',t,flags=re.M)
    s=[x for x in re.split(r'(?<=[.!?])\s+(?=[A-Z*`"(])',t) if len(x.split())>2]
    if not s: continue
    long=sum(1 for x in s if len(x.split())>30); pct=100*long/len(s)
    if pct>limit: print(f"warn  {f}: {pct:.0f}% of sentences over 30 words")
EOF

# ---------------------------------------------------------------- metrics
if [ "${1:-}" = "--metrics" ]; then
  echo; echo "file                                                     lines  words  ~tokens  emdash/100w"
  for f in $(md_files); do
    l=$(wc -l < "$f"); w=$(wc -w < "$f"); d=$(grep -o '—' "$f" | wc -l)
    printf '%-56s %5d %6d %8.0f %6.2f\n' "$f" "$l" "$w" "$(awk -v w=$w 'BEGIN{print w*1.35}')" "$(awk -v d=$d -v w=$w 'BEGIN{if(w>0)printf "%.2f",100*d/w;else print 0}')"
  done | sort -k3 -rn
  total=$(md_files | xargs cat | wc -w)
  echo; printf 'TOTAL words %d  ~tokens %.0f\n' "$total" "$(awk -v w="$total" 'BEGIN{print w*1.35}')"
  printf 'skill bodies words %d\n' "$(skill_files | xargs cat | wc -w)"
  descriptions() { skill_files | while IFS= read -r f; do sed -n 's/^description: *//p' "$f"; done; }
  printf 'descriptions words %d chars %d\n' "$(descriptions | wc -w)" "$(descriptions | wc -c)"
fi

echo
printf '%d errors, %d warnings\n' "$fail" "$warn"
[ "$fail" -eq 0 ]
