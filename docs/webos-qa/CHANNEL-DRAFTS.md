# RustIRC channel drafts

Connect with a nickname, join a channel such as `#market` and type a draft.
Changing the Channel field pauses sending. Choose **Join** to switch or
**Stay in #market** to keep the previous destination. Escape in the Channel
field also cancels the change. Returning to a channel with the same nickname
restores its draft in that window. Closing the window clears the drafts.

WebOS currently launches the simulator. Its conversation stays in the browser.
The simulator checks the reply status with an empty POST. It sends no message
text or nickname in that request. Drafts are held in memory. A nickname
identifies a draft within one open window and provides no authentication.

## Checks

Run `node --test tests/channel-drafts.test.mjs` for delayed and rejected joins,
room changes, reconnection, overlong message recovery and late reply status.

The guest and signed-in desktop trials used the built-in simulator. They
verified nickname and channel errors, simulated replies, correcting an
oversized message, cancellation by touch and Escape, returning to a draft,
minimizing, disconnecting, reconnecting under two names and reopening a
clean window. A tablet trial found the resize handle could intercept Send.
Reserving the corner kept the controls usable on a repeat trial.
An independent loopback test covered the transport and disconnection.
All seven controls reached 44 CSS pixels in height on phones.
No RustIRC desktop command was registered. The empty reply-status request
received a local test response. No real IRC service was contacted.

The December 13 tests used Chromium 141 and an Intel UHD 620 at 390 and 1366
CSS pixels. SwiftShader software rendering ran at 390, 820 and 1366 pixels.
Touch was emulated. Physical devices and assistive technology remain open.
