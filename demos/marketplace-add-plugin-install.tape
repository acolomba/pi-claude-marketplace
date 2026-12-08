# Records demos/marketplace-add-plugin-install.gif. Record it with `npm run demos -- marketplace-add-plugin-install`, which
# provides demo-pi, the sandbox launcher; vhs alone stops at Require.
Output demos/marketplace-add-plugin-install.gif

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
Type "clear && demo-pi"
Enter
Wait+Screen@60s /faux-1/
Sleep 1s
Show

Sleep 1800ms

Sleep 1400ms
Type "/plu"
Sleep 170ms
Tab
Sleep 170ms
Type "ma"
Sleep 170ms
Tab
Sleep 170ms
Type "a"
Sleep 170ms
Tab
Sleep 170ms
Type "upstash/context7"
Sleep 1800ms
Enter
Wait+Screen@300s /context7-marketplace \[user\] \(added\)/

Sleep 1800ms

Sleep 1400ms
Type "/plu"
Sleep 170ms
Tab
Sleep 170ms
Type "ls"
Sleep 170ms
Tab
Sleep 170ms
Type "--a"
Sleep 170ms
Tab
Sleep 1800ms
Enter

Sleep 1800ms

Type "/plu"
Sleep 170ms
Tab
Sleep 170ms
Type "i"
Sleep 170ms
Tab
Sleep 170ms
Type "context7"
Sleep 170ms
Tab
Sleep 3000ms
Enter
Wait+Screen@180s /context7 .*\(installed\)/

Sleep 1400ms

Type "/reload"
Sleep 1800ms
Enter
# Pi drops keys while it reloads, and the status line returns when it is done.
Wait+Screen@60s /MCP: 1 server enabled/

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

Sleep 1400ms

Type "Show me the Supabase auth API for email/password sign-up."
Sleep 1800ms
Enter
Wait+Screen@180s /from the Context7 docs/

Sleep 8s

Hide
Type "/quit"
Enter
Wait@30s />$/
