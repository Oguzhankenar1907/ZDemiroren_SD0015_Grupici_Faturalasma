sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "com/demiroren/golive/zsd0015grupicifatura/util/ExcelHelper",
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters",
    "com/demiroren/golive/zsd0015grupicifatura/util/ErrorTranslator",
    "com/demiroren/golive/zsd0015grupicifatura/util/RuleEngine"
], (Controller, JSONModel, Filter, FilterOperator, Sorter, MessageBox, MessageToast, BusyIndicator, ExcelHelper, Formatters, ErrorTranslator, RuleEngine) => {
    "use strict";

    const ACTION_NAMESPACE = "com.sap.gateway.srvd.zui_sd0015_log_o4.v0001.";

    const PURCHASE_EXPORT_COLUMNS = [
        { key: "GrupId", label: "Grup Id" },
        { key: "SasKalemNo", label: "SAS Kalem No" },
        { key: "SatinalmaBelgesi", label: "Satınalma Belgesi (SAS)" },
        { key: "KaynakSirket", label: "Kaynak Şirket" },
        { key: "KaynakSirketTanim", label: "Kaynak Şirket Tanımı" },
        { key: "Tedarikci", label: "Tedarikçi" },
        { key: "HedefSirket", label: "Hedef Şirket" },
        { key: "HedefSirketTanim", label: "Hedef Şirket Tanımı" },
        { key: "KayitTarihi", label: "Kayıt Tarihi" },
        { key: "Malzeme", label: "Malzeme" },
        { key: "MalzemeTanim", label: "Malzeme Tanımı" },
        { key: "KaynakKalemSayisi", label: "Birleşen SD Kalem Sayısı" },
        { key: "Miktar", label: "Miktar" },
        { key: "NetTutar", label: "Net Tutar" },
        { key: "ParaBirimi", label: "Para Birimi" },
        { key: "DagitimTipi", label: "Dağıtım Tipi" },
        { key: "SatisBelgesi", label: "Satış Belgesi" },
        { key: "SatisFaturasi", label: "Faturalama Belgesi" },
        { key: "EfaturaNo", label: "E-Fatura No" },
        { key: "SatinalmaFaturasi", label: "Satınalma Faturası" },
        { key: "SatinalmaMuhBelgesi", label: "Satınalma Muhasebe Belgesi" },
        { key: "VergiGostergesi", label: "Vergi Göstergesi" },
        { key: "FaturaRefId", label: "Fatura Referans ID" },
        { key: "MmStatus", label: "MM Durum" },
        { key: "MmMessage", label: "MM Mesaj" }
    ];

    return Controller.extend("com.demiroren.golive.zsd0015grupicifatura.controller.PurchaseScreen", {
        formatter: Formatters,

        onInit() {
            this.getView().setModel(new JSONModel({
                kpiTotal: 0,
                kpiPending: 0,
                kpiInvoiced: 0
            }), "purchaseView");

            this.getView().setModel(new JSONModel({}), "invDialogModel");
            this.getView().setModel(new JSONModel({}), "distDialogModel");
            this.getView().setModel(new JSONModel({}), "distLogModel");

            this._oSelectedInvoiceContext = null;
            this._aActiveRules = [];
            this._iEditingDistItemIdx = -1;

            const oRouter = this.getOwnerComponent().getRouter();
            if (oRouter && oRouter.getRoute("RoutePurchase")) {
                oRouter.getRoute("RoutePurchase").attachPatternMatched(this._onRouteMatched, this);
            }
        },

        _getText(sKey, aArgs) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText(sKey, aArgs);
        },

        onValueHelpRequest(oEvent) {
            this.getOwnerComponent().openValueHelp(this, oEvent);
        },

        _onRouteMatched() {
            const oTable = this.byId("purchaseTable");
            const oBinding = oTable && oTable.getBinding("items");
            if (oBinding) {
                oBinding.refresh();
            }
        },

        onTableUpdateFinished(oEvent) {
            const iTotal = oEvent.getParameter("total") || 0;
            const oTitle = this.byId("purchaseTableTitle");
            if (oTitle) {
                oTitle.setText(`${this._getText("purchaseTableTitle")} (${iTotal})`);
            }

            const oBinding = oEvent.getSource().getBinding("items");
            const aContexts = oBinding && oBinding.getCurrentContexts ? oBinding.getCurrentContexts() : [];
            let iPending = 0;
            let iInvoiced = 0;

            aContexts.forEach((oCtx) => {
                const oObj = oCtx && oCtx.getObject ? oCtx.getObject() : null;
                if (!oObj) {
                    return;
                }
                if (oObj.SatinalmaFaturasi) {
                    iInvoiced++;
                } else {
                    iPending++;
                }
            });

            const oViewModel = this.getView().getModel("purchaseView");
            oViewModel.setProperty("/kpiTotal", iTotal);
            oViewModel.setProperty("/kpiPending", iPending);
            oViewModel.setProperty("/kpiInvoiced", iInvoiced);
        },

        /* =========================================================== */
        /* 6 Kriterli Satınalma Filtreleme                             */
        /* =========================================================== */

        onFilterSearch() {
            const aFilters = [];

            const sSasNo = this.byId("purFilterSasNo").getValue().trim();
            const sInvStatus = this.byId("purFilterInvoiceStatus").getSelectedKey();
            const sKaynak = this.byId("purFilterKaynakSirket").getValue().trim();
            const sHedef = this.byId("purFilterHedefSirket").getValue().trim();
            const sMalzeme = this.byId("purFilterMalzeme").getValue().trim();
            const oDateRange = this.byId("purFilterKayitTarihi");
            const oDateFrom = oDateRange.getDateValue();
            const oDateTo = oDateRange.getSecondDateValue();

            if (sSasNo) {
                aFilters.push(new Filter("SatinalmaBelgesi", FilterOperator.Contains, sSasNo));
            }
            if (sInvStatus === "YES") {
                aFilters.push(new Filter("HasSupplierInvoice", FilterOperator.EQ, "X"));
            } else if (sInvStatus === "NO") {
                aFilters.push(new Filter("HasSupplierInvoice", FilterOperator.EQ, ""));
            }
            if (sKaynak) {
                aFilters.push(new Filter("KaynakSirket", FilterOperator.EQ, sKaynak));
            }
            if (sHedef) {
                aFilters.push(new Filter("HedefSirket", FilterOperator.EQ, sHedef));
            }
            if (sMalzeme) {
                aFilters.push(new Filter("Malzeme", FilterOperator.Contains, sMalzeme));
            }
            if (oDateFrom && oDateTo) {
                aFilters.push(new Filter(
                    "KayitTarihi",
                    FilterOperator.BT,
                    Formatters.formatDate(oDateFrom),
                    Formatters.formatDate(oDateTo)
                ));
            } else if (oDateFrom) {
                aFilters.push(new Filter("KayitTarihi", FilterOperator.EQ, Formatters.formatDate(oDateFrom)));
            }

            const oBinding = this.byId("purchaseTable").getBinding("items");
            if (oBinding) {
                oBinding.filter(aFilters);
            }
        },

        onFilterReset() {
            this.byId("purFilterSasNo").setValue("");
            this.byId("purFilterInvoiceStatus").setSelectedKey("ALL");
            this.byId("purFilterKaynakSirket").setValue("");
            this.byId("purFilterHedefSirket").setValue("");
            this.byId("purFilterMalzeme").setValue("");
            this.byId("purFilterKayitTarihi").setValue("");

            const oBinding = this.byId("purchaseTable").getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        },

        onRefreshTable() {
            const oBinding = this.byId("purchaseTable").getBinding("items");
            if (oBinding) {
                oBinding.refresh();
                MessageToast.show(this._getText("msgPurchaseRefreshed"));
            }
        },

        /* =========================================================== */
        /* V4 Çok Kalemli Satınalma Faturası Pop-Up                    */
        /* =========================================================== */

        async _loadActiveRules() {
            const oModel = this.getView().getModel();
            if (!oModel) {
                return [];
            }
            try {
                const oBinding = oModel.bindList(
                    "/MaterialRules",
                    null,
                    null,
                    [new Filter("Aktif", FilterOperator.EQ, "X")],
                    { $$ownRequest: true }
                );
                const aCtx = await oBinding.requestContexts(0, 200);
                return aCtx.map((c) => Object.assign({}, c.getObject()));
            } catch {
                return [];
            }
        },

        async _loadAllPoItemsForSas(sSasNo) {
            const oModel = this.getView().getModel();
            const oBinding = oModel.bindList(
                "/PurchaseItems",
                null,
                [new Sorter("SasKalemNo", false)],
                [new Filter("SatinalmaBelgesi", FilterOperator.EQ, sSasNo)],
                { $$ownRequest: true }
            );
            const aCtx = await oBinding.requestContexts(0, 200);
            return aCtx.map((c) => Object.assign({}, c.getObject()));
        },

        _recalculateInvoicePopupState() {
            const oInvModel = this.getView().getModel("invDialogModel");
            const oData = oInvModel.getData();
            const aItems = oData.items || [];
            const aErrors = [];

            const sTax = String(oData.taxCode || "").trim();
            const sRef = String(oData.invoiceRefId || "").trim();

            aItems.forEach((oItem) => {
                const oEval = RuleEngine.evaluateItem(oItem, this._aActiveRules);
                oItem.ruleType = oEval.ruleType;
                oItem.isYuzdesel = oEval.isYuzdesel;
                oItem.limitExceeded = oEval.limitExceeded;
                oItem.requiresException = oEval.requiresException;
                oItem.exceptionEnabled = oEval.exceptionEnabled;
                oItem.percentLocked = oEval.percentLocked;
                oItem.ruleHint = oEval.ruleHint;
                oItem.isMultiDist = oEval.isMultiDist;
                oItem.distCount = (oItem.distributions || []).length;
                oItem.isValid = oEval.isValid;
                oItem.statusText = oEval.statusText;
                oItem.statusState = oEval.statusState;

                if (!oEval.isValid && oEval.errors.length > 0) {
                    aErrors.push(`Kalem ${oItem.kalemDisplay} (${oItem.malzeme}): ${oEval.errors[0]}`);
                }
            });

            oData.validationErrorText = aErrors.length > 0 ? aErrors.slice(0, 3).join(" | ") : "";
            oData.canSubmit = Boolean(sTax && sRef && aItems.length > 0 && aErrors.length === 0);
            oInvModel.refresh(true);
        },

        async onOpenSupplierInvoiceDialog() {
            const oTable = this.byId("purchaseTable");
            const aSelected = oTable.getSelectedContexts();
            if (!aSelected || aSelected.length === 0) {
                MessageBox.warning(this._getText("msgSelectSasFirst"));
                return;
            }

            const oContext = aSelected[0];
            const oSelectedRow = oContext.getObject() || {};

            if (oSelectedRow.SatinalmaFaturasi) {
                MessageBox.warning(this._getText("msgSasAlreadyInvoiced", [oSelectedRow.SatinalmaBelgesi, oSelectedRow.SatinalmaFaturasi]));
                return;
            }

            this._oSelectedInvoiceContext = oContext;
            BusyIndicator.show(0);

            try {
                const [aRules, aPoItems] = await Promise.all([
                    this._loadActiveRules(),
                    this._loadAllPoItemsForSas(oSelectedRow.SatinalmaBelgesi)
                ]);
                this._aActiveRules = aRules;

                const aEffectiveItems = aPoItems.length > 0 ? aPoItems : [oSelectedRow];
                let nTotalNet = 0;

                const aPopupItems = aEffectiveItems.map((oPo) => {
                    const nNet = RuleEngine.parseNum(oPo.NetTutar);
                    nTotalNet = RuleEngine.round2(nTotalNet + nNet);
                    const oMatchedRule = RuleEngine.findRuleForMaterial(aRules, oPo.Malzeme, oPo.KayitTarihi);
                    const sDefExc = oMatchedRule ? String(oMatchedRule.DefaultIstisnaHk || "").trim() : "";

                    return {
                        poItemUuid: oPo.PoItemUuid,
                        sasKalemNo: oPo.SasKalemNo || "00010",
                        kalemDisplay: Formatters.formatSasItemNo(oPo.SasKalemNo || "00010"),
                        malzeme: oPo.Malzeme || "",
                        malzemeTanim: oPo.MalzemeTanim || "",
                        miktar: String(oPo.Miktar || "1.000"),
                        netTutar: nNet,
                        netTutarFormatted: RuleEngine.formatTrAmount(nNet),
                        paraBirimi: oPo.ParaBirimi || "TRY",
                        kayitTarihi: oPo.KayitTarihi || "",
                        masrafYeri: String(oPo.SatinalmaMasrafYeri || "").trim(),
                        pyp: String(oPo.SatinalmaPyp || "").trim(),
                        dkHesabi: String(oPo.DefterikebirHesabi || "").trim(),
                        istisnaHesabi: String(oPo.IstisnaHesabi || sDefExc || "").trim(),
                        dagitimModu: "TEK",
                        distributions: [],
                        isMultiDist: false,
                        distCount: 0,
                        exceptionEnabled: false,
                        requiresException: false,
                        ruleHint: "",
                        isValid: true,
                        statusText: "Tek Hesap Tayini",
                        statusState: "Success"
                    };
                });

                const sDefaultTax = String(oSelectedRow.VergiGostergesi || "IC").trim();
                const sDefaultRef = String(oSelectedRow.FaturaRefId || oSelectedRow.EfaturaNo || oSelectedRow.SatisFaturasi || "").trim().slice(0, 16);

                this.getView().getModel("invDialogModel").setData({
                    satinalmaBelgesi: oSelectedRow.SatinalmaBelgesi || "",
                    grupId: oSelectedRow.GrupId || "-",
                    hedefSirket: oSelectedRow.HedefSirket || "",
                    tedarikci: oSelectedRow.Tedarikci || "-",
                    satisBelgesi: oSelectedRow.SatisBelgesi || "-",
                    paraBirimi: oSelectedRow.ParaBirimi || "TRY",
                    itemCount: aPopupItems.length,
                    totalNetFormatted: RuleEngine.formatTrAmount(nTotalNet),
                    taxCode: sDefaultTax,
                    invoiceRefId: sDefaultRef,
                    taxCodeState: "None",
                    refIdState: "None",
                    validationErrorText: "",
                    canSubmit: false,
                    items: aPopupItems
                });

                this._recalculateInvoicePopupState();

                if (!this._pInvoiceDialog) {
                    this._pInvoiceDialog = this.loadFragment({
                        name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.SupplierInvoiceDialog"
                    });
                }
                this._oInvoiceDialog = await this._pInvoiceDialog;
                this._oInvoiceDialog.open();
            } catch (err) {
                MessageBox.error(err.message || "SAS kalemleri yüklenemedi.");
            } finally {
                BusyIndicator.hide();
            }
        },

        onInvoiceHeaderLiveChange() {
            const oInvModel = this.getView().getModel("invDialogModel");
            if (String(oInvModel.getProperty("/taxCode") || "").trim()) {
                oInvModel.setProperty("/taxCodeState", "None");
            }
            if (String(oInvModel.getProperty("/invoiceRefId") || "").trim()) {
                oInvModel.setProperty("/refIdState", "None");
            }
            this._recalculateInvoicePopupState();
        },

        onInvItemFieldChange() {
            this._recalculateInvoicePopupState();
        },

        onCloseInvoiceDialog() {
            if (this._oInvoiceDialog) {
                this._oInvoiceDialog.close();
            }
            this._oSelectedInvoiceContext = null;
        },

        /* =========================================================== */
        /* Dağıtım Alt Pop-Up'ı (Tutar / Yüzde Bazlı Çoklu Tayin)      */
        /* =========================================================== */

        async onOpenDistributionDialog(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext("invDialogModel");
            if (!oCtx) {
                return;
            }
            const sPath = oCtx.getPath();
            const iIdx = parseInt(sPath.split("/").pop(), 10);
            const oInvModel = this.getView().getModel("invDialogModel");
            const oItem = oInvModel.getProperty(sPath);
            if (!oItem) {
                return;
            }

            this._iEditingDistItemIdx = iIdx;
            const oEval = RuleEngine.evaluateItem(oItem, this._aActiveRules);

            let aRows;
            let sMode = oItem.dagitimModu === "YUZDE" ? "YUZDE" : "TUTAR";

            if (Array.isArray(oItem.distributions) && oItem.distributions.length > 0) {
                aRows = JSON.parse(JSON.stringify(oItem.distributions));
            } else {
                aRows = [{
                    payYuzde: "100.00",
                    tutar: RuleEngine.round2(oItem.netTutar).toFixed(2),
                    masrafYeri: oItem.masrafYeri || "",
                    pyp: oItem.pyp || "",
                    dkHesabi: oItem.dkHesabi || "",
                    istisnaHesabi: oItem.istisnaHesabi || oEval.defaultExceptionGl || ""
                }];
            }

            let sBanner = "";
            if (oEval.isYuzdesel) {
                sBanner = `70/30 Yüzdesel Kural Aktif: Girilen her dağıtım satırının %${oEval.normalPercent}'i Normal DK Hesabına, %${oEval.exceptionPercent}'u (yuvarlama farkı dahil) İstisna Hesabına otomatik bölünür.`;
            } else if (oEval.limitExceeded) {
                sBanner = `Limit Aşımı Kuralı Aktif (${RuleEngine.formatTrAmount(oEval.limitAmount)} ${oEval.limitCurrency}): İlk ${RuleEngine.formatTrAmount(oEval.limitAmount)} ${oEval.limitCurrency} Normal DK Hesabına, aşan tutar KKEG İstisna Hesabına otomatik bölünür.`;
            }

            this.getView().getModel("distDialogModel").setData({
                kalemDisplay: oItem.kalemDisplay,
                malzeme: oItem.malzeme,
                malzemeTanim: oItem.malzemeTanim,
                netTutar: oItem.netTutar,
                netTutarFormatted: oItem.netTutarFormatted,
                paraBirimi: oItem.paraBirimi,
                mode: sMode,
                requiresException: oEval.requiresException,
                isYuzdesel: oEval.isYuzdesel,
                lockSingleRulePercent: oEval.isYuzdesel && aRows.length === 1,
                ruleBanner: sBanner,
                rows: aRows,
                sumPercentText: "100.00",
                sumAmountText: oItem.netTutarFormatted,
                isSumValid: true,
                errorText: "",
                canApply: true
            });

            this._recalculateDistDialog();

            if (!this._pDistDialog) {
                this._pDistDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.AccountDistributionDialog"
                });
            }
            this._oDistDialog = await this._pDistDialog;
            this._oDistDialog.open();
        },

        _recalculateDistDialog() {
            const oModel = this.getView().getModel("distDialogModel");
            const oData = oModel.getData();
            const aRows = oData.rows || [];
            const nNet = RuleEngine.parseNum(oData.netTutar);

            oData.lockSingleRulePercent = Boolean(oData.isYuzdesel && aRows.length === 1);
            if (aRows.length === 1) {
                aRows[0].payYuzde = "100.00";
                aRows[0].tutar = RuleEngine.round2(nNet).toFixed(2);
            }

            const oCalc = RuleEngine.recalculateDistributions(aRows, nNet, oData.mode);
            oData.sumPercentText = oCalc.sumPercent.toFixed(2);
            oData.sumAmountText = RuleEngine.formatTrAmount(oCalc.sumAmount);
            oData.isSumValid = oCalc.isSumValid;

            const aErrs = [];
            if (aRows.length === 0) {
                aErrs.push("En az bir dağıtım satırı olmalıdır.");
            } else if (!oCalc.isSumValid) {
                aErrs.push(oData.mode === "YUZDE"
                    ? `Yüzde toplamı %100 olmalıdır (Mevcut: %${oCalc.sumPercent.toFixed(2)}, Kalan: %${oCalc.remainingPercent.toFixed(2)}).`
                    : `Tutar toplamı ${oData.netTutarFormatted} ${oData.paraBirimi} olmalıdır (Kalan: ${RuleEngine.formatTrAmount(oCalc.remainingAmount)} ${oData.paraBirimi}).`);
            }

            let bHasK = false;
            let bHasP = false;
            aRows.forEach((r, i) => {
                const sCc = String(r.masrafYeri || "").trim();
                const sPyp = String(r.pyp || "").trim();
                const sGl = String(r.dkHesabi || "").trim();
                const sExc = String(r.istisnaHesabi || "").trim();
                if (!sCc && !sPyp) {
                    aErrs.push(`Satır ${i + 1}: Masraf Yeri veya PYP girilmelidir.`);
                }
                if (sCc && sPyp) {
                    aErrs.push(`Satır ${i + 1}: Masraf Yeri ve PYP aynı anda dolu olamaz.`);
                }
                if (sCc) {
                    bHasK = true;
                }
                if (sPyp) {
                    bHasP = true;
                }
                if (!sGl) {
                    aErrs.push(`Satır ${i + 1}: DK Hesabı zorunludur.`);
                }
                if (oData.requiresException && !sExc) {
                    aErrs.push(`Satır ${i + 1}: İstisna Hesap (KKEG) zorunludur.`);
                }
            });
            if (bHasK && bHasP) {
                aErrs.push("Aynı SAS kaleminde Masraf Yeri (K) ve PYP (P) birlikte dağıtılamaz.");
            }

            oData.errorText = aErrs.length > 0 ? aErrs[0] : "";
            oData.canApply = aErrs.length === 0;
            oModel.refresh(true);
        },

        onDistRowFieldChange() {
            this._recalculateDistDialog();
        },

        onSelectDistModeTutar() {
            const oModel = this.getView().getModel("distDialogModel");
            oModel.setProperty("/mode", "TUTAR");
            this._recalculateDistDialog();
        },

        onSelectDistModeYuzde() {
            const oModel = this.getView().getModel("distDialogModel");
            oModel.setProperty("/mode", "YUZDE");
            this._recalculateDistDialog();
        },

        onAddDistRow() {
            const oModel = this.getView().getModel("distDialogModel");
            const oData = oModel.getData();
            const aRows = oData.rows || [];
            const oFirst = aRows[0] || {};
            const nNet = RuleEngine.parseNum(oData.netTutar);

            if (aRows.length === 1) {
                // İlk satır %100'deyken 2. satır eklenince otomatik 50/50 başlat (kullanıcı anında düzenleyebilir)
                const nHalf = RuleEngine.round2(nNet / 2);
                const nRest = RuleEngine.round2(nNet - nHalf);
                aRows[0].payYuzde = "50.00";
                aRows[0].tutar = nHalf.toFixed(2);
                aRows.push({
                    payYuzde: "50.00",
                    tutar: nRest.toFixed(2),
                    masrafYeri: oFirst.masrafYeri || "",
                    pyp: oFirst.pyp || "",
                    dkHesabi: oFirst.dkHesabi || "",
                    istisnaHesabi: oFirst.istisnaHesabi || ""
                });
            } else {
                const oCalc = RuleEngine.recalculateDistributions(aRows, nNet, oData.mode);
                const nRemAmt = oCalc.remainingAmount > 0 ? oCalc.remainingAmount : 0;
                const nRemPct = oCalc.remainingPercent > 0 ? oCalc.remainingPercent : 0;
                aRows.push({
                    payYuzde: nRemPct.toFixed(2),
                    tutar: nRemAmt.toFixed(2),
                    masrafYeri: oFirst.masrafYeri || "",
                    pyp: oFirst.pyp || "",
                    dkHesabi: oFirst.dkHesabi || "",
                    istisnaHesabi: oFirst.istisnaHesabi || ""
                });
            }

            oModel.setProperty("/rows", aRows);
            this._recalculateDistDialog();
        },

        onDeleteDistRows() {
            const oTable = this.byId("distLinesTable");
            const aSelectedItems = oTable ? oTable.getSelectedItems() : [];
            if (!aSelectedItems || aSelectedItems.length === 0) {
                MessageBox.warning(this._getText("distSelectRowsToDelete"));
                return;
            }

            const oModel = this.getView().getModel("distDialogModel");
            const aRows = oModel.getProperty("/rows") || [];
            const oRemoveIndices = new Set(aSelectedItems.map((oLi) => {
                const sPath = oLi.getBindingContext("distDialogModel").getPath();
                return parseInt(sPath.split("/").pop(), 10);
            }));

            const aRemaining = aRows.filter((_, i) => !oRemoveIndices.has(i));
            if (aRemaining.length === 0) {
                MessageBox.warning(this._getText("distMinOneRow"));
                return;
            }

            oTable.removeSelections(true);
            oModel.setProperty("/rows", aRemaining);
            this._recalculateDistDialog();
        },

        onResetToSingleDist() {
            const oModel = this.getView().getModel("distDialogModel");
            const aRows = oModel.getProperty("/rows") || [];
            const nNet = RuleEngine.parseNum(oModel.getProperty("/netTutar"));
            const oFirst = aRows[0] || {};

            oModel.setProperty("/rows", [{
                payYuzde: "100.00",
                tutar: RuleEngine.round2(nNet).toFixed(2),
                masrafYeri: oFirst.masrafYeri || "",
                pyp: oFirst.pyp || "",
                dkHesabi: oFirst.dkHesabi || "",
                istisnaHesabi: oFirst.istisnaHesabi || ""
            }]);
            const oTable = this.byId("distLinesTable");
            if (oTable) {
                oTable.removeSelections(true);
            }
            this._recalculateDistDialog();
        },

        onApplyDistribution() {
            const oDistModel = this.getView().getModel("distDialogModel");
            const oDistData = oDistModel.getData();
            if (!oDistData.canApply) {
                return;
            }

            const oInvModel = this.getView().getModel("invDialogModel");
            const aItems = oInvModel.getProperty("/items") || [];
            const oTargetItem = aItems[this._iEditingDistItemIdx];
            if (!oTargetItem) {
                return;
            }

            const aCleanRows = (oDistData.rows || []).map((r) => ({
                payYuzde: RuleEngine.round2(RuleEngine.parseNum(r.payYuzde)),
                tutar: RuleEngine.round2(RuleEngine.parseNum(r.tutar)),
                masrafYeri: String(r.masrafYeri || "").trim().toUpperCase(),
                pyp: String(r.pyp || "").trim(),
                dkHesabi: String(r.dkHesabi || "").trim(),
                istisnaHesabi: String(r.istisnaHesabi || "").trim()
            }));

            if (aCleanRows.length <= 1) {
                const oOne = aCleanRows[0] || {};
                oTargetItem.dagitimModu = "TEK";
                oTargetItem.distributions = [];
                oTargetItem.masrafYeri = oOne.masrafYeri || "";
                oTargetItem.pyp = oOne.pyp || "";
                oTargetItem.dkHesabi = oOne.dkHesabi || "";
                oTargetItem.istisnaHesabi = oOne.istisnaHesabi || "";
            } else {
                oTargetItem.dagitimModu = oDistData.mode;
                oTargetItem.distributions = aCleanRows;
                oTargetItem.masrafYeri = aCleanRows[0].masrafYeri || "";
                oTargetItem.pyp = aCleanRows[0].pyp || "";
                oTargetItem.dkHesabi = aCleanRows[0].dkHesabi || "";
                oTargetItem.istisnaHesabi = aCleanRows[0].istisnaHesabi || "";
            }

            this.onCloseDistributionDialog();
            this._recalculateInvoicePopupState();
            MessageToast.show(this._getText("distAppliedToast"));
        },

        onCloseDistributionDialog() {
            if (this._oDistDialog) {
                this._oDistDialog.close();
            }
            this._iEditingDistItemIdx = -1;
        },

        /* =========================================================== */
        /* Satınalma Faturası Onayla & V4 API Çağrısı                  */
        /* =========================================================== */

        async onConfirmCreateSupplierInvoice() {
            const oInvModel = this.getView().getModel("invDialogModel");
            const sTaxCode = String(oInvModel.getProperty("/taxCode") || "").trim().toUpperCase();
            const sRefId = String(oInvModel.getProperty("/invoiceRefId") || "").trim();

            this._recalculateInvoicePopupState();

            if (!sTaxCode) {
                oInvModel.setProperty("/taxCodeState", "Error");
            }
            if (!sRefId) {
                oInvModel.setProperty("/refIdState", "Error");
            }
            if (!sTaxCode || !sRefId) {
                MessageBox.error(this._getText("msgInvRequiredError"));
                return;
            }

            if (!oInvModel.getProperty("/canSubmit")) {
                MessageBox.error(oInvModel.getProperty("/validationErrorText") || this._getText("msgInvRequiredError"));
                return;
            }

            if (!this._oSelectedInvoiceContext) {
                return;
            }

            const aItems = oInvModel.getProperty("/items") || [];
            const oPayload = {
                items: aItems.map((oItem) => ({
                    sasKalemNo: oItem.sasKalemNo,
                    dagitimModu: oItem.distributions && oItem.distributions.length > 1 ? oItem.dagitimModu : "TEK",
                    masrafYeri: String(oItem.masrafYeri || "").trim().toUpperCase(),
                    pyp: String(oItem.pyp || "").trim(),
                    dkHesabi: String(oItem.dkHesabi || "").trim(),
                    istisnaHesabi: String(oItem.istisnaHesabi || "").trim(),
                    distributions: (oItem.distributions || []).map((d) => ({
                        payYuzde: RuleEngine.round2(RuleEngine.parseNum(d.payYuzde)),
                        tutar: RuleEngine.round2(RuleEngine.parseNum(d.tutar)),
                        masrafYeri: String(d.masrafYeri || "").trim().toUpperCase(),
                        pyp: String(d.pyp || "").trim(),
                        dkHesabi: String(d.dkHesabi || "").trim(),
                        istisnaHesabi: String(d.istisnaHesabi || "").trim()
                    }))
                }))
            };

            this._oInvoiceDialog.setBusy(true);
            try {
                const oModel = this.getView().getModel();
                const oActionCtx = oModel.bindContext(
                    `${ACTION_NAMESPACE}createSupplierInvoice(...)`,
                    this._oSelectedInvoiceContext
                );

                oActionCtx.setParameter("vergi_gostergesi", sTaxCode);
                oActionCtx.setParameter("fatura_ref_id", sRefId);
                oActionCtx.setParameter("satinalma_masraf_yeri", "");
                oActionCtx.setParameter("satinalma_pyp", "");
                oActionCtx.setParameter("defterikebir_hesabi", "");
                oActionCtx.setParameter("payload_json", JSON.stringify(oPayload));

                await oActionCtx.execute();

                const oBoundCtx = oActionCtx.getBoundContext();
                const oRes = oBoundCtx ? oBoundCtx.getObject() : {};
                const oTable = this.byId("purchaseTable");

                this.onCloseInvoiceDialog();
                oTable.getBinding("items").refresh();
                oTable.removeSelections(true);

                if (oRes.MmStatus === "BAŞARILI") {
                    MessageBox.success(this._getText("msgInvSuccess", [
                        oRes.SatinalmaFaturasi || "-",
                        oRes.SatinalmaMuhBelgesi || "-"
                    ]));
                } else {
                    ErrorTranslator.showErrorDialog(
                        oRes.MmMessage || "Satınalma faturası oluşturulamadı.",
                        this._getText("msgMmDetailTitle")
                    );
                }
            } catch (err) {
                ErrorTranslator.showErrorDialog(
                    err.message || "Satınalma faturası işlemi sırasında hata oluştu.",
                    this._getText("msgMmDetailTitle")
                );
            } finally {
                if (this._oInvoiceDialog) {
                    this._oInvoiceDialog.setBusy(false);
                }
            }
        },

        /* =========================================================== */
        /* Faturalanmış Kalemin Dağıtım Logunu Görüntüleme             */
        /* =========================================================== */

        async onViewDistributionLog() {
            const oTable = this.byId("purchaseTable");
            const aSelected = oTable.getSelectedContexts();
            if (!aSelected || aSelected.length === 0) {
                MessageBox.warning(this._getText("msgSelectSasFirst"));
                return;
            }

            const oRow = aSelected[0].getObject() || {};
            if (!oRow.SatinalmaFaturasi) {
                MessageBox.information(this._getText("msgNoDistLogYet"));
                return;
            }

            BusyIndicator.show(0);
            try {
                const oModel = this.getView().getModel();
                const oBinding = oModel.bindList(
                    "/InvoiceDistributions",
                    null,
                    [new Sorter("OrdinalNo", false)],
                    [
                        new Filter("SatinalmaBelgesi", FilterOperator.EQ, oRow.SatinalmaBelgesi),
                        new Filter("SasKalemNo", FilterOperator.EQ, oRow.SasKalemNo)
                    ],
                    { $$ownRequest: true }
                );
                const aCtx = await oBinding.requestContexts(0, 100);
                const aRows = aCtx.map((c) => Object.assign({}, c.getObject()));

                this.getView().getModel("distLogModel").setData({
                    satinalmaBelgesi: oRow.SatinalmaBelgesi || "",
                    satinalmaFaturasi: oRow.SatinalmaFaturasi || "",
                    kalemDisplay: Formatters.formatSasItemNo(oRow.SasKalemNo),
                    malzeme: oRow.Malzeme || "",
                    malzemeTanim: oRow.MalzemeTanim || "",
                    netTutar: oRow.NetTutar || "",
                    paraBirimi: oRow.ParaBirimi || "TRY",
                    rows: aRows
                });

                if (!this._pDistLogDialog) {
                    this._pDistLogDialog = this.loadFragment({
                        name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.DistributionLogDialog"
                    });
                }
                this._oDistLogDialog = await this._pDistLogDialog;
                this._oDistLogDialog.open();
            } catch (err) {
                MessageBox.error(err.message || "Dağıtım geçmişi okunamadı.");
            } finally {
                BusyIndicator.hide();
            }
        },

        onCloseDistLogDialog() {
            if (this._oDistLogDialog) {
                this._oDistLogDialog.close();
            }
        },

        /* =========================================================== */
        /* Yardımcılar (Excel Export & Mesaj)                          */
        /* =========================================================== */

        onExportToExcel() {
            const oTable = this.byId("purchaseTable");
            const oBinding = oTable && oTable.getBinding("items");
            if (!oBinding) {
                return;
            }
            const aContexts = oBinding.getCurrentContexts ? oBinding.getCurrentContexts() : [];
            if (!aContexts || aContexts.length === 0) {
                MessageBox.warning(this._getText("msgNoPurchaseExport"));
                return;
            }
            try {
                const aRows = aContexts.map((ctx) => ctx.getObject());
                const sDate = Formatters.formatDate(new Date());
                ExcelHelper.exportRowsToExcel(
                    aRows,
                    PURCHASE_EXPORT_COLUMNS,
                    `SD0015_Satinalma_Listesi_${sDate}.xlsx`,
                    this._getText("purchaseScreenTitle")
                );
                MessageToast.show(this._getText("msgExportCountDone", [aRows.length]));
            } catch (err) {
                MessageBox.error(err.message);
            }
        },

        onShowMessage(oEvent) {
            const oSource = oEvent.getSource();
            const sRawMsg = (oSource.data && oSource.data("rawMessage")) || oSource.getText();
            ErrorTranslator.showErrorDialog(sRawMsg, this._getText("msgMmDetailTitle"));
        }
    });
});
