
// 通用：滾動淡入動畫
document.addEventListener("DOMContentLoaded", () => {
  const animated = document.querySelectorAll("[data-animate]");
  if (!("IntersectionObserver" in window) || animated.length === 0) {
    animated.forEach(el => el.classList.add("show"));
  } else {
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("show");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    animated.forEach(el => observer.observe(el));
  }

  // === 試點登入：模擬登入 → 身份選擇 ===
  const loginBtn = document.querySelector(".js-login-btn");
  if (loginBtn) {
    loginBtn.addEventListener("click", () => {
      window.location.href = "identity.html";
    });
  }

  // === 身份選擇頁 identity.html ===
  const identityCards = document.querySelectorAll(".identity-card");
  const continueBtn = document.getElementById("identityContinue");
  let identityChoice = null;
  let companySize = null;

  if (identityCards.length && continueBtn) {
    const sizeChips = document.querySelectorAll(".company-size-chip");

    identityCards.forEach(card => {
      card.addEventListener("click", () => {
        identityCards.forEach(c => c.classList.remove("active"));
        card.classList.add("active");
        identityChoice = card.getAttribute("data-identity") || null;
      });
    });

    sizeChips.forEach(chip => {
      chip.addEventListener("click", (e) => {
        e.stopPropagation();
        sizeChips.forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        companySize = chip.getAttribute("data-size") || null;
        // 確保卡片也被選為公司
        identityCards.forEach(c => c.classList.remove("active"));
        const companyCard = document.querySelector('.identity-card[data-identity="company"]');
        if (companyCard) {
          companyCard.classList.add("active");
          identityChoice = "company";
        }
      });
    });

    continueBtn.addEventListener("click", () => {
      if (!identityChoice) {
        alert("請先選擇你的角色（公司 / 盤查人員）。");
        return;
      }
      if (identityChoice === "company") {
        if (!companySize) {
          alert("請選擇企業規模（年營收區間）。");
          return;
        }
        const identity = { type: "company", size: companySize };
        localStorage.setItem("hsinchu_identity", JSON.stringify(identity));
        window.location.href = "sbti.html";
      } else if (identityChoice === "auditor") {
        const identity = { type: "auditor" };
        localStorage.setItem("hsinchu_identity", JSON.stringify(identity));
        window.location.href = "gri.html";
      }
    });
  }

  // === SBTi 表單與評分邏輯 ===
  const sbtiForm = document.getElementById("sbtiForm");
  if (sbtiForm) {
    const scoreGradeEl = document.getElementById("scoreGrade");
    const scoreNumericEl = document.getElementById("scoreNumeric");
    const scoreFillEl = document.getElementById("scoreFill");
    const scoreHintEl = document.getElementById("scoreHint");

    sbtiForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(sbtiForm);

      const baselineYear = Number(data.get("baselineYear"));
      const targetYear = Number(data.get("targetYear"));
      const tempGoal = String(data.get("tempGoal") || "");
      const targetType = String(data.get("targetType") || "");
      const reductionPercent = Number(data.get("reductionPercent") || 0);
      const scopes = data.getAll("scope");
      const s1 = Number(data.get("s1") || 0);
      const s2 = Number(data.get("s2") || 0);
      const s3 = Number(data.get("s3") || 0);
      const s3Coverage = Number(data.get("s3Coverage") || 0);
      const boardOversight = String(data.get("boardOversight") || "no");
      const carbonPrice = String(data.get("carbonPrice") || "no");
      const actionPlan = String(data.get("actionPlan") || "");
      const hasActionPlan = actionPlan.trim().length > 20;

      let score = 50; // 基礎分數

      // 溫度目標
      if (tempGoal === "1.5") score += 20;
      else if (tempGoal === "wb2") score += 12;
      else if (tempGoal === "2") score += 5;

      // 減量幅度與時間
      const years = targetYear - baselineYear;
      if (years > 0) {
        const annualRate = reductionPercent / years;
        if (reductionPercent >= 50 && targetYear <= 2035) score += 18;
        else if (reductionPercent >= 35) score += 10;
        else if (reductionPercent >= 20) score += 5;
        if (annualRate >= 4) score += 4;
      }

      // 範疇涵蓋
      if (scopes.includes("1") && scopes.includes("2")) score += 8;
      if (scopes.includes("3")) {
        if (s3 > 0 && s3Coverage >= 67) score += 10;
        else score += 4;
      }

      // 治理
      if (boardOversight === "yes") score += 6;
      else if (boardOversight === "planned") score += 3;

      if (carbonPrice === "yes") score += 6;
      else if (carbonPrice === "pilot") score += 3;

      if (hasActionPlan) score += 4;

      // 排放量 sanity check
      if (s1 + s2 + s3 <= 0) {
        score -= 10;
      }

      // 企業規模微調（若有）
      try {
        const identity = JSON.parse(localStorage.getItem("hsinchu_identity") || "null");
        if (identity && identity.type === "company" && identity.size) {
          if (identity.size === "large") score += 2; // 大型企業若有 SBTi 目標通常更被期待，這裡只是示意
          if (identity.size === "small") score += 0; // 中小企業給一點彈性
        }
      } catch (err) {
        console.warn("identity parse failed", err);
      }

      // 限制分數
      score = Math.max(0, Math.min(100, score));

      let grade = "C";
      if (score >= 90) grade = "A";
      else if (score >= 80) grade = "A-";
      else if (score >= 70) grade = "B";
      else if (score >= 60) grade = "C";
      else grade = "D";

      if (scoreGradeEl && scoreNumericEl && scoreFillEl && scoreHintEl) {
        scoreGradeEl.textContent = grade;
        scoreNumericEl.textContent = `${Math.round(score)}/100`;
        scoreFillEl.style.width = `${score}%`;

        let hint = "";
        if (grade === "A" || grade === "A-") {
          hint = "你的目標強度與治理架構已接近國際領先企業水準，可進一步與 SBTi 或顧問確認細節。";
        } else if (grade === "B") {
          hint = "目標方向不錯，但可再檢視減量幅度、Scope 3 涵蓋程度與內部治理機制。";
        } else if (grade === "C") {
          hint = "目前屬於起步階段，建議先明確對齊 1.5°C 或 well-below 2°C 路徑，並補上治理機制。";
        } else {
          hint = "建議從建立基準年排放數據與基本治理架構開始，再來討論 SBTi 目標設定。";
        }
        scoreHintEl.textContent = hint;
      }

      // 將 SBTi 相關資料存進 localStorage，供之後 CDP 模擬使用
      const sbtiPayload = {
        baselineYear,
        targetYear,
        tempGoal,
        targetType,
        reductionPercent,
        scopes,
        s1,
        s2,
        s3,
        s3Coverage,
        boardOversight,
        carbonPrice,
        hasActionPlan,
        actionPlan,
        score,
        grade
      };
      localStorage.setItem("hsinchu_sbti", JSON.stringify(sbtiPayload));
      alert("已更新 SBTi 目標評估與儲存設定，可搭配 GRI 頁面產出 CDP 模擬報告。");
    });
  }

  // === GRI 表單：儲存並導向 report.html ===
  const griForm = document.getElementById("griForm");
  if (griForm) {
    griForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(griForm);

      const companyName = String(data.get("companyName") || "").trim();
      const reportingYear = Number(data.get("reportingYear") || 0);
      const boundary = String(data.get("boundary") || "").trim();
      const coveragePercent = Number(data.get("coveragePercent") || 0);

      const g3051 = Number(data.get("g3051") || 0);
      const g3052 = Number(data.get("g3052") || 0);
      const g3053 = Number(data.get("g3053") || 0);

      const baseYear = Number(data.get("baseYear") || 0);
      const baseEmissions = Number(data.get("baseEmissions") || 0);
      const currentYear = Number(data.get("currentYear") || 0);
      const currentEmissions = Number(data.get("currentEmissions") || 0);

      const baseIntensity = Number(data.get("baseIntensity") || 0);
      const currentIntensity = Number(data.get("currentIntensity") || 0);

      const reductionActions = String(data.get("reductionActions") || "").trim();

      let reductionPercent = 0;
      if (baseEmissions > 0 && currentEmissions >= 0) {
        reductionPercent = ((baseEmissions - currentEmissions) / baseEmissions) * 100;
      }
      let intensityReductionPercent = 0;
      if (baseIntensity > 0 && currentIntensity >= 0) {
        intensityReductionPercent = ((baseIntensity - currentIntensity) / baseIntensity) * 100;
      }

      const griPayload = {
        companyName,
        reportingYear,
        boundary,
        coveragePercent,
        g3051,
        g3052,
        g3053,
        baseYear,
        baseEmissions,
        currentYear,
        currentEmissions,
        reductionPercent,
        baseIntensity,
        currentIntensity,
        intensityReductionPercent,
        reductionActions
      };

      localStorage.setItem("hsinchu_gri", JSON.stringify(griPayload));
      window.location.href = "report.html";
    });
  }

  // === CDP 報告頁：整合 SBTi + GRI ===
  const reportRoot = document.getElementById("reportPage");
  if (reportRoot) {
    const scoreGradeEl = document.getElementById("scoreGrade");
    const scoreNumericEl = document.getElementById("scoreNumeric");
    const scoreFillEl = document.getElementById("scoreFill");
    const scoreHintEl = document.getElementById("scoreHint");
    const summaryCompanyEl = document.getElementById("summaryCompany");
    const summarySBTiEl = document.getElementById("summarySBTi");
    const summaryGRIEl = document.getElementById("summaryGRI");
    const dimGovEl = document.getElementById("dimensionGov");
    const dimTargetEl = document.getElementById("dimensionTarget");
    const dimPerfEl = document.getElementById("dimensionPerf");
    const reportNoteEl = document.getElementById("reportNote");

    let identity = null;
    let sbti = null;
    let gri = null;

    try {
      identity = JSON.parse(localStorage.getItem("hsinchu_identity") || "null");
    } catch (err) {}
    try {
      sbti = JSON.parse(localStorage.getItem("hsinchu_sbti") || "null");
    } catch (err) {}
    try {
      gri = JSON.parse(localStorage.getItem("hsinchu_gri") || "null");
    } catch (err) {}

    if (!sbti && !gri) {
      if (summaryCompanyEl) {
        summaryCompanyEl.textContent = "尚未找到任何 SBTi 或 GRI 資料。請先在「公司」與「盤查人員」介面完成填寫。";
      }
      if (reportNoteEl) {
        reportNoteEl.textContent = "提示：你可以先以公司身分設定 SBTi 目標，再以盤查人員身分輸入 GRI 305 資訊，系統會自動更新這裡的內容。";
      }
    } else {
      // 公司摘要
      if (summaryCompanyEl) {
        const sizeMap = {
          large: "年營收 100 億以上",
          mid: "年營收 50–100 億",
          small: "年營收 50 億以下"
        };
        const sizeLabel = identity && identity.size ? (sizeMap[identity.size] || "未填寫") : "未填寫";
        const name = gri && gri.companyName ? gri.companyName : "某企業（示意）";
        const year = gri && gri.reportingYear ? gri.reportingYear : (sbti && sbti.targetYear ? sbti.targetYear : "最近年度");
        summaryCompanyEl.textContent = `${name} 於 ${year} 年度的氣候相關資訊整合如下，企業規模約為「${sizeLabel}」，以下評估僅供情境模擬與內部討論參考。`;
      }

      // SBTi 摘要
      if (summarySBTiEl && sbti) {
        const tempLabel =
          sbti.tempGoal === "1.5"
            ? "1.5°C 路徑"
            : sbti.tempGoal === "wb2"
            ? "遠低於 2°C 路徑"
            : "尚未明確對齊溫度目標";
        summarySBTiEl.textContent =
          `SBTi 目標部分：企業以 ${sbti.baselineYear} 年為基準，計畫在 ${sbti.targetYear} 年前 ` +
          `相較基準年減少約 ${Math.round(sbti.reductionPercent || 0)}% 的組織排放，路徑設定為「${tempLabel}」，` +
          `目前系統對此目標給出的示意評等約為 ${sbti.grade || "—"}（${Math.round(sbti.score || 0)}/100）。`;
      } else if (summarySBTiEl) {
        summarySBTiEl.textContent = "尚未填寫 SBTi 目標，CDP 模擬評分將以 GRI 實際排放表現為主。";
      }

      // GRI 摘要
      if (summaryGRIEl && gri) {
        const totalBase = gri.baseEmissions || 0;
        const totalCurrent = gri.currentEmissions || 0;
        const red = gri.reductionPercent || 0;
        const intRed = gri.intensityReductionPercent || 0;
        summaryGRIEl.textContent =
          `GRI 305 部分：企業以 ${gri.baseYear || "—"} 年排放量 ${Math.round(totalBase)} tCO₂e 為基準，` +
          `於 ${gri.currentYear || "最近年度"} 年排放量約 ${Math.round(totalCurrent)} tCO₂e，` +
          `相較基準年約 ${red.toFixed(1)}% 的排放變化，排放強度變化約 ${intRed.toFixed(1)}%。` +
          `盤查涵蓋營運比例約為 ${Math.round(gri.coveragePercent || 0)}%。`;
      } else if (summaryGRIEl) {
        summaryGRIEl.textContent = "尚未填寫 GRI 305 相關欄位，CDP 模擬評分將主要依照 SBTi 目標設定進行。";
      }

      // 簡單整合評分
      let score = 50;
      if (sbti && typeof sbti.score === "number") {
        score = sbti.score;
      }

      if (gri) {
        // 實際減量 vs. 宣稱目標
        const red = gri.reductionPercent || 0;
        const intRed = gri.intensityReductionPercent || 0;
        if (red >= 40) score += 8;
        else if (red >= 25) score += 5;
        else if (red >= 10) score += 2;
        else if (red < -5) score -= 5; // 排放上升

        if (intRed >= 30) score += 6;
        else if (intRed >= 15) score += 4;
        else if (intRed >= 5) score += 2;

        const cov = gri.coveragePercent || 0;
        if (cov >= 95) score += 5;
        else if (cov >= 80) score += 3;
        else if (cov >= 50) score += 1;
        else score -= 3;
      }

      score = Math.max(0, Math.min(100, score));

      let grade = "C";
      if (score >= 90) grade = "A";
      else if (score >= 80) grade = "A-";
      else if (score >= 70) grade = "B";
      else if (score >= 60) grade = "C";
      else grade = "D";

      if (scoreGradeEl && scoreNumericEl && scoreFillEl && scoreHintEl) {
        scoreGradeEl.textContent = grade;
        scoreNumericEl.textContent = `${Math.round(score)}/100`;
        scoreFillEl.style.width = `${score}%`;

        let hint = "";
        if (grade === "A" || grade === "A-") {
          hint = "在 SBTi 目標設定與 GRI 實際排放表現之間整體一致性高，已接近 CDP A-/A 等級企業的典型樣貌。";
        } else if (grade === "B") {
          hint = "整體方向不錯，但可在 Scope 3 涵蓋度、實際減量幅度或治理機制上再強化，以接近 A-。";
        } else if (grade === "C") {
          hint = "目前屬於起步或過渡階段，建議先鞏固基準年、提高盤查 coverage，並將減量措施系統化。";
        } else {
          hint = "系統判斷目前在目標、排放或治理上仍有較大落差，建議從建立完整盤查與基本治理機制開始。";
        }
        scoreHintEl.textContent = hint;
      }

      if (dimGovEl) {
        if (sbti) {
          const gov = sbti.boardOversight === "yes" ? "已由董事會定期監督氣候議題，屬於較成熟的治理結構；" :
                      sbti.boardOversight === "planned" ? "已開始規劃將氣候議題納入董事會或高階管理層議程；" :
                      "目前尚未明確將氣候議題納入公司治理架構；";
          const cp = sbti.carbonPrice === "yes" ? "並導入內部碳定價作為投資與決策參考。" :
                     sbti.carbonPrice === "pilot" ? "並在部分部門試行內部碳定價。" :
                     "尚未導入內部碳定價工具。";
          dimGovEl.textContent = gov + cp;
        } else {
          dimGovEl.textContent = "尚未取得 SBTi 治理相關資訊，建議未來在董事會層級建立固定的氣候議題討論機制。";
        }
      }

      if (dimTargetEl) {
        if (sbti) {
          dimTargetEl.textContent =
            `企業已設定 ${sbti.baselineYear || "—"} 至 ${sbti.targetYear || "—"} 的中期減量目標，` +
            `名義減量幅度約為 ${Math.round(sbti.reductionPercent || 0)}%，` +
            `與 SBTi ${sbti.tempGoal === "1.5" ? "1.5°C" : sbti.tempGoal === "wb2" ? "well-below 2°C" : "一般"} 路徑做對齊。` +
            `若能進一步將目標切分為產品線或地區別，並連結到投資計畫，將有助於在 CDP 目標與轉型構面取得更高分。`;
        } else {
          dimTargetEl.textContent = "尚未看到明確的 SBTi 對齊目標，建議先設定基準年與 2030/2035 的中期減量節點。";
        }
      }

      if (dimPerfEl) {
        if (gri) {
          const red = gri.reductionPercent || 0;
          const intRed = gri.intensityReductionPercent || 0;
          dimPerfEl.textContent =
            `相較基準年，整體排放量約 ${red.toFixed(1)}% 的變化，排放強度約 ${intRed.toFixed(1)}% 的變化，` +
            `coverage 約 ${Math.round(gri.coveragePercent || 0)}%。若能持續降低絕對排放並提高 coverage，` +
            `並在 GRI 305-5 具體描述各項減量措施與其成效，將有助於在 CDP 的排放表現構面取得更佳評等。`;
        } else {
          dimPerfEl.textContent = "尚未輸入 GRI 305 系列數據，CDP 模擬目前無法評估實際排放趨勢與減量績效。";
        }
      }

      if (reportNoteEl) {
        reportNoteEl.textContent = "提醒：本頁所有計算皆在瀏覽器端完成，僅作為示意用工具。實際揭露仍需依照各標準正式指引操作。";
      }
    }

    // 共用按鈕：聯絡專員 & 詳細資訊
    const contactBtn = document.getElementById("contactBtn");
    const detailBtn = document.getElementById("detailBtn");
    const detailSection = document.getElementById("detailSection");

    if (contactBtn) {
      contactBtn.addEventListener("click", () => {
        alert("這裡未來可以串接預約表單、Email 或線上諮詢視窗，讓專員與你聯絡。");
      });
    }
    if (detailBtn && detailSection) {
      detailBtn.addEventListener("click", () => {
        detailSection.classList.toggle("hidden");
      });
    }
  }
});
