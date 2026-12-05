# Records demos/bootstrap.gif. Record it with `npm run demos -- bootstrap`, which
# provides demo-pi, the sandbox launcher; vhs alone stops at Require.
Output demos/bootstrap.gif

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
Type "boot"
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@300s /claude-plugins-official \[user\] \(added\)/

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
Type "pr-"
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@180s /pr-review-toolkit.*\(installed\)/

Sleep 1400ms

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

Sleep 1800ms

Type "/pr-"
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@60s /no pull request to review/

Sleep 5s

Hide
Type "/quit"
Enter
Wait@30s />$/
