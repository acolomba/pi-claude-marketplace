# Record with npm run demos -- bootstrap-tui.
Output demos/bootstrap-tui.gif

Require demo-pi
Require node
Require git

Set Shell "bash"
Set FontFamily "Fira Code Retina"
Set FontSize 24
Set Width 1440
Set Height 1080
Set TypingSpeed 80ms
Set Framerate 10

Hide
Type "clear && demo-pi"
Enter
Wait+Screen@120s /faux-1/
Sleep 1s
Show

Sleep 1s
Type "/claude:plugin"
Sleep 1400ms
Enter
Wait+Screen@30s /No marketplaces/
Sleep 2200ms
Enter
Wait+Screen@10s /Download the official catalog/
Sleep 2400ms
Enter
Sleep 1100ms
Hide
Wait+Screen@300s /Search plugins/
Show
Sleep 2800ms

Type@150ms "feature-dev"
Wait+Screen@15s /feature-dev \(available\)/
Sleep 1800ms
Enter
Wait+Screen@10s /Enter details/
Sleep 1s
Enter
Wait+Screen@15s /Components:/
Sleep 2600ms
Enter
Wait+Screen@15s /Install only plugins/
Sleep 4s
Enter
Wait+Screen@180s /Installed feature-dev/
Sleep 2800ms
Ctrl+r
Sleep 1s
Hide
Wait+Screen@120s /Reloaded keybindings/
Show
Sleep 1800ms

Type "/claude:plugin"
Sleep 800ms
Enter
Wait+Screen@60s /Search plugins/
Sleep 1200ms
Right
Wait+Screen@15s /feature-dev \(installed\)/
Sleep 2800ms
Escape
Wait+Screen@15s /faux-1/
Sleep 700ms

Type "/fea"
Wait+Screen@10s /→ feature-dev:feature-dev/
Sleep 700ms
Tab
Sleep 500ms
Type@55ms "Create a hello world program in TypeScript"
Sleep 1800ms
Enter
Wait+Screen@120s /I created hello\.ts/
Sleep 7s

Hide
Type "/quit"
Enter
Wait@30s />$/
