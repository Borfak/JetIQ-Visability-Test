# Disable Test Visibility JetIQ

This Manifest V3 extension runs on `test.vntu.edu.ua` and matching embedded
frames. It starts before page scripts, reports the document as visible and
focused, and filters visibility changes and window focus transitions. Moving
between form controls still triggers their usual focus and blur handlers.

Text selection, the native context menu, and copying are enabled on the same
host. The extension does not read clipboard data or send network requests.

## Install or update in Chromium

1. If you downloaded a ZIP, extract it to a permanent folder.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Choose **Load unpacked** and select the directory containing `manifest.json`.
   If the same directory is already loaded, click **Reload** on the extension
   card instead. Verify version **1.1.0**.
4. Open a new test page after reloading the extension. Existing tabs need
   a refresh. Avoid refreshing an active attempt, which could discard answers.

The extension only affects browser-side signals. It does not prevent a real
navigation, a timeout, browser suspension, or a server-side session ending.
It cannot guarantee that a site will never notice a switch. Use it where
permitted.

## Local regression test

With Node.js 22 and Chromium installed, run these commands from the project
directory on macOS. Adjust the executable path for other systems.

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts playwright-core@1.66.0
NODE_PATH="$deps/node_modules" \
  CHROMIUM_PATH="/Applications/Chromium.app/Contents/MacOS/Chromium" \
  node --test tests/extension.cjs
```

The test loads the unpacked extension into a temporary Chromium profile and
serves pages from memory. It switches tabs, checks form focus and clipboard
event handling, dispatches synthetic visibility events, and checks that only
the intended host is affected. It does not sign in or open a live test.
