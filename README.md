# PortalTab
[Open the court](https://dhruvmx.github.io/portaltab-duo/) · Script Wars 03

Open two visible windows on one desktop using Open peer or the same URL twice. Keep zoom and display scale equal. Align their sides, or stack them vertically. The mint segment is the shared opening. Drag on the court holding the ball and release in the desired direction. The central number counts transfers. Reset ball moves possession to the chosen court.

In a browser limited to tabs, select Simulate adjacent tabs on either peer. This forces left/right adjacency for demonstration. A hidden tab may pause animation until brought forward. Use two visible windows for continuous motion.

| Solo | Connected |
|---|---|
| ![Solo court](before.jpg) | ![Two peer demonstration](after.jpg) |

## Coordinates and messages

bounds estimates side borders as half the outer/inner width difference and adds outerHeight minus innerHeight minus one border to screenY. Browser sidebars and unusual window decorations can affect this estimate. portal intersects the usable ranges, ignoring gaps above 72 horizontal or 160 vertical CSS pixels. advance reflects the ball if it cannot fit through the overlap.

handoff sends type, sender id and rank, recipient to, edge, seq, epoch, passes, screenX, screenY, vx and vy. For a right exit the receiving center starts one radius inside its left wall. The receiver computes y as m.screenY minus box.y. For example a source center at 200.4 and a second viewport 45 pixels lower gives 155.4. Top and bottom exits translate x instead. Both velocity components survive.

## One ball per pair

On first contact the older window keeps possession. Each frame uses elapsed seconds capped at 40 ms. At an open edge handoff clears own before posting and advance returns. Future frames skip integration without possession. The receiver accepts only a newer sequence number in the current reset epoch. Heartbeats run every 200 ms, with a 1450 ms silence cutoff. pagehide sends bye and closes the channel. Browsers suspending background tabs can delay timers.

Run node tests.cjs to simulate two staggered windows, a duplicate message, vertical adjacency and separation. OpenAI Codex implemented the vanilla Canvas application, tests and notes.
