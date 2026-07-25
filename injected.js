// Runs in the LeetCode page's own JS context (not the isolated content-script world)
// so it can see the same window.fetch / XMLHttpRequest calls the React app makes.
(function () {
  const lastSubmission = {}; // slug -> { lang, typed_code }

  function getSlugFromUrl(url) {
    const m = url.match(/\/problems\/([^/]+)\//);
    return m ? m[1] : null;
  }

  function notifyAccepted(slug, detail) {
    const payload = {
      source: "lc-github-sync",
      type: "ACCEPTED_SUBMISSION",
      slug,
      lang: detail.lang || (lastSubmission[slug] && lastSubmission[slug].lang),
      code: (lastSubmission[slug] && lastSubmission[slug].typed_code) || null,
      runtime: detail.status_runtime || null,
      memory: detail.status_memory || null,
      runtimePercentile: detail.runtime_percentile || null,
      memoryPercentile: detail.memory_percentile || null,
    };
    window.postMessage(payload, "*");
  }

  // --- Patch fetch ---
  const originalFetch = window.fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : input.url;
    const response = await originalFetch.apply(this, arguments);

    try {
      if (url && url.includes("/submit/") && init && init.method === "POST") {
        const slug = getSlugFromUrl(url);
        if (slug && init.body) {
          try {
            const body = JSON.parse(init.body);
            lastSubmission[slug] = { lang: body.lang, typed_code: body.typed_code };
          } catch (e) {}
        }
      }

      if (url && url.includes("/check/")) {
        const clone = response.clone();
        clone
          .json()
          .then((data) => {
            if (data && data.state === "SUCCESS" && data.status_msg === "Accepted") {
              const slug = getSlugFromUrl(window.location.href);
              if (slug) notifyAccepted(slug, data);
            }
          })
          .catch(() => {});
      }
    } catch (e) {
      // never break the page's own network calls
    }

    return response;
  };

  // --- Patch XMLHttpRequest as a fallback (older LeetCode code paths use it) ---
  const OrigXHR = window.XMLHttpRequest;
  function PatchedXHR() {
    const xhr = new OrigXHR();
    let _url = "";
    let _method = "";
    const originalOpen = xhr.open;
    xhr.open = function (method, url) {
      _url = url;
      _method = method;
      return originalOpen.apply(xhr, arguments);
    };

    const originalSend = xhr.send;
    xhr.send = function (body) {
      if (_url && _url.includes("/submit/") && _method === "POST" && body) {
        try {
          const slug = getSlugFromUrl(_url);
          const parsed = JSON.parse(body);
          if (slug) lastSubmission[slug] = { lang: parsed.lang, typed_code: parsed.typed_code };
        } catch (e) {}
      }

      if (_url && _url.includes("/check/")) {
        xhr.addEventListener("load", function () {
          try {
            const data = JSON.parse(xhr.responseText);
            if (data && data.state === "SUCCESS" && data.status_msg === "Accepted") {
              const slug = getSlugFromUrl(window.location.href);
              if (slug) notifyAccepted(slug, data);
            }
          } catch (e) {}
        });
      }

      return originalSend.apply(xhr, arguments);
    };

    return xhr;
  }
  window.XMLHttpRequest = PatchedXHR;
})();
