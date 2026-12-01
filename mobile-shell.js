(function () {
  "use strict";

  function go(page) {
    if (typeof window.openPage === "function") window.openPage(page);
    else window.location.href = page;
  }

  function init() {
    var grid = document.querySelector(".menu-grid");
    if (grid && !document.getElementById("shellSearch")) {
      var search = document.createElement("input");
      search.id = "shellSearch";
      search.className = "shell-search";
      search.type = "search";
      search.placeholder = "Raadi module...";
      search.setAttribute("aria-label", "Raadi module");
      search.addEventListener("input", function () {
        var q = search.value.trim().toLowerCase();
        grid.querySelectorAll(".menu-card").forEach(function (card) {
          card.style.display =
            !q || card.textContent.toLowerCase().indexOf(q) !== -1 ? "" : "none";
        });
      });
      grid.parentNode.insertBefore(search, grid);
    }

    var items = [
      { icon: "🏠", label: "Home", action: function () { window.scrollTo({ top: 0, behavior: "smooth" }); } },
      { icon: "👨‍🎓", label: "Students", action: function () { go("students.html"); } },
      { icon: "📊", label: "Grades", action: function () { go("grades.html"); } },
      { icon: "✅", label: "Verify", action: function () { go("verify.html"); } },
      { icon: "☰", label: "Modules", action: function () {
          var s = document.querySelector(".system-management-section");
          if (s) s.scrollIntoView({ behavior: "smooth" });
          var i = document.getElementById("shellSearch");
          if (i) setTimeout(function () { i.focus(); }, 400);
        } }
    ];

    var nav = document.createElement("nav");
    nav.className = "bn";
    nav.setAttribute("aria-label", "Main navigation");

    items.forEach(function (it, idx) {
      var b = document.createElement("button");
      b.type = "button";
      if (idx === 0) b.className = "active";
      b.innerHTML = "<span>" + it.icon + "</span>" + it.label;
      b.addEventListener("click", it.action);
      nav.appendChild(b);
    });

    document.body.appendChild(nav);

    /* SKELETON LOADERS */
    var ids = [
      "institutionCount", "studentCount", "teacherCount", "certificateCount",
      "academicTotalResults", "academicPublishedResults", "academicPendingResults",
      "academicPassedResults", "academicFailedResults", "academicAverage",
      "academicStudentsWithResults", "academicSubjectCount"
    ];

    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;

      el.classList.add("skeleton");

      var obs = new MutationObserver(function () {
        el.classList.remove("skeleton");
        obs.disconnect();
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });

      setTimeout(function () {
        el.classList.remove("skeleton");
        obs.disconnect();
      }, 10000);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
