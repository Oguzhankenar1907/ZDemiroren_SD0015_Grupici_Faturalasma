sap.ui.define([
    "com/demiroren/golive/zsd0015grupicifatura/util/ErrorTranslator"
], (ErrorTranslator) => {
    "use strict";

    return {
        formatDate(oDate) {
            if (!oDate) {
                return "";
            }
            const d = oDate instanceof Date ? oDate : new Date(oDate);
            if (isNaN(d.getTime())) {
                return "";
            }
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            return `${y}-${m}-${day}`;
        },

        formatDisplayDate(vDate) {
            if (!vDate) {
                return "—";
            }
            const sRaw = String(vDate).trim();
            if (/^\d{4}-\d{2}-\d{2}/.test(sRaw)) {
                const aParts = sRaw.slice(0, 10).split("-");
                return `${aParts[2]}.${aParts[1]}.${aParts[0]}`;
            }
            const oDate = vDate instanceof Date ? vDate : new Date(vDate);
            if (!isNaN(oDate.getTime())) {
                const sDay = String(oDate.getDate()).padStart(2, "0");
                const sMonth = String(oDate.getMonth() + 1).padStart(2, "0");
                return `${sDay}.${sMonth}.${oDate.getFullYear()}`;
            }
            return sRaw;
        },

        formatTimestamp(vTimestamp) {
            if (!vTimestamp) {
                return "—";
            }
            const sRaw = String(vTimestamp).trim();
            const sNormalized = sRaw.replace(/(\.\d{3})\d+(Z|[+-]\d{2}:\d{2})?$/, "$1$2");
            const oDate = vTimestamp instanceof Date ? vTimestamp : new Date(sNormalized);
            if (isNaN(oDate.getTime())) {
                return sRaw;
            }
            const sDay = String(oDate.getDate()).padStart(2, "0");
            const sMonth = String(oDate.getMonth() + 1).padStart(2, "0");
            const sYear = oDate.getFullYear();
            const sHours = String(oDate.getHours()).padStart(2, "0");
            const sMinutes = String(oDate.getMinutes()).padStart(2, "0");
            const sSeconds = String(oDate.getSeconds()).padStart(2, "0");
            return `${sDay}.${sMonth}.${sYear} ${sHours}:${sMinutes}:${sSeconds}`;
        },

        formatStatusText(sStatus) {
            return sStatus || "Bekliyor";
        },

        formatStatusState(sStatus) {
            if (sStatus === "BAŞARILI") {
                return "Success";
            }
            if (sStatus === "HATA") {
                return "Error";
            }
            if (sStatus === "İŞLENİYOR") {
                return "Warning";
            }
            return "None";
        },

        formatStatusIcon(sStatus) {
            if (sStatus === "BAŞARILI") {
                return "sap-icon://sys-enter-2";
            }
            if (sStatus === "HATA") {
                return "sap-icon://error";
            }
            if (sStatus === "İŞLENİYOR") {
                return "sap-icon://process";
            }
            return "sap-icon://pending";
        },

        formatMessageVisible(sStatus, sMessage) {
            if (!sMessage) {
                return false;
            }
            const sTrimmed = String(sMessage).trim().toUpperCase();
            if (sTrimmed === "BAŞARILI" || sTrimmed === "SUCCESS" || sStatus === "BAŞARILI") {
                return false;
            }
            return true;
        },

        formatErrorSummary(sMessage) {
            return ErrorTranslator.formatShortMessage(sMessage);
        },

        formatDetailStatusMessage(sMessage, sEmptyFallback) {
            const sClean = String(sMessage || "").trim();
            if (!sClean) {
                return sEmptyFallback || "Henüz işlem yapılmadı.";
            }
            return ErrorTranslator.formatShortMessage(sClean);
        },

        formatDocNumber(sDoc) {
            return sDoc || "—";
        },

        formatGroupKey(sGrupId, sSiraNo) {
            if (sGrupId !== null && sGrupId !== undefined && String(sGrupId).trim() !== "") {
                return String(sGrupId);
            }
            if (sSiraNo !== null && sSiraNo !== undefined && String(sSiraNo).trim() !== "") {
                return String(sSiraNo);
            }
            return "—";
        },

        formatText(vValue) {
            if (vValue === null || vValue === undefined) {
                return "";
            }
            return String(vValue);
        },

        formatReadOnlyVisible(bEditMode, sSupplierInvoice) {
            return !bEditMode || Boolean(sSupplierInvoice);
        },

        formatEditInputVisible(bEditMode, sSupplierInvoice) {
            return Boolean(bEditMode) && !sSupplierInvoice;
        },

        formatCostCenterEnabled(sSatinalmaPyp, sPyp) {
            return !String(sSatinalmaPyp || "").trim() && !String(sPyp || "").trim();
        },

        formatPypEnabled(sCostCenter, sCurrentPyp) {
            return !String(sCostCenter || "").trim() || Boolean(String(sCurrentPyp || "").trim());
        },

        formatDagitimTipiText(sTip) {
            const s = String(sTip || "").trim().toUpperCase();
            if (s === "COKLU_TUTAR") {
                return "Çoklu Tayin (Tutar)";
            }
            if (s === "COKLU_YUZDE") {
                return "Çoklu Tayin (Yüzde)";
            }
            if (s === "KURAL_70_30") {
                return "Çoklu Tayin (70/30)";
            }
            if (s === "KURAL_LIMIT") {
                return "Çoklu Tayin (Limit)";
            }
            return "Tek Hesap Tayini";
        },

        formatDagitimTipiState(sTip) {
            const s = String(sTip || "").trim().toUpperCase();
            if (!s || s === "TEK") {
                return "None";
            }
            return "Information";
        },

        formatSasItemNo(sKalem) {
            const s = String(sKalem || "").trim().replace(/^0+/, "");
            return s || "—";
        },

        formatConsolidatedCount(iCount) {
            const n = Number(iCount || 1);
            return n > 1 ? `${n} kalem birleşti` : "1 kalem";
        },

        formatRuleTypeText(sType) {
            const s = String(sType || "").trim().toUpperCase();
            if (s === "YUZDESEL") {
                return "Yüzdesel (70/30)";
            }
            if (s === "LIMIT") {
                return "Limit Aşımı (KKEG)";
            }
            return s || "—";
        },

        formatActiveText(sFlag) {
            return String(sFlag || "").toUpperCase() === "X" ? "Aktif" : "Pasif";
        },

        formatActiveState(sFlag) {
            return String(sFlag || "").toUpperCase() === "X" ? "Success" : "None";
        },

        formatYesNo(sFlag) {
            return String(sFlag || "").toUpperCase() === "X" ? "Hariç (Ayrı Kalem)" : "Birleştirilir";
        },

        formatRuleParamSummary(sTip, vOran, vLimit, sCurr) {
            const s = String(sTip || "").trim().toUpperCase();
            if (s === "YUZDESEL") {
                const nExc = Number(vOran || 0);
                const nNorm = Math.round((100 - nExc) * 100) / 100;
                return `%${nNorm} Normal / %${nExc} İstisna`;
            }
            if (s === "LIMIT") {
                const nLim = Number(vLimit || 0);
                const sFmt = isNaN(nLim) ? String(vLimit || "0") : nLim.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                return `Limit: ${sFmt} ${sCurr || "TRY"}`;
            }
            return "—";
        },

        generateUploadId() {
            const oNow = new Date();
            const sStamp = [
                oNow.getFullYear(),
                String(oNow.getMonth() + 1).padStart(2, "0"),
                String(oNow.getDate()).padStart(2, "0"),
                String(oNow.getHours()).padStart(2, "0"),
                String(oNow.getMinutes()).padStart(2, "0"),
                String(oNow.getSeconds()).padStart(2, "0")
            ].join("");
            const sRand = String(Math.floor(100 + Math.random() * 900));
            return `UPL${sStamp}${sRand}`;
        },

        formatRowDetailsText(d) {
            const oData = d || {};
            const val = (v, sFallback) => v || sFallback || "-";
            const withDesc = (sCode, sDesc) => sDesc ? `${val(sCode, "")} (${sDesc})` : val(sCode, "");
            return [
                `Grup Id / Kalem: ${val(oData.GrupId, "")} / ${val(oData.KalemNo, "")}`,
                `Kaynak Şirket / Tedarikçi: ${withDesc(oData.KaynakSirket, oData.KaynakSirketTanim)} / ${val(oData.Tedarikci)}`,
                `Hedef Şirket / Müşteri: ${withDesc(oData.HedefSirket, oData.HedefSirketTanim)} / ${withDesc(oData.Musteri, oData.MusteriTanim)}`,
                `Satış Org / Dağıtım Kanalı / Belge Türü: ${withDesc(oData.SatisOrg, oData.SatisOrgTanim)} / ${withDesc(oData.DagitimKanali, oData.DagitimKanaliTanim)} / ${withDesc(oData.SatisBelgeTuru, oData.SatisBelgeTuruTanim)}`,
                `Kayıt Tarihi: ${val(oData.KayitTarihi, "")}`,
                `Malzeme: ${withDesc(oData.Malzeme, oData.MalzemeTanim)} | Miktar: ${val(oData.Miktar, "")} | Tutar: ${val(oData.Tutar, "")} ${val(oData.ParaBirimi, "")}`,
                `Satış (Sipariş/Fatura/Muhasebe/E-Fatura): ${val(oData.SatisBelgesi)} / ${val(oData.SatisFaturasi)} / ${val(oData.SatisMuhasebeBelgesi)} / ${val(oData.EfaturaNo)}`,
                `Satınalma (SAS/Fatura/Muhasebe): ${val(oData.SatinalmaBelgesi)} / ${val(oData.SatinalmaFaturasi)} / ${val(oData.SatinalmaMuhBelgesi)}`
            ].join("\n");
        },

        async copyTextToClipboard(sText) {
            const oClipboard = globalThis.navigator && globalThis.navigator.clipboard;
            if (oClipboard && oClipboard.writeText) {
                await oClipboard.writeText(sText);
            }
        }
    };
});
