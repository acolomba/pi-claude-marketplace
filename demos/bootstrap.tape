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
# A slower machine drops frames at the default rate, and the GIF plays too fast.
Set Framerate 10

Hide
Type "clear && demo-pi"
Enter
Wait+Screen@60s /faux-1/
Sleep 1s
Show

Sleep 1800ms

Sleep 1400ms
Type "/plu"
Wait+Screen@10s /→ claude:plugin/
Sleep 170ms
Tab
Sleep 170ms
Type "boot"
Wait+Screen@10s /→ bootstrap/
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@300s /claude-plugins-official \[user\] \(added\)/

Sleep 1800ms

Sleep 1400ms
Type "/plu"
Wait+Screen@10s /→ claude:plugin/
Sleep 170ms
Tab
Sleep 170ms
Type "list cla"
Wait+Screen@10s /→ claude-plugins-official/
Sleep 170ms
Tab
Sleep 170ms
Type "--a"
Wait+Screen@10s /→ --available/
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@60s /Plugin list: \d+ success/

Sleep 1800ms
Type "/plu"
Wait+Screen@10s /→ claude:plugin/
Sleep 170ms
Tab
Sleep 170ms
Type "sea"
Wait+Screen@10s /→ search/
Sleep 170ms
Tab
Sleep 170ms
Type "feature"
Sleep 1800ms
Enter
Wait+Screen@60s /Plugin search: \d+ matched/

Sleep 3s
Type "/plu"
Wait+Screen@10s /→ claude:plugin/
Sleep 170ms
Tab
Sleep 170ms
Type "i"
Wait+Screen@10s /→ install/
Sleep 170ms
Tab
Sleep 170ms
Type "fea"
Wait+Screen@10s /→ feature-dev@/
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@180s /feature-dev.*\(installed\)/

Sleep 1400ms

Type "/reload"
Sleep 1800ms
Enter
Wait+Screen@60s /Reloaded keybindings/

Sleep 1400ms

Type "/plu"
Wait+Screen@10s /→ claude:plugin/
Sleep 170ms
Tab
Sleep 170ms
Type "list cla"
Wait+Screen@10s /→ claude-plugins-official/
Sleep 170ms
Tab
Sleep 170ms
Type "--i"
Wait+Screen@10s /→ --installed/
Sleep 170ms
Tab
Sleep 1800ms
Enter
Wait+Screen@60s /Plugin list: 1 success/

Sleep 1800ms

Type "/fea"
Wait+Screen@10s /→ feature-dev:feature-dev/
Sleep 170ms
Tab
Sleep 170ms
Type "Create a hello world program in TypeScript"
Sleep 1800ms
Enter
Wait+Screen@120s /I created hello\.ts/

Sleep 8s

Hide
Type "/quit"
Enter
Wait@30s />$/
