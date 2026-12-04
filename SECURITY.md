# Security

Hydra 0pent0cl0se runs live code on your computer during a set. Its rules: nothing leaves the computer, nothing
from outside runs without you seeing it first, and the parts it is made of are checked before use.

## What it does

**Only this computer.** The server (`server.mjs`) listens on `127.0.0.1` only. Every request must be addressed to
`127.0.0.1:<port>` or `localhost:<port>` by name; anything else gets `403`. This stops a web page from pointing its
own domain at your computer (DNS rebinding).

**Nothing goes out.** Pages are sent with a Content Security Policy: scripts, images, sounds, fonts and
connections come only from the local server. A sketch that tries to reach another site is blocked by the browser.
The kit has no network features: no updates, no statistics, no sharing, no fonts or libraries from a CDN.

**Writes need the page's token.** Adding, renaming, approving and removing files, and the F9 lock, need the page's
own origin and a random token the server makes at every launch. Other sites cannot read the token, so they cannot
send files to your computer or remove any.

**Your files are data, never pages.** Files in `sketches/`, `footage/`, `images/`, `sounds/` and `trash/` are served
with a policy that stops them from running as pages; sketches are sent as plain text. `.html` files cannot be added.
Names are cleaned (letters, numbers, `_`), Windows names like `con` are changed, and no path can lead outside the
folder. Folders are never listed; `.git`, `.state` and other dot folders are never served.

**Sketches from elsewhere wait for you.** A sketch added through the page (drop or Add) is marked as not approved
and its word does not run. F5 shows its code, what it reaches for (network, saved data, the kit itself, code made
from text, the camera or MIDI), and a preview in a sandbox: a separate page with an origin of its own, no network
and no storage. It runs in the kit only after you press approve. Files you put in `sketches/` yourself are trusted.

**Removing is not deleting.** Removed files go to `trash/`.

**Checked libraries.** The libraries in `vendor/` are part of the repository, not downloaded at launch. Their SHA-256
fingerprints are in `vendor/CHECKSUMS.txt`; the server checks them at start and refuses to serve a file that does not
match. The page also carries integrity attributes (SHA-384) for each library, so the browser checks them too.
`vendor/LICENSES.md` says where each library comes from. After replacing one on purpose:
`node tools/fingerprints.mjs`; to check: `node tools/fingerprints.mjs --check`.

**No dependencies.** `server.mjs` uses only Node's own modules: there is no `npm install` and no `node_modules`.

## Limits

- An approved sketch runs with the same rights as the kit (it can add or remove files through the page). Approve
  only code you have read or whose author you trust.
- The browser's camera, microphone, screen and MIDI permissions are the browser's own; the kit asks only when you
  use them.
- The F9 lock (Windows) runs `lock.ps1` with PowerShell to hold back keys like Alt+Tab while the page is in front.
  Read it before use if you prefer; it only reacts to `lock` and `unlock` from the server.
- Anyone who can use your computer can use the kit. It has no password.

## Releases

Each release is built from a fresh clone, never from a working folder (which may hold your own media or browser
profile), with `node tools/release.mjs`. It writes `SHA256SUMS.txt` next to the `.zip`; check a download with
`certutil -hashfile <file> SHA256` (Windows) or `shasum -a 256 <file>` (macOS, Linux).

## Reporting a problem

Open an issue in the repository and mark it as security, without the details of how to use the problem; the
maintainer will ask for them privately.
