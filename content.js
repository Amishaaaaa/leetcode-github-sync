// Isolated-world content script: injects the page-context interceptor,
// enriches accepted-submission events with problem details, and forwards
// everything to the background service worker.

(function injectScript() {
  const s = document.createElement("script");
  s.src = chrome.runtime.getURL("injected.js");
  s.onload = () => s.remove();
  (document.head || document.documentElement).appendChild(s);
})();

const GRAPHQL_QUERY = `
  query questionData($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionId
      questionFrontendId
      title
      titleSlug
      content
      difficulty
      topicTags { name }
    }
  }
`;

async function fetchQuestionData(slug) {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { titleSlug: slug } }),
  });
  const json = await res.json();
  return json.data.question;
}

function htmlToText(html) {
  if (!html) return "";
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.innerText.trim();
}

window.addEventListener("message", async (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== "lc-github-sync" || data.type !== "ACCEPTED_SUBMISSION") return;
  if (!data.code) return; // couldn't capture the submitted code, skip

  try {
    const question = await fetchQuestionData(data.slug);

    chrome.runtime.sendMessage({
      type: "ACCEPTED_SUBMISSION",
      payload: {
        slug: data.slug,
        lang: data.lang,
        code: data.code,
        runtime: data.runtime,
        memory: data.memory,
        runtimePercentile: data.runtimePercentile,
        memoryPercentile: data.memoryPercentile,
        questionId: question.questionFrontendId,
        title: question.title,
        difficulty: question.difficulty,
        tags: (question.topicTags || []).map((t) => t.name),
        description: htmlToText(question.content),
        url: `https://leetcode.com/problems/${data.slug}/`,
      },
    });
  } catch (err) {
    console.error("[LeetCode->GitHub Sync] failed to gather problem details", err);
  }
});
