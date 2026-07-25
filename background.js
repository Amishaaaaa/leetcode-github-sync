const LANG_EXT = {
  python: "py",
  python3: "py",
  java: "java",
  c: "c",
  cpp: "cpp",
  "c++": "cpp",
  csharp: "cs",
  javascript: "js",
  typescript: "ts",
  php: "php",
  swift: "swift",
  kotlin: "kt",
  dart: "dart",
  golang: "go",
  go: "go",
  ruby: "rb",
  scala: "scala",
  rust: "rs",
  racket: "rkt",
  erlang: "erl",
  elixir: "ex",
  mysql: "sql",
  mssql: "sql",
  oraclesql: "sql",
  postgresql: "sql",
};

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function toBase64Utf8(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

async function getSettings() {
  const { githubToken, repoOwner, repoName, branch } = await chrome.storage.local.get([
    "githubToken",
    "repoOwner",
    "repoName",
    "branch",
  ]);
  return { githubToken, repoOwner, repoName, branch: branch || "main" };
}

async function githubRequest(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  return res;
}

async function getExistingFile(owner, repo, path, branch, token) {
  const res = await githubRequest(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`,
    token
  );
  if (res.status === 200) return res.json();
  return null;
}

async function upsertFile({ owner, repo, path, branch, token, content, message }) {
  const existing = await getExistingFile(owner, repo, path, branch, token);
  const encodedContent = toBase64Utf8(content);

  if (existing && existing.content) {
    const existingDecoded = decodeURIComponent(escape(atob(existing.content.replace(/\n/g, ""))));
    if (existingDecoded === content) {
      return { skipped: true };
    }
  }

  const body = {
    message,
    content: encodedContent,
    branch,
  };
  if (existing) body.sha = existing.sha;

  const res = await githubRequest(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
    token,
    { method: "PUT", body: JSON.stringify(body) }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub API error (${res.status}): ${errText}`);
  }
  return res.json();
}

function buildReadme(p) {
  return `# ${p.questionId}. ${p.title}

**Difficulty:** ${p.difficulty}
**Tags:** ${p.tags.join(", ") || "None"}
**Link:** ${p.url}
**Language:** ${p.lang}
**Runtime:** ${p.runtime || "N/A"}${p.runtimePercentile ? ` (beats ${p.runtimePercentile.toFixed(2)}%)` : ""}
**Memory:** ${p.memory || "N/A"}${p.memoryPercentile ? ` (beats ${p.memoryPercentile.toFixed(2)}%)` : ""}
**Solved:** ${new Date().toISOString().split("T")[0]}

## Problem

${p.description}
`;
}

async function handleAcceptedSubmission(p) {
  const settings = await getSettings();
  if (!settings.githubToken || !settings.repoOwner || !settings.repoName) {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "LeetCode -> GitHub Sync",
      message: "Please configure your GitHub token and repo in the extension options.",
    });
    return;
  }

  const ext = LANG_EXT[p.lang] || "txt";
  const folder = `${p.difficulty}/${p.questionId}-${slugify(p.title)}`;
  const solutionPath = `${folder}/${slugify(p.title)}.${ext}`;
  const readmePath = `${folder}/README.md`;

  const commitMessagePrefix = `${p.questionId}. ${p.title}`;

  try {
    const solutionResult = await upsertFile({
      owner: settings.repoOwner,
      repo: settings.repoName,
      branch: settings.branch,
      token: settings.githubToken,
      path: solutionPath,
      content: p.code,
      message: `${commitMessagePrefix} - solution (${p.lang})`,
    });

    await upsertFile({
      owner: settings.repoOwner,
      repo: settings.repoName,
      branch: settings.branch,
      token: settings.githubToken,
      path: readmePath,
      content: buildReadme(p),
      message: `${commitMessagePrefix} - details`,
    });

    await chrome.storage.local.set({
      lastSync: { title: p.title, questionId: p.questionId, time: Date.now() },
    });

    if (!solutionResult.skipped) {
      chrome.notifications.create({
        type: "basic",
        iconUrl: "icons/icon128.png",
        title: "Pushed to GitHub \u2713",
        message: `${p.questionId}. ${p.title} (${p.lang})`,
      });
    }
  } catch (err) {
    console.error(err);
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "LeetCode -> GitHub Sync failed",
      message: String(err.message || err),
    });
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "ACCEPTED_SUBMISSION") {
    handleAcceptedSubmission(message.payload);
  }
});
