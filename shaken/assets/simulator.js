/* ==========================================================================
   車検費用シミュレーター 算出ロジック & UIコントローラー (html/assets/simulator.js)
   正本仕様: site/02_simulator-spec.md / reference-log.md §2・§3
   ========================================================================== */
(function (root) {
  "use strict";

  var WEIGHT_TAX_TABLE = {
    kei_fixed: { label: "軽自動車（定額）", under_13: 6600, over_13: 8200, over_18: 8800 },
    le_0_5t:   { label: "普通車 〜0.5t（500kg以下）", under_13: 8200, over_13: 11400, over_18: 12600 },
    le_1_0t:   { label: "普通車 〜1.0t（501〜1,000kg）", under_13: 16400, over_13: 22800, over_18: 25200 },
    le_1_5t:   { label: "普通車 〜1.5t（1,001〜1,500kg）", under_13: 24600, over_13: 34200, over_18: 37800 },
    le_2_0t:   { label: "普通車 〜2.0t（1,501〜2,000kg）", under_13: 32800, over_13: 45600, over_18: 50400 },
    le_2_5t:   { label: "普通車 〜2.5t（2,001〜2,500kg）", under_13: 41000, over_13: 57000, over_18: 63000 }
  };

  /* 自賠責保険料（本土・24か月/25か月契約、賦課金込み）
     出典：損害保険料率算出機構「自動車損害賠償責任保険基準料率」
     旧料率：2023年4月1日改定（2026年10月31日始期まで適用）
     新料率：2026年4月30日届出（2026年11月1日始期から適用） */
  var JIBAISEKI_RATES = {
    old: {
      label: "改定前の料率（2023年4月改定・2026年10月31日始期まで）",
      ordinary24: 17650, ordinary25: 18160, kei24: 17540, kei25: 18040
    },
    new: {
      label: "現行料率（2026年11月改定・2026年11月1日始期から）",
      ordinary24: 18560, ordinary25: 19070, kei24: 18660, kei25: 19170
    }
  };
  var JIBAISEKI_REVISION_START = "2026-11-01"; // この日以降に始期を迎える契約は新料率

  var TOTAL_RANGE_TABLE = {
    kei_fixed: { min: 60000,  max: 90000,  label: "6万〜9万円（目安）" },
    le_0_5t:   { min: null,   max: null,   label: "車両条件・依頼先ごとの個別見積もりでご確認ください（要出典確認）" },
    le_1_0t:   { min: 80000,  max: 120000, label: "8万〜12万円（目安）" },
    le_1_5t:   { min: 90000,  max: 140000, label: "9万〜14万円（目安）" },
    le_2_0t:   { min: 100000, max: 160000, label: "10万〜16万円（目安）" },
    le_2_5t:   { min: null,   max: null,   label: "車両条件・依頼先ごとの個別見積もりでご確認ください（要出典確認）" }
  };

  var AGE_LABELS = {
    under_13: "13年未満",
    over_13: "13年経過（13年以上18年未満）",
    over_18: "18年経過（18年以上）"
  };

  function formatYen(num) {
    return Number(num).toLocaleString("ja-JP") + "円";
  }

  function formatApproxMan(yen) {
    return (Math.round(yen / 1000) / 10).toFixed(1);
  }

  function calculateShakenCost(params) {
    var category = params && params.category === "kei" ? "kei" : "ordinary";
    var weightBand = category === "kei" ? "kei_fixed" : (params && params.weightBand ? params.weightBand : "le_1_5t");
    if (category === "ordinary" && (!WEIGHT_TAX_TABLE[weightBand] || weightBand === "kei_fixed")) {
      weightBand = "le_1_5t";
    }
    var ageBand = params && AGE_LABELS[params.ageBand] ? params.ageBand : "under_13";

    var taxRow = WEIGHT_TAX_TABLE[weightBand];
    var weightTax = taxRow[ageBand];
    var baseWeightTax = taxRow.under_13;
    var weightTaxSurchargeDiff = weightTax - baseWeightTax;

    var ratePeriod = params && JIBAISEKI_RATES[params.ratePeriod] ? params.ratePeriod : "new";
    var rateRow = JIBAISEKI_RATES[ratePeriod];
    var jibaisekiFee = category === "kei" ? rateRow.kei24 : rateRow.ordinary24;
    var jibaiseki25m = category === "kei" ? rateRow.kei25 : rateRow.ordinary25;
    var inspectionFee = 1800;
    var legalFeeTotal = weightTax + jibaisekiFee + inspectionFee;

    var isAgedVehicle = (ageBand !== "under_13");

    var totalInfo = TOTAL_RANGE_TABLE[weightBand];
    var hasTotalEstimate = totalInfo.min !== null && totalInfo.max !== null;
    var variableMin = hasTotalEstimate ? (totalInfo.min - legalFeeTotal) : null;
    var variableMax = hasTotalEstimate ? (totalInfo.max - legalFeeTotal) : null;

    var variableApproxText = hasTotalEstimate
      ? ("約" + formatApproxMan(variableMin) + "万〜" + formatApproxMan(variableMax) + "万円前後")
      : null;
    var variableExactText = hasTotalEstimate
      ? (formatYen(variableMin) + "〜" + formatYen(variableMax))
      : null;

    return {
      category: category,
      categoryLabel: category === "kei" ? "軽自動車" : "普通自動車（小型・普通乗用車）",
      weightBand: weightBand,
      weightLabel: taxRow.label,
      ageBand: ageBand,
      ageLabel: AGE_LABELS[ageBand],
      weightTax: weightTax,
      weightTaxSurchargeDiff: weightTaxSurchargeDiff,
      jibaisekiFee: jibaisekiFee,
      jibaiseki25m: jibaiseki25m,
      ratePeriod: ratePeriod,
      rateLabel: rateRow.label,
      inspectionFee: inspectionFee,
      legalFeeTotal: legalFeeTotal,
      hasTotalEstimate: hasTotalEstimate,
      totalMin: totalInfo.min,
      totalMax: totalInfo.max,
      totalLabel: totalInfo.label,
      variableMin: variableMin,
      variableMax: variableMax,
      variableApproxText: variableApproxText,
      variableExactText: variableExactText,
      isAgedVehicle: isAgedVehicle
    };
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function parseDateInput(val) {
    if (!val) return null;
    var p = val.split("-");
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function parseMonthInput(val) {
    if (!val) return null;
    var p = val.split("-");
    if (p.length < 2) return null;
    var y = Number(p[0]), m = Number(p[1]);
    if (!y || m < 1 || m > 12) return null;
    return { year: y, month: m };
  }

  function addMonthsToFirst(y, m, add) {
    var total = (y * 12 + (m - 1)) + add;
    return new Date(Math.floor(total / 12), total % 12, 1);
  }

  /* 初度登録年月＋車検予定日から、重量税の経過年数区分を公式ルールで判定する。
     登録自動車：初度登録年月から12年10か月以後（＝13年経過する月の前月1日以後）の交付等で「13年経過」、
     17年10か月以後で「18年経過」（租税特別措置法第九十条の十一の二・三、国土交通省の考え方資料）。
     検査対象軽自動車：初度検査年から13年（18年）を経過した年の11月以後の交付等で経過扱い
     （租税特別措置法施行令第五十一条の三）。 */
  function judgeAgeBand(category, regYM, inspDate) {
    if (!regYM || !inspDate) return null;
    var t13, t18;
    if (category === "kei") {
      t13 = new Date(regYM.year + 13, 10, 1);
      t18 = new Date(regYM.year + 18, 10, 1);
    } else {
      t13 = addMonthsToFirst(regYM.year, regYM.month, 12 * 12 + 10);
      t18 = addMonthsToFirst(regYM.year, regYM.month, 17 * 12 + 10);
    }
    var band = inspDate >= t18 ? "over_18" : (inspDate >= t13 ? "over_13" : "under_13");
    var months = (inspDate.getFullYear() - regYM.year) * 12 + (inspDate.getMonth() + 1 - regYM.month);
    if (months < 0) months = 0;
    return {
      band: band,
      threshold13: t13,
      threshold18: t18,
      elapsedYears: Math.floor(months / 12),
      elapsedMonths: months % 12
    };
  }

  /* 車検予定日（≒自賠責の始期）から適用料率の前後を判定する */
  function judgeRatePeriod(inspDate) {
    if (!inspDate) return "new";
    var rev = parseDateInput(JIBAISEKI_REVISION_START);
    return inspDate >= rev ? "new" : "old";
  }

  function initSimulatorDOM() {
    var rootEl = document.getElementById("shaken-simulator-app");
    if (!rootEl) return;

    var categoryInputs = rootEl.querySelectorAll('input[name="category"]');
    var weightSelect = document.getElementById("sim-weight-band");
    var weightFixedNotice = document.getElementById("sim-weight-kei-note");
    var ageInputs = rootEl.querySelectorAll('input[name="ageBand"]');
    var presetBtns = rootEl.querySelectorAll(".preset-btn");

    var elConditionBadge = document.getElementById("res-condition-badge");
    var elLegalTotal = document.getElementById("res-legal-total");
    var elTotalEstimate = document.getElementById("res-total-estimate");
    var elWarnAged = document.getElementById("res-warn-aged");
    var elFirstReg = document.getElementById("sim-first-reg");
    var elInspDate = document.getElementById("sim-insp-date");
    var elDateJudge = document.getElementById("date-judge-result");
    var dateState = { ratePeriod: "new", judgedAgeBand: null, judged: false };

    var elBarTax = document.getElementById("bar-tax");
    var elBarIns = document.getElementById("bar-ins");
    var elBarVar = document.getElementById("bar-var");
    var elBarCaption = document.getElementById("bar-caption");

    var elLegalSum = document.getElementById("bd-legal-sum");
    var elDetailTax = document.getElementById("bd-tax");
    var elDetailJibaiseki = document.getElementById("bd-jibaiseki");
    var elDetailInspection = document.getElementById("bd-inspection");
    var elJibaiseki25Note = document.getElementById("bd-jibaiseki-25m");

    var elVariableAmt = document.getElementById("bd-variable-amt");
    var elVariableExact = document.getElementById("bd-variable-exact");

    var lastOrdinaryWeight = "le_1_5t";

    function getSelectedRadio(nodeList, fallback) {
      for (var i = 0; i < nodeList.length; i++) {
        if (nodeList[i].checked) return nodeList[i].value;
      }
      return fallback;
    }

    function setRadioValue(nodeList, val) {
      for (var i = 0; i < nodeList.length; i++) {
        nodeList[i].checked = (nodeList[i].value === val);
      }
    }

    function syncWeightUI(category) {
      if (!weightSelect) return;
      if (category === "kei") {
        if (weightSelect.value !== "kei_fixed") {
          lastOrdinaryWeight = weightSelect.value || "le_1_5t";
        }
        var keiOptExists = false;
        for (var i = 0; i < weightSelect.options.length; i++) {
          var opt = weightSelect.options[i];
          if (opt.value === "kei_fixed") {
            opt.disabled = false;
            opt.hidden = false;
            keiOptExists = true;
          } else {
            opt.disabled = true;
            opt.hidden = true;
          }
        }
        if (keiOptExists) weightSelect.value = "kei_fixed";
        weightSelect.disabled = true;
        if (weightFixedNotice) weightFixedNotice.style.display = "block";
      } else {
        weightSelect.disabled = false;
        for (var j = 0; j < weightSelect.options.length; j++) {
          var opt2 = weightSelect.options[j];
          if (opt2.value === "kei_fixed") {
            opt2.disabled = true;
            opt2.hidden = true;
          } else {
            opt2.disabled = false;
            opt2.hidden = false;
          }
        }
        if (weightSelect.value === "kei_fixed" || !weightSelect.value) {
          weightSelect.value = lastOrdinaryWeight || "le_1_5t";
        }
        if (weightFixedNotice) weightFixedNotice.style.display = "none";
      }
    }

    function updateActivePreset(category, weightBand, ageBand) {
      for (var i = 0; i < presetBtns.length; i++) {
        var b = presetBtns[i];
        var match =
          b.getAttribute("data-cat") === category &&
          b.getAttribute("data-weight") === weightBand &&
          b.getAttribute("data-age") === ageBand;
        b.classList.toggle("is-active", match);
      }
    }

    function render() {
      var category = getSelectedRadio(categoryInputs, "ordinary");
      syncWeightUI(category);
      var weightBand = category === "kei" ? "kei_fixed" : (weightSelect ? weightSelect.value : "le_1_5t");
      if (category === "ordinary") {
        lastOrdinaryWeight = weightBand;
      }
      var ageBand = getSelectedRadio(ageInputs, "under_13");

      var res = calculateShakenCost({
        category: category,
        weightBand: weightBand,
        ageBand: ageBand,
        ratePeriod: dateState.ratePeriod
      });

      updateActivePreset(res.category, res.weightBand, res.ageBand);

      if (elConditionBadge) {
        elConditionBadge.textContent = res.weightLabel + " ／ " + res.ageLabel;
      }
      if (elLegalTotal) {
        elLegalTotal.textContent = formatYen(res.legalFeeTotal);
      }

      if (elTotalEstimate) {
        elTotalEstimate.textContent = res.totalLabel;
        elTotalEstimate.classList.toggle("is-unverified", !res.hasTotalEstimate);
      }

      if (elWarnAged) {
        if (res.isAgedVehicle) {
          var diffPart = (res.weightTaxSurchargeDiff > 0)
            ? ("（重量税は13年未満比で +" + formatYen(res.weightTaxSurchargeDiff) + "）")
            : "";
          elWarnAged.textContent = "【経年車の注意点】経年車は重量税の重課" + diffPart + "に加え、消耗部品の交換整備により一般的な総額目安より上振れしやすいため、事前見積もりでの内訳確認が重要です。";
          elWarnAged.classList.add("show");
        } else {
          elWarnAged.classList.remove("show");
        }
      }

      // Breakdown ratio bar
      if (elBarTax && elBarIns && elBarVar) {
        var insPlusFee = res.jibaisekiFee + res.inspectionFee;
        if (res.hasTotalEstimate) {
          var midTotal = (res.totalMin + res.totalMax) / 2;
          var midVar = Math.max(0, midTotal - res.legalFeeTotal);
          var pTax = Math.round((res.weightTax / midTotal) * 1000) / 10;
          var pIns = Math.round((insPlusFee / midTotal) * 1000) / 10;
          var pVar = Math.max(5, Math.round((midVar / midTotal) * 1000) / 10);
          elBarTax.style.width = pTax + "%";
          elBarIns.style.width = pIns + "%";
          elBarVar.style.width = pVar + "%";
          elBarVar.style.display = "block";
          if (elBarCaption) {
            elBarCaption.textContent = "総額目安の中間値に対する構成イメージ（紺＝法定費用合計 " + formatYen(res.legalFeeTotal) + " ／ オレンジ＝基本料＋整備費の目安幅）";
          }
        } else {
          var pTaxOnly = Math.round((res.weightTax / res.legalFeeTotal) * 1000) / 10;
          var pInsOnly = Math.round((insPlusFee / res.legalFeeTotal) * 1000) / 10;
          elBarTax.style.width = pTaxOnly + "%";
          elBarIns.style.width = pInsOnly + "%";
          elBarVar.style.width = "0%";
          elBarVar.style.display = "none";
          if (elBarCaption) {
            elBarCaption.textContent = "法定費用合計（" + formatYen(res.legalFeeTotal) + "）の内訳比率（総額目安は個別見積もりで確認）";
          }
        }
      }

      if (elLegalSum) {
        elLegalSum.textContent = formatYen(res.legalFeeTotal);
      }
      if (elDetailTax) {
        elDetailTax.textContent = formatYen(res.weightTax);
      }
      if (elDetailJibaiseki) {
        elDetailJibaiseki.textContent = formatYen(res.jibaisekiFee);
      }
      if (elDetailInspection) {
        elDetailInspection.textContent = formatYen(res.inspectionFee);
      }
      if (elJibaiseki25Note) {
        elJibaiseki25Note.textContent = "※自賠責は「" + res.rateLabel + "」で計算しています。参考：25か月契約の場合は " + formatYen(res.jibaiseki25m) + "（エコカー減税対象車は重量税が減税・免税になる場合があります）";
      }

      if (elVariableAmt && elVariableExact) {
        if (res.hasTotalEstimate) {
          elVariableAmt.textContent = res.variableApproxText;
          elVariableExact.textContent = "実数差額（総額目安 − 法定費用）：" + res.variableExactText + "（※依頼先の基本料設定と車両の整備内容で変動）";
        } else {
          elVariableAmt.textContent = "個別見積もりで確認（要出典確認）";
          elVariableExact.textContent = "正本データにこの重量帯の定型総額レンジがないため、法定費用合計（" + formatYen(res.legalFeeTotal) + "）を基準に各事業者の個別見積書でご確認ください。";
        }
      }
    }

    function fmtDate(d) {
      return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日";
    }

    function applyDateJudgment() {
      var category = getSelectedRadio(categoryInputs, "ordinary");
      var regYM = elFirstReg ? parseMonthInput(elFirstReg.value) : null;
      var inspDate = elInspDate ? parseDateInput(elInspDate.value) : null;

      dateState.judged = false;
      dateState.judgedAgeBand = null;
      dateState.ratePeriod = judgeRatePeriod(inspDate);

      var lines = [];
      if (inspDate) {
        lines.push("【自賠責の料率判定】車検予定日 " + fmtDate(inspDate) + " を始期とみなすと、" +
          (dateState.ratePeriod === "new"
            ? "2026年11月1日始期からの現行料率（2026年11月改定）が適用されます。"
            : "2026年10月31日始期までの改定前の料率（2023年4月改定）が適用されます。"));
      }
      if (regYM && inspDate) {
        var j = judgeAgeBand(category, regYM, inspDate);
        if (j) {
          dateState.judged = true;
          dateState.judgedAgeBand = j.band;
          setRadioValue(ageInputs, j.band);
          var ruleText = category === "kei"
            ? ("軽自動車は初度検査年から13年（18年）を経過した年の11月1日から経過扱いになるため、13年経過の適用開始は " + fmtDate(j.threshold13) + "、18年経過は " + fmtDate(j.threshold18) + " です。")
            : ("登録車は初度登録から12年10か月を過ぎた時点（13年経過する月の前月1日）から経過扱いになるため、13年経過の適用開始は " + fmtDate(j.threshold13) + "、18年経過は " + fmtDate(j.threshold18) + " です。");
          lines.push("【経過年数の自動判定】初度登録から約" + j.elapsedYears + "年" + j.elapsedMonths + "か月 → 重量税は「" + AGE_LABELS[j.band] + "」区分を自動選択しました。" + ruleText);
        }
      } else if (regYM || inspDate) {
        lines.push("【経過年数の自動判定】初度登録年月と車検予定日の両方を入力すると、13年経過・18年経過の区分を自動判定します。");
      }

      if (elDateJudge) {
        if (lines.length) {
          elDateJudge.innerHTML = lines.map(function (t) { return "<p style=\"margin:4px 0;\">" + t + "</p>"; }).join("");
          elDateJudge.classList.add("show");
        } else {
          elDateJudge.innerHTML = "";
          elDateJudge.classList.remove("show");
        }
      }
    }

    // Read optional URL params (?category=kei&weight=le_1_0t&age=over_18)
    try {
      var searchParams = new URLSearchParams(window.location.search || "");
      var qCat = searchParams.get("category");
      var qWeight = searchParams.get("weight");
      var qAge = searchParams.get("age");
      if (qCat === "kei" || qCat === "ordinary") {
        setRadioValue(categoryInputs, qCat);
      }
      if (qWeight && WEIGHT_TAX_TABLE[qWeight] && qWeight !== "kei_fixed") {
        lastOrdinaryWeight = qWeight;
        if (weightSelect) weightSelect.value = qWeight;
      }
      if (qAge && AGE_LABELS[qAge]) {
        setRadioValue(ageInputs, qAge);
      }
    } catch (e) {
      // Ignore URLSearchParams errors on legacy environments
    }

    for (var i = 0; i < categoryInputs.length; i++) {
      categoryInputs[i].addEventListener("change", function () {
        applyDateJudgment();
        render();
      });
    }
    if (elFirstReg) {
      elFirstReg.addEventListener("change", function () {
        applyDateJudgment();
        render();
      });
    }
    if (elInspDate) {
      elInspDate.addEventListener("change", function () {
        applyDateJudgment();
        render();
      });
    }
    if (weightSelect) {
      weightSelect.addEventListener("change", render);
    }
    for (var j = 0; j < ageInputs.length; j++) {
      ageInputs[j].addEventListener("change", render);
    }
    for (var k = 0; k < presetBtns.length; k++) {
      presetBtns[k].addEventListener("click", function () {
        var c = this.getAttribute("data-cat");
        var w = this.getAttribute("data-weight");
        var a = this.getAttribute("data-age");
        setRadioValue(categoryInputs, c);
        if (c === "ordinary" && w) {
          lastOrdinaryWeight = w;
          syncWeightUI("ordinary");
          if (weightSelect) weightSelect.value = w;
        } else {
          syncWeightUI("kei");
        }
        setRadioValue(ageInputs, a);
        render();
      });
    }

    applyDateJudgment();
    render();
  }

  var api = {
    WEIGHT_TAX_TABLE: WEIGHT_TAX_TABLE,
    TOTAL_RANGE_TABLE: TOTAL_RANGE_TABLE,
    JIBAISEKI_RATES: JIBAISEKI_RATES,
    calculateShakenCost: calculateShakenCost,
    judgeAgeBand: judgeAgeBand,
    judgeRatePeriod: judgeRatePeriod,
    initSimulatorDOM: initSimulatorDOM
  };

  root.ShakenSimulator = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initSimulatorDOM);
    } else {
      initSimulatorDOM();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
