/* =============================================================
   quiz.js — 通用小测组件（无依赖）
   用法：
     <figure class="quiz" data-quiz data-explain="解题说明...">
       <p class="quiz-q"><span class="qno">Q1</span> 题干</p>
       <div class="quiz-opts">
         <button class="q-opt" data-correct>正确答案</button>
         <button class="q-opt">干扰项</button>
       </div>
       <p class="quiz-fb" hidden></p>
     </figure>
   设计要点：即时反馈（正确答案立刻变绿、错误项划掉），
   答错不揭晓，鼓励重试（retrieval practice）。
   ============================================================= */
(function () {
  "use strict";

  var MAX_ATTEMPTS = 3;

  function initQuiz(quiz) {
    var opts = Array.prototype.slice.call(quiz.querySelectorAll(".q-opt"));
    if (!opts.length) return;

    var fb = quiz.querySelector(".quiz-fb");
    var explain = quiz.getAttribute("data-explain") || "";
    var hint = quiz.getAttribute("data-hint") || "";
    var attempts = 0;
    var solved = false;

    function showFeedback(text, cls) {
      if (!fb) return;
      fb.hidden = false;
      fb.className = "quiz-fb " + cls;
      fb.innerHTML = text;
    }

    function addReset() {
      if (!fb) return;
      var reset = document.createElement("button");
      reset.textContent = "↺ 重做本题";
      reset.className = "quiz-reset";
      reset.style.cssText =
        "margin-left:.9rem;font:inherit;font-size:.76rem;padding:.15rem .5rem;" +
        "border:1px solid #d8d4ca;background:#fff;border-radius:999px;cursor:pointer;color:#4e5460;";
      reset.addEventListener("click", function () {
        attempts = 0;
        solved = false;
        opts.forEach(function (b) {
          b.disabled = false;
          b.classList.remove("is-correct", "is-wrong");
        });
        fb.hidden = true;
        fb.innerHTML = "";
      });
      fb.appendChild(reset);
    }

    function solve(correctBtn) {
      solved = true;
      correctBtn.classList.add("is-correct");
      opts.forEach(function (b) {
        b.disabled = true;
        if (b !== correctBtn) b.classList.remove("is-wrong");
      });
      showFeedback("正确。" + explain, "ok");
      addReset();
    }

    opts.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (solved || btn.disabled) return;

        if (btn.hasAttribute("data-correct")) {
          solve(btn);
          return;
        }

        attempts += 1;
        btn.classList.add("is-wrong");
        btn.disabled = true;

        if (attempts >= MAX_ATTEMPTS) {
          var correct = opts.filter(function (b) {
            return b.hasAttribute("data-correct");
          })[0];
          if (correct) {
            solve(correct);
            showFeedback(
              "正确答案已在上面标出。" + explain,
              "ok"
            );
            addReset();
          }
          return;
        }

        showFeedback(
          "还不是这个 —— 再想想。" + (hint ? "提示：" + hint : ""),
          "hint"
        );
      });
    });
  }

  function boot() {
    document.querySelectorAll("[data-quiz]").forEach(initQuiz);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
