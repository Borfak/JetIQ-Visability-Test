const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { chromium } = require("playwright-core");

const extension = path.resolve(__dirname, "..");
const fixture = `<!doctype html>
<script>
  window.signals = [];
  window.state = () => [document.hidden, document.visibilityState, document.hasFocus()];
  window.firstRead = state();
  for (const type of ["blur", "focus", "focusin", "focusout", "visibilitychange", "webkitvisibilitychange"]) {
    addEventListener(type, e => signals.push([type, e.target.id || "page"]), true);
  }
</script>
<input id="a"><input id="b">`;

test("JetIQ focus and visibility in Chromium", async (t) => {
  const context = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROMIUM_PATH,
    channel: "chromium",
    headless: true,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    serviceWorkers: "block",
  });
  t.after(() => context.close());
  // Serve all pages from memory. Never contact JetIQ or use a personal profile.
  await context.route("**/*", route => route.fulfill({ contentType: "text/html", body: fixture }));
  const page = context.pages()[0];
  const other = await context.newPage();
  await other.goto("https://iq.vntu.edu.ua/");
  await page.goto("https://test.vntu.edu.ua/");
  await page.bringToFront();

  const expected = [false, "visible", true];
  assert.deepEqual(await page.evaluate(() => firstRead), expected);
  const fireVisibility = target => target.evaluate(() => {
    signals.length = 0;
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("webkitvisibilitychange"));
    return signals;
  });
  assert.equal((await fireVisibility(other)).length, 2, "unrelated sites are unchanged");
  assert.deepEqual(await fireVisibility(page), []);
  assert.equal(await page.evaluate(() => Object.hasOwn(document, "hidden")), true);
  assert.equal(await other.evaluate(() => Object.hasOwn(document, "hidden")), false);

  // Playwright normally forces every tab to report focus, even in the background.
  const session = await context.newCDPSession(page);
  await session.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  await page.focus("#a");
  await page.evaluate(() => signals.length = 0);
  await page.focus("#b");
  assert.deepEqual(await page.evaluate(() => signals), [
    ["blur", "a"], ["focusout", "a"], ["focus", "b"], ["focusin", "b"],
  ]);
  await page.evaluate(() => signals.length = 0);
  await other.bringToFront();
  assert.equal(await page.evaluate(() => Document.prototype.hasFocus.call(document)), false);
  assert.deepEqual(await page.evaluate(() => state()), expected);
  await page.bringToFront();
  assert.deepEqual(await page.evaluate(() => signals), []);

  // The test can also be embedded in an unrelated parent page.
  await other.evaluate(() => {
    const iframe = document.createElement("iframe");
    iframe.src = "https://test.vntu.edu.ua/embedded";
    document.body.append(iframe);
  });
  const child = other.frameLocator("iframe");
  await child.locator("#a").waitFor();
  const frame = other.frame({ url: "https://test.vntu.edu.ua/embedded" });
  assert.deepEqual(await frame.evaluate(() => firstRead), expected);
  assert.deepEqual(await fireVisibility(frame), []);

  // Keep browser defaults. Site-level copy restrictions are stopped, while
  // editable controls still receive cut events.
  assert.deepEqual(await page.evaluate(() => {
    const input = document.querySelector("#a");
    const received = [];
    const defaults = ["selectstart", "contextmenu", "copy", "cut"].map(type => {
      input.addEventListener(type, () => received.push(type));
      return input.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
    });
    return { received, defaults };
  }), { received: ["cut"], defaults: [true, true, true, true] });
});
