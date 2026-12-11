sap.ui.define([], () => {
    "use strict";

    function normalizeMat(sMat) {
        return String(sMat || "").trim().toUpperCase().replace(/^0+/, "");
    }

    function round2(nVal) {
        return Math.round((Number(nVal || 0) + Number.EPSILON) * 100) / 100;
    }

    function parseNum(vVal) {
        if (vVal === null || vVal === undefined || vVal === "") {
            return 0;
        }
        let s = String(vVal).trim();
        if (s.includes(",") && s.includes(".")) {
            s = s.replace(/\./g, "").replace(",", ".");
        } else if (s.includes(",")) {
            s = s.replace(",", ".");
        }
        const n = Number(s);
        return isNaN(n) ? 0 : n;
    }

    function formatTrAmount(nVal) {
        const n = round2(nVal);
        return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function findRuleForMaterial(aRules, sMaterial, sPostingDate) {
        const sNorm = normalizeMat(sMaterial);
        if (!sNorm || !Array.isArray(aRules) || aRules.length === 0) {
            return null;
        }

        const sYear = (sPostingDate && String(sPostingDate).length >= 4)
            ? String(sPostingDate).slice(0, 4)
            : String(new Date().getFullYear());

        let oExact = null;
        let oGeneric = null;
        let oLatest = null;

        aRules.forEach((oRule) => {
            if (!oRule || String(oRule.Aktif || "").toUpperCase() !== "X") {
                return;
            }
            if (normalizeMat(oRule.Malzeme) !== sNorm) {
                return;
            }
            const sRuleYear = String(oRule.MaliYil || "").trim();
            if (sRuleYear === sYear) {
                oExact = oRule;
            } else if (!sRuleYear || sRuleYear === "0000") {
                oGeneric = oRule;
            } else if (!oLatest || sRuleYear > String(oLatest.MaliYil || "")) {
                oLatest = oRule;
            }
        });

        return oExact || oGeneric || oLatest || null;
    }

    function recalculateDistributions(aRows, nItemNet, sMode) {
        const nTotal = round2(nItemNet);
        const aList = Array.isArray(aRows) ? aRows : [];
        const iCount = aList.length;

        if (iCount === 0) {
            return {
                sumPercent: 0,
                sumAmount: 0,
                remainingAmount: nTotal,
                remainingPercent: 100,
                isSumValid: false
            };
        }

        let nSumAmt = 0;
        let nSumPct = 0;

        if (sMode === "YUZDE") {
            let nRunAmt = 0;
            aList.forEach((oRow, iIdx) => {
                const nPct = round2(parseNum(oRow.payYuzde));
                nSumPct = round2(nSumPct + nPct);
                if (iIdx < iCount - 1) {
                    const nAmt = round2(nTotal * nPct / 100);
                    oRow.tutar = nAmt.toFixed(2);
                    nRunAmt = round2(nRunAmt + nAmt);
                } else {
                    const nLastAmt = nSumPct === 100 ? round2(nTotal - nRunAmt) : round2(nTotal * nPct / 100);
                    oRow.tutar = nLastAmt.toFixed(2);
                }
                nSumAmt = round2(nSumAmt + parseNum(oRow.tutar));
            });
        } else {
            aList.forEach((oRow) => {
                const nAmt = round2(parseNum(oRow.tutar));
                nSumAmt = round2(nSumAmt + nAmt);
                const nPct = nTotal > 0 ? round2((nAmt * 100) / nTotal) : 0;
                oRow.payYuzde = nPct.toFixed(2);
                nSumPct = round2(nSumPct + nPct);
            });
        }

        const nRemAmt = round2(nTotal - nSumAmt);
        const nRemPct = round2(100 - nSumPct);
        const bSumValid = sMode === "YUZDE"
            ? (Math.abs(nRemPct) < 0.005 && aList.every((r) => parseNum(r.payYuzde) > 0))
            : (Math.abs(nRemAmt) < 0.005 && aList.every((r) => parseNum(r.tutar) > 0));

        return {
            sumPercent: nSumPct,
            sumAmount: nSumAmt,
            remainingAmount: nRemAmt,
            remainingPercent: nRemPct,
            isSumValid: bSumValid
        };
    }

    function evaluateItem(oItem, aRules) {
        const nNet = round2(parseNum(oItem.netTutar));
        const sCurr = String(oItem.paraBirimi || "TRY").trim().toUpperCase();
        const oRule = findRuleForMaterial(aRules, oItem.malzeme, oItem.kayitTarihi);

        const sRuleType = oRule ? String(oRule.KuralTipi || "").trim().toUpperCase() : "";
        const nExcRate = oRule ? parseNum(oRule.IstisnaOrani) : 0;
        const nLimitAmt = oRule ? parseNum(oRule.LimitTutar) : 0;
        const sRuleCurr = oRule ? String(oRule.ParaBirimi || "TRY").trim().toUpperCase() : "TRY";
        const sDefaultExcGl = oRule ? String(oRule.DefaultIstisnaHk || "").trim() : "";

        const bIsYuzdesel = Boolean(oRule && sRuleType === "YUZDESEL" && nExcRate > 0 && nExcRate < 100);
        const bIsLimitRule = Boolean(oRule && sRuleType === "LIMIT" && nLimitAmt > 0 && (!sRuleCurr || sRuleCurr === sCurr));
        const bLimitExceeded = bIsLimitRule && nNet > nLimitAmt;
        const bRequiresException = bIsYuzdesel || bLimitExceeded;

        // Kural önizleme metni & bölünmüş tutarlar
        let sRuleHint = "";
        let nNormalAmt = nNet;
        let nExcAmt = 0;

        if (bIsYuzdesel) {
            const nNormPct = round2(100 - nExcRate);
            nNormalAmt = round2(nNet * nNormPct / 100);
            nExcAmt = round2(nNet - nNormalAmt);
            sRuleHint = `%${nNormPct} Normal (${formatTrAmount(nNormalAmt)} ${sCurr}) / %${nExcRate} İstisna (${formatTrAmount(nExcAmt)} ${sCurr})`;
        } else if (bLimitExceeded) {
            nNormalAmt = round2(nLimitAmt);
            nExcAmt = round2(nNet - nLimitAmt);
            sRuleHint = `Limit ${formatTrAmount(nLimitAmt)} ${sCurr} aşıldı: Normal ${formatTrAmount(nNormalAmt)} / KKEG ${formatTrAmount(nExcAmt)} ${sCurr}`;
        } else if (bIsLimitRule) {
            sRuleHint = `Limit altında (≤ ${formatTrAmount(nLimitAmt)} ${sCurr}) — İstisna hesap gerekmez`;
        }

        const aDist = Array.isArray(oItem.distributions) ? oItem.distributions : [];
        const bHasMultiDist = aDist.length > 1;
        const aErrors = [];

        if (bHasMultiDist) {
            const oCalc = recalculateDistributions(aDist, nNet, oItem.dagitimModu || "TUTAR");
            if (!oCalc.isSumValid) {
                aErrors.push(oItem.dagitimModu === "YUZDE"
                    ? `Dağıtım yüzde toplamı %100 olmalı (Mevcut: %${oCalc.sumPercent.toFixed(2)})`
                    : `Dağıtım tutar toplamı kalem tutarına eşit olmalı (Kalan: ${formatTrAmount(oCalc.remainingAmount)} ${sCurr})`);
            }
            let bHasK = false;
            let bHasP = false;
            aDist.forEach((oRow, iIdx) => {
                const sCc = String(oRow.masrafYeri || "").trim();
                const sPyp = String(oRow.pyp || "").trim();
                const sGl = String(oRow.dkHesabi || "").trim();
                const sRowExc = String(oRow.istisnaHesabi || oItem.istisnaHesabi || "").trim();
                if (!sCc && !sPyp) {
                    aErrors.push(`Dağıtım satır ${iIdx + 1}: Masraf Yeri veya PYP zorunludur`);
                }
                if (sCc && sPyp) {
                    aErrors.push(`Dağıtım satır ${iIdx + 1}: Masraf Yeri ve PYP aynı anda dolu olamaz`);
                }
                if (sCc) {
                    bHasK = true;
                }
                if (sPyp) {
                    bHasP = true;
                }
                if (!sGl) {
                    aErrors.push(`Dağıtım satır ${iIdx + 1}: DK Hesabı zorunludur`);
                }
                if (bRequiresException && !sRowExc) {
                    aErrors.push(`Dağıtım satır ${iIdx + 1}: İstisna Hesap zorunludur`);
                }
            });
            if (bHasK && bHasP) {
                aErrors.push("Aynı kalemde Masraf Yeri (K) ve PYP (P) birlikte dağıtılamaz");
            }
        } else {
            const sCc = String(oItem.masrafYeri || "").trim();
            const sPyp = String(oItem.pyp || "").trim();
            const sGl = String(oItem.dkHesabi || "").trim();
            const sExc = String(oItem.istisnaHesabi || "").trim();

            if (!sCc && !sPyp) {
                aErrors.push("Masraf Yeri veya PYP girilmelidir");
            }
            if (sCc && sPyp) {
                aErrors.push("Masraf Yeri ve PYP aynı anda dolu olamaz");
            }
            if (!sGl) {
                aErrors.push("Defterikebir Hesabı zorunludur");
            }
            if (bRequiresException && !sExc) {
                aErrors.push("İstisna Hesap (KKEG) zorunludur");
            }
        }

        const bValid = aErrors.length === 0;
        let sStatusText = "Tek Hesap Tayini";
        let sStatusState = "Success";

        if (!bValid) {
            sStatusText = aErrors[0];
            sStatusState = "Error";
        } else if (bHasMultiDist && bIsYuzdesel) {
            sStatusText = `Çoklu Tayin (${aDist.length}x 70/30)`;
            sStatusState = "Information";
        } else if (bHasMultiDist && bLimitExceeded) {
            sStatusText = `Çoklu Tayin (${aDist.length}x Limit)`;
            sStatusState = "Information";
        } else if (bHasMultiDist) {
            sStatusText = `Çoklu Tayin (${aDist.length} satır)`;
            sStatusState = "Information";
        } else if (bIsYuzdesel) {
            sStatusText = `Çoklu Tayin (${round2(100 - nExcRate)}/${nExcRate})`;
            sStatusState = "Information";
        } else if (bLimitExceeded) {
            sStatusText = "Çoklu Tayin (Limit Aşımı)";
            sStatusState = "Information";
        }

        return {
            rule: oRule,
            ruleType: sRuleType,
            isYuzdesel: bIsYuzdesel,
            isLimitRule: bIsLimitRule,
            limitExceeded: bLimitExceeded,
            requiresException: bRequiresException,
            exceptionEnabled: bRequiresException,
            percentLocked: bIsYuzdesel,
            normalPercent: bIsYuzdesel ? round2(100 - nExcRate) : 100,
            exceptionPercent: bIsYuzdesel ? nExcRate : 0,
            limitAmount: nLimitAmt,
            limitCurrency: sRuleCurr,
            defaultExceptionGl: sDefaultExcGl,
            normalAmount: nNormalAmt,
            exceptionAmount: nExcAmt,
            ruleHint: sRuleHint,
            isMultiDist: bHasMultiDist,
            isValid: bValid,
            errors: aErrors,
            statusText: sStatusText,
            statusState: sStatusState
        };
    }

    return {
        normalizeMat,
        round2,
        parseNum,
        formatTrAmount,
        findRuleForMaterial,
        recalculateDistributions,
        evaluateItem
    };
});
