/**
 * Adds to each embed box: the result of asking Truepick about it (/api/check)
 * and the embed code, read back from the frame so the two cannot differ.
 */
(function () {
  "use strict";

  var CONTENT_NAMES = {
    list: "the job list",
    job: "the job with its apply form",
    unavailable: '"Embed unavailable"',
    "rate-limited": '"Too many requests"',
    closed: '"No longer accepting applications"',
    unknown: "a page this check does not recognise",
  };

  var boxes = Array.prototype.slice.call(
    document.querySelectorAll("article.embed[data-expect]")
  );

  document.getElementById("site-host").textContent =
    location.host || "opened as a file";

  /** The frame's code, laid out the way Truepick's Embed dialog gives it. */
  function embedCode(frame) {
    var names = ["src", "width", "height", "frameborder", "style", "title"];
    var lines = names.map(function (name) {
      return "  " + name + '="' + frame.getAttribute(name) + '"';
    });
    return "<iframe\n" + lines.join("\n") + ">\n</iframe>";
  }

  function addCode(box) {
    var details = document.createElement("details");
    var summary = document.createElement("summary");
    var pre = document.createElement("pre");
    summary.textContent = "Embed code";
    pre.textContent = embedCode(box.querySelector("iframe"));
    details.appendChild(summary);
    details.appendChild(pre);
    box.appendChild(details);
  }

  /** Whose frames Truepick allows, in words. */
  function allowedSites(answer) {
    if (answer.xFrameOptions) return "no website (X-Frame-Options: " + answer.xFrameOptions + ")";
    if (answer.frameAncestors === null) return "any website";
    if (answer.frameAncestors === "'none'") return "no website (frame-ancestors 'none')";
    return answer.frameAncestors;
  }

  /** Decide pass or fail for one box and say why in one sentence. */
  function judge(expect, answer) {
    var got = CONTENT_NAMES[answer.content] || CONTENT_NAMES.unknown;
    var showsJobs = answer.content === "list" || answer.content === "job";

    if (expect === "unavailable") {
      return showsJobs
        ? { pass: false, text: "Wrong: Truepick returned " + got + " here." }
        : { pass: true, text: "Correct: Truepick returns " + got + ", so no jobs are shown." };
    }
    if (answer.content !== expect) {
      return { pass: false, text: "Truepick returned " + got + " instead of " + CONTENT_NAMES[expect] + "." };
    }
    if (!answer.allowedHere) {
      return {
        pass: false,
        text:
          "Blocked: Truepick returns " + got + ", but tells browsers that " +
          allowedSites(answer) + " may show it. The frame stays empty on " +
          answer.siteHost + ".",
      };
    }
    return { pass: true, text: "Working: Truepick returns " + got + " and lets this website show it." };
  }

  function ask(frame) {
    var url = new URL(frame.getAttribute("src"));
    var query = "path=" + encodeURIComponent(url.pathname + url.search);
    return fetch("/api/check?" + query, { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("check answered " + response.status);
      return response.json();
    });
  }

  function addRow(name, answer, verdict) {
    var row = document.createElement("tr");
    var cells = [
      name,
      answer ? "HTTP " + answer.status + ", " + (CONTENT_NAMES[answer.content] || CONTENT_NAMES.unknown) : "no answer",
      answer ? (answer.allowedHere ? "Yes" : "No: " + allowedSites(answer)) : "unknown",
      verdict.pass === null ? "Not checked" : verdict.pass ? "Pass" : "Fail",
    ];
    cells.forEach(function (text) {
      var cell = document.createElement("td");
      cell.textContent = text;
      row.appendChild(cell);
    });
    row.setAttribute("data-state", verdict.pass === null ? "wait" : verdict.pass ? "pass" : "fail");
    document.querySelector("#summary-table tbody").appendChild(row);
  }

  function checkBox(box) {
    var status = box.querySelector(".status");
    var name = box.querySelector("h3").textContent;
    return ask(box.querySelector("iframe")).then(
      function (answer) {
        var verdict = judge(box.getAttribute("data-expect"), answer);
        status.textContent = verdict.text;
        status.setAttribute("data-state", verdict.pass ? "pass" : "fail");
        return { name: name, answer: answer, verdict: verdict };
      },
      function () {
        var verdict = { pass: null, text: "Not checked: the automatic check only runs on the hosted site." };
        status.textContent = verdict.text;
        return { name: name, answer: null, verdict: verdict };
      }
    );
  }

  boxes.forEach(addCode);

  // Answers arrive in any order; the table lists them in the page's order.
  Promise.all(boxes.map(checkBox)).then(function (outcomes) {
    outcomes.forEach(function (outcome) {
      addRow(outcome.name, outcome.answer, outcome.verdict);
    });
    var results = outcomes.map(function (outcome) { return outcome.verdict.pass; });
    var checked = results.filter(function (r) { return r !== null; });
    var passed = checked.filter(Boolean).length;
    var summary = document.getElementById("summary-text");
    document.getElementById("summary-table").hidden = false;
    if (checked.length === 0) {
      summary.textContent = "The automatic check did not run. Open the hosted site to use it.";
      return;
    }
    summary.textContent = passed + " of " + checked.length + " checks passed.";
    summary.setAttribute("data-state", passed === checked.length ? "pass" : "fail");
  });
})();
