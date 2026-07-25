const tokenEl = document.getElementById("token");
const ownerEl = document.getElementById("owner");
const repoEl = document.getElementById("repo");
const branchEl = document.getElementById("branch");
const statusEl = document.getElementById("status");

async function load() {
  const { githubToken, repoOwner, repoName, branch } = await chrome.storage.local.get([
    "githubToken",
    "repoOwner",
    "repoName",
    "branch",
  ]);
  if (githubToken) tokenEl.value = githubToken;
  if (repoOwner) ownerEl.value = repoOwner;
  if (repoName) repoEl.value = repoName;
  branchEl.value = branch || "main";
}

document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.local.set({
    githubToken: tokenEl.value.trim(),
    repoOwner: ownerEl.value.trim(),
    repoName: repoEl.value.trim(),
    branch: branchEl.value.trim() || "main",
  });
  statusEl.textContent = "Saved!";
  setTimeout(() => (statusEl.textContent = ""), 2000);
});

load();
