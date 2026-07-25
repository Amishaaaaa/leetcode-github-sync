async function render() {
  const { githubToken, repoOwner, repoName, branch, lastSync } = await chrome.storage.local.get([
    "githubToken",
    "repoOwner",
    "repoName",
    "branch",
    "lastSync",
  ]);

  const configStatus = document.getElementById("configStatus");
  const repoInfo = document.getElementById("repoInfo");
  const lastSyncEl = document.getElementById("lastSync");

  if (githubToken && repoOwner && repoName) {
    configStatus.textContent = "\u2713 Configured";
    configStatus.className = "row ok";
    repoInfo.textContent = `${repoOwner}/${repoName} (${branch || "main"})`;
  } else {
    configStatus.textContent = "\u26a0 Not configured";
    configStatus.className = "row warn";
    repoInfo.textContent = "Set your GitHub token & repo in Settings";
  }

  if (lastSync) {
    const date = new Date(lastSync.time).toLocaleString();
    lastSyncEl.textContent = `Last synced: ${lastSync.questionId}. ${lastSync.title} \u2014 ${date}`;
  } else {
    lastSyncEl.textContent = "No solutions synced yet.";
  }
}

document.getElementById("openOptions").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

render();
