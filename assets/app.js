(function () {
  const data = window.JINGFANG_DATA || { formulas: [], chapters: [], sources: [] };
  const formulas = (data.formulas || []).slice().sort((a, b) => a.seq - b.seq);
  let visibleCount = 60;

  const $ = (id) => document.getElementById(id);
  const state = {
    q: "",
    book: "全部",
    category: "全部",
    tag: "全部",
    chapter: "全部"
  };

  function unique(arr) {
    return Array.from(new Set(arr.filter(Boolean)));
  }

  function escapeHtml(text) {
    return String(text || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#039;"
    }[m]));
  }

  function normalize(text) {
    return String(text || "").toLowerCase().replace(/\s+/g, "");
  }

  function fillSelect(id, values, label) {
    const el = $(id);
    el.innerHTML = `<option value="全部">${label}</option>` + values.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  }

  function initFilters() {
    fillSelect("bookFilter", unique(formulas.map(f => f.book)), "全部典籍");
    fillSelect("categoryFilter", unique(formulas.map(f => f.category)), "全部病类");
    fillSelect("tagFilter", unique(formulas.flatMap(f => f.tags || [])).sort(), "全部药味");
    fillSelect("chapterFilter", unique(formulas.map(f => f.chapter)), "全部篇章");

    ["bookFilter", "categoryFilter", "tagFilter", "chapterFilter"].forEach(id => {
      $(id).addEventListener("change", (e) => {
        const key = id.replace("Filter", "");
        state[key] = e.target.value;
        visibleCount = 60;
        render();
      });
    });

    $("searchInput").addEventListener("input", (e) => {
      state.q = e.target.value;
      visibleCount = 60;
      render();
    });

    $("resetBtn").addEventListener("click", () => {
      state.q = "";
      state.book = "全部";
      state.category = "全部";
      state.tag = "全部";
      state.chapter = "全部";
      $("searchInput").value = "";
      ["bookFilter", "categoryFilter", "tagFilter", "chapterFilter"].forEach(id => $(id).value = "全部");
      visibleCount = 60;
      render();
    });

    $("loadMore").addEventListener("click", () => {
      visibleCount += 60;
      render();
    });
  }

  function matchFormula(f) {
    if (state.book !== "全部" && f.book !== state.book) return false;
    if (state.category !== "全部" && f.category !== state.category) return false;
    if (state.chapter !== "全部" && f.chapter !== state.chapter) return false;
    if (state.tag !== "全部" && !(f.tags || []).includes(state.tag)) return false;
    const q = normalize(state.q);
    if (!q) return true;
    const hay = normalize([f.name, f.book, f.chapter, f.category, f.indication, f.composition, (f.tags || []).join("")].join(" "));
    return hay.includes(q);
  }

  function highlight(text) {
    const raw = escapeHtml(text || "未见明确摘录");
    const q = String(state.q || "").trim();
    if (!q || q.length > 20) return raw;
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return raw.replace(new RegExp(safe, "gi"), m => `<mark class="hit">${m}</mark>`);
  }

  function formulaCard(f) {
    const tags = (f.tags || []).map(t => `<span>${escapeHtml(t)}</span>`).join("");
    return `
      <article class="formula-card" data-book="${escapeHtml(f.book)}">
        <div class="card-top">
          <span class="seq">${String(f.seq).padStart(3, "0")}</span>
          <span class="book">${escapeHtml(f.book)}</span>
          <span class="cat">${escapeHtml(f.category)}</span>
        </div>
        <h3>${highlight(f.name)}</h3>
        <p class="chapter">${escapeHtml(f.chapter)}</p>
        <div class="quote">
          <strong>条辨摘录</strong>
          <p>${highlight(f.indication)}</p>
        </div>
        <div class="grid-mini">
          <div>
            <strong>组成线索</strong>
            <p>${highlight(f.composition)}</p>
          </div>
          <div>
            <strong>煎服法摘录</strong>
            <p>${highlight(f.method)}</p>
          </div>
        </div>
        <div class="tags">${tags || "<span>未标注药味</span>"}</div>
        <a class="source-link" href="${escapeHtml(f.source)}" target="_blank" rel="noopener">查看原文来源</a>
      </article>
    `;
  }

  function renderStats(list) {
    const uniqueNames = unique(list.map(f => f.book + f.name)).length;
    $("statEntries").textContent = list.length;
    $("statNames").textContent = uniqueNames;
    $("statChapters").textContent = unique(data.chapters.map(c => c.book + c.chapter)).length;
    $("statSources").textContent = data.sources.length;
  }

  function renderChapterRail(list) {
    const counts = {};
    list.forEach(f => {
      const key = `${f.book}｜${f.chapter}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    const rows = Object.entries(counts).slice(0, 18).map(([k, v]) => {
      const [book, chapter] = k.split("｜");
      return `<button class="rail-item" type="button" data-chapter="${escapeHtml(chapter)}"><span>${escapeHtml(book)}</span>${escapeHtml(chapter)}<b>${v}</b></button>`;
    }).join("");
    $("chapterRail").innerHTML = rows || "<p>暂无匹配篇章</p>";
    document.querySelectorAll(".rail-item").forEach(btn => {
      btn.addEventListener("click", () => {
        state.chapter = btn.dataset.chapter;
        $("chapterFilter").value = state.chapter;
        document.querySelector("#workspace").scrollIntoView({ behavior: "smooth" });
        visibleCount = 60;
        render();
      });
    });
  }

  function render() {
    const list = formulas.filter(matchFormula);
    renderStats(list);
    renderChapterRail(list);
    const shown = list.slice(0, visibleCount);
    $("resultCount").textContent = `检索到 ${list.length} 条，当前显示 ${shown.length} 条`;
    $("results").innerHTML = shown.map(formulaCard).join("") || `
      <div class="empty">
        <h3>没有匹配结果</h3>
        <p>可以减少筛选条件，或改用方名、药味、篇章关键词重新检索。</p>
      </div>
    `;
    $("loadMore").style.display = list.length > shown.length ? "inline-flex" : "none";
  }

  document.addEventListener("DOMContentLoaded", () => {
    initFilters();
    render();
  });
})();
