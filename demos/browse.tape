# Records demos/browse.gif. Record it with `npm run demos -- browse`, which
# provides demo-pi, the sandbox launcher; vhs alone stops at Require.
# The Down count reaches code-review's row in the official catalog, which
# browse sorts by name. When the catalog changes, the Wait after it fails and
# the count needs updating.
Output demos/browse.gif

Require demo-pi
Require node
Require git

Set Shell "bash"
Set FontFamily "Fira Code Retina"
Set FontSize 24
Set Width 1440
Set Height 1080
Set TypingSpeed 55ms

Hide
Type "demo-pi -p '/claude:plugin marketplace add anthropics/claude-plugins-official'"
Enter
Wait@300s />$/
Type "clear && demo-pi"
Enter
Wait+Screen@60s /faux-1/
Sleep 1s
Show

Sleep 1400ms
Type "/plu"
Sleep 170ms
Tab
Sleep 170ms
Type "brow"
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@60s /Browse Claude Plugin Marketplaces/
Sleep 1800ms

Enter
Wait+Screen@120s /enter select/
Sleep 1800ms

Down@60ms 76
Sleep 1400ms
Enter
Wait+Screen@15s /Action: code-review @/
Sleep 1800ms

Enter
Wait+Screen@15s /enter install/
Sleep 1400ms
Down@400ms 2
Sleep 1400ms
Enter
Wait+Screen@180s /code-review .*\(installed\)/
Sleep 1800ms

Type "/reload"
Sleep 1800ms
Enter

Sleep 1400ms

Type "/plu"
Sleep 170ms
Tab
Sleep 170ms
Type "ls"
Sleep 170ms
Tab
Sleep 170ms
Type "--i"
Sleep 170ms
Tab
Sleep 1800ms
Enter

Sleep 4s

Hide
Type "/quit"
Enter
Wait@30s />$/
