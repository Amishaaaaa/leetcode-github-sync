# LeetCode &rarr; GitHub Sync

A Chrome extension (Manifest V3) that automatically commits your **Accepted** LeetCode solutions to a GitHub repository, including problem statement, difficulty, tags, runtime/memory stats, and the exact code you submitted.

## How it works

1. `injected.js` runs inside the LeetCode page and watches network calls for a submission result of `Accepted`, capturing the code you submitted.
2. `content.js` then fetches the full problem details (title, difficulty, tags, description) from LeetCode's GraphQL API and hands everything to the background service worker.
3. `background.js` commits two files to your GitHub repo via the GitHub Contents API:
   - `Difficulty/123-problem-slug/problem-slug.<ext>` — your solution code
   - `Difficulty/123-problem-slug/README.md` — problem details, stats, and link

Duplicate commits are skipped automatically if the code hasn't changed since the last sync.

## Setup

### 1. Load the extension
1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select this `leetcode-github-sync` folder

### 2. Create a GitHub repo
Create an (empty or existing) repository on GitHub where solutions will be pushed, e.g. `leetcode-solutions`.

### 3. Create a GitHub Personal Access Token
Go to [github.com/settings/tokens/new](https://github.com/settings/tokens/new), generate a **classic token** with the `repo` scope (or a fine-grained token with read/write access to Contents on your target repo).

### 4. Configure the extension
Click the extension icon &rarr; **Open Settings**, then enter:
- GitHub Personal Access Token
- Repository owner (your username/org)
- Repository name
- Branch (defaults to `main`)

The token is stored only in your browser's local extension storage (`chrome.storage.local`) — it is never synced or sent anywhere except directly to `api.github.com`.

## How to Use

1. **Solve a problem on LeetCode** as you normally would, in any supported language, and click **Submit**.
2. **Wait for the result.** If it comes back **Accepted**, the extension automatically:
   - Grabs your submitted code and the problem's title, difficulty, tags, and description
   - Commits a solution file + a `README.md` to your configured GitHub repo, under `Difficulty/id-problem-name/`
3. **Check the notification.** A browser notification titled "Pushed to GitHub ✓" confirms the commit was made — click it (or check GitHub directly) to see the new files.
4. **Check status anytime** by clicking the extension icon in the toolbar. The popup shows:
   - Whether your GitHub token/repo is configured
   - Which repo/branch you're syncing to
   - The last problem that was synced, with a timestamp
5. **Re-solving a problem** you've already synced only creates a new commit if your code actually changed — identical resubmissions are skipped automatically.
6. **Nothing happens for non-Accepted submissions** (Wrong Answer, TLE, Runtime Error, etc.) — only fully Accepted solutions are synced.

If nothing gets pushed after an Accepted submission, click the extension icon to confirm your token/repo are configured (see Setup above), and check `chrome://extensions` → the extension's **service worker** logs for errors.

## Notes / Limitations

- Only submissions made through the standard LeetCode submit flow are captured (works for the classic REST-based submit/check endpoints).
- Supported languages are mapped to file extensions in `background.js` (`LANG_EXT`) — add more there if needed.
- This extension only reads data from `leetcode.com` and writes to `api.github.com`; it requests no other permissions.
