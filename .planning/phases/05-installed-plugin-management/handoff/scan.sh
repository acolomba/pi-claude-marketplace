cd /var/tmp/pbt; export LC_ALL=C
nice /usr/bin/grep -rahoE '(password|token=|sk-|ghp_|gho_|ghs_|glpat-|xox[a-z]-|github_pat_|AKIA)[^" \\]{0,30}|://[^/ "@\\:]{1,40}:[^/ "@\\]{1,60}@[^/ "\\]{1,40}|/home/acolomba[^" \\]{0,60}|BEGIN [A-Z ]{0,20}PRIVATE' "$1" | sed -E 's#(/home/acolomba/src/pi-claude-marketplace-tui).*#\1/...#' | sort | uniq -c > "$2"
