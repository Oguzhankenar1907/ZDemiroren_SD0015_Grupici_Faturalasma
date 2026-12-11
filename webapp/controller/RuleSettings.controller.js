sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters"
], (Controller, JSONModel, MessageBox, MessageToast, Formatters) => {
    "use strict";

    return Controller.extend("com.demiroren.golive.zsd0015grupicifatura.controller.RuleSettings", {
        formatter: Formatters,

        onInit() {
            this.getView().setModel(new JSONModel({
                activeSection: "defaa",
                defAaCount: 0,
                ruleCount: 0
            }), "settingsView");

            this.getView().setModel(new JSONModel({}), "defAaDialog");
            this.getView().setModel(new JSONModel({}), "ruleDialog");

            this._oEditingDefAaCtx = null;
            this._oEditingRuleCtx = null;

            const oRouter = this.getOwnerComponent().getRouter();
            if (oRouter && oRouter.getRoute("RouteSettings")) {
                oRouter.getRoute("RouteSettings").attachPatternMatched(this._onRouteMatched, this);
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
            this.onRefreshAll(true);
        },

        onRefreshAll(bSilent) {
            const oDefTable = this.byId("defAaTable");
            const oRuleTable = this.byId("materialRulesTable");
            if (oDefTable && oDefTable.getBinding("items")) {
                oDefTable.getBinding("items").refresh();
            }
            if (oRuleTable && oRuleTable.getBinding("items")) {
                oRuleTable.getBinding("items").refresh();
            }
            if (!bSilent) {
                MessageToast.show(this._getText("msgListRefreshed"));
            }
        },

        onSectionChange(oEvent) {
            const oItem = oEvent.getParameter("item");
            const sKey = oItem ? oItem.getKey() : "defaa";
            this.getView().getModel("settingsView").setProperty("/activeSection", sKey);
        },

        onDefAaUpdateFinished(oEvent) {
            const iTotal = oEvent.getParameter("total") || 0;
            this.getView().getModel("settingsView").setProperty("/defAaCount", iTotal);
        },

        onRulesUpdateFinished(oEvent) {
            const iTotal = oEvent.getParameter("total") || 0;
            this.getView().getModel("settingsView").setProperty("/ruleCount", iTotal);
        },

        /* =========================================================== */
        /* Default Hesap Tayini (ZSD0015_T_DEFAA) CRUD                 */
        /* =========================================================== */

        async _ensureDefAaDialog() {
            if (!this._pDefAaDialog) {
                this._pDefAaDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.DefAaEditDialog"
                });
            }
            return this._pDefAaDialog;
        },

        async onOpenAddDefAa() {
            this._oEditingDefAaCtx = null;
            this.getView().getModel("defAaDialog").setData({
                isEdit: false,
                hedefSirket: "",
                satinalmaGrubu: "GRU",
                defaultMasrafYeri: "",
                defaultDkHesabi: "",
                aciklama: "",
                aktif: true
            });
            const oDialog = await this._ensureDefAaDialog();
            oDialog.open();
        },

        async onOpenEditDefAa() {
            const oTable = this.byId("defAaTable");
            const aSel = oTable.getSelectedContexts();
            if (!aSel || aSel.length === 0) {
                MessageBox.warning(this._getText("msgSelectRecordFirst"));
                return;
            }
            this._oEditingDefAaCtx = aSel[0];
            const oObj = this._oEditingDefAaCtx.getObject() || {};
            this.getView().getModel("defAaDialog").setData({
                isEdit: true,
                hedefSirket: oObj.HedefSirket || "",
                satinalmaGrubu: oObj.SatinalmaGrubu || "GRU",
                defaultMasrafYeri: oObj.DefaultMasrafYeri || "",
                defaultDkHesabi: oObj.DefaultDkHesabi || "",
                aciklama: oObj.Aciklama || "",
                aktif: String(oObj.Aktif || "").toUpperCase() === "X"
            });
            const oDialog = await this._ensureDefAaDialog();
            oDialog.open();
        },

        onCloseDefAaDialog() {
            if (this._pDefAaDialog) {
                this._pDefAaDialog.then((oDlg) => oDlg.close());
            }
            this._oEditingDefAaCtx = null;
        },

        async onSaveDefAa() {
            const oData = this.getView().getModel("defAaDialog").getData();
            const sSirket = String(oData.hedefSirket || "").trim().toUpperCase();
            const sSatGrup = String(oData.satinalmaGrubu || "GRU").trim().toUpperCase() || "GRU";
            const sCc = String(oData.defaultMasrafYeri || "").trim().toUpperCase();
            const sGl = String(oData.defaultDkHesabi || "").trim();
            const sDesc = String(oData.aciklama || "").trim();
            const sAktif = oData.aktif ? "X" : "";

            if (!sSirket || !sCc || !sGl) {
                MessageBox.error(this._getText("msgDefAaRequired"));
                return;
            }

            const oDialog = await this._ensureDefAaDialog();
            oDialog.setBusy(true);
            try {
                if (this._oEditingDefAaCtx) {
                    await this._oEditingDefAaCtx.setProperty("HedefSirket", sSirket);
                    await this._oEditingDefAaCtx.setProperty("SatinalmaGrubu", sSatGrup);
                    await this._oEditingDefAaCtx.setProperty("DefaultMasrafYeri", sCc);
                    await this._oEditingDefAaCtx.setProperty("DefaultDkHesabi", sGl);
                    await this._oEditingDefAaCtx.setProperty("Aciklama", sDesc);
                    await this._oEditingDefAaCtx.setProperty("Aktif", sAktif);
                } else {
                    const oBinding = this.byId("defAaTable").getBinding("items");
                    const oNewCtx = oBinding.create({
                        HedefSirket: sSirket,
                        SatinalmaGrubu: sSatGrup,
                        DefaultMasrafYeri: sCc,
                        DefaultDkHesabi: sGl,
                        Aciklama: sDesc,
                        Aktif: sAktif
                    });
                    await oNewCtx.created();
                }
                this.onCloseDefAaDialog();
                this.byId("defAaTable").getBinding("items").refresh();
                MessageToast.show(this._getText("msgSettingsSaved"));
            } catch (err) {
                MessageBox.error(err.message || "Kayıt sırasında hata oluştu.");
            } finally {
                oDialog.setBusy(false);
            }
        },

        onDeleteDefAa() {
            const oTable = this.byId("defAaTable");
            const aSel = oTable.getSelectedContexts();
            if (!aSel || aSel.length === 0) {
                MessageBox.warning(this._getText("msgSelectRecordFirst"));
                return;
            }
            const oCtx = aSel[0];
            const oObj = oCtx.getObject() || {};
            MessageBox.confirm(this._getText("msgDeleteDefAaConfirm", [oObj.HedefSirket || ""]), {
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: async (sAction) => {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }
                    try {
                        await oCtx.delete();
                        oTable.removeSelections(true);
                        MessageToast.show(this._getText("msgSettingsDeleted"));
                    } catch (err) {
                        MessageBox.error(err.message || "Silme sırasında hata oluştu.");
                    }
                }
            });
        },

        /* =========================================================== */
        /* Malzeme Fatura Kuralları (ZSD0015_T_RULE) CRUD              */
        /* =========================================================== */

        async _ensureRuleDialog() {
            if (!this._pRuleDialog) {
                this._pRuleDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.RuleEditDialog"
                });
            }
            return this._pRuleDialog;
        },

        async onOpenAddRule() {
            this._oEditingRuleCtx = null;
            this.getView().getModel("ruleDialog").setData({
                isEdit: false,
                malzeme: "",
                maliYil: String(new Date().getFullYear()),
                kuralTipi: "YUZDESEL",
                kuralAdi: "",
                istisnaOrani: "30.00",
                limitTutar: "46000.00",
                paraBirimi: "TRY",
                defaultIstisnaHk: "",
                konsolideHaric: false,
                aktif: true
            });
            const oDialog = await this._ensureRuleDialog();
            oDialog.open();
        },

        async onOpenEditRule() {
            const oTable = this.byId("materialRulesTable");
            const aSel = oTable.getSelectedContexts();
            if (!aSel || aSel.length === 0) {
                MessageBox.warning(this._getText("msgSelectRecordFirst"));
                return;
            }
            this._oEditingRuleCtx = aSel[0];
            const oObj = this._oEditingRuleCtx.getObject() || {};
            this.getView().getModel("ruleDialog").setData({
                isEdit: true,
                malzeme: oObj.Malzeme || "",
                maliYil: oObj.MaliYil || String(new Date().getFullYear()),
                kuralTipi: oObj.KuralTipi || "YUZDESEL",
                kuralAdi: oObj.KuralAdi || "",
                istisnaOrani: String(oObj.IstisnaOrani ?? "0"),
                limitTutar: String(oObj.LimitTutar ?? "0"),
                paraBirimi: oObj.ParaBirimi || "TRY",
                defaultIstisnaHk: oObj.DefaultIstisnaHk || "",
                konsolideHaric: String(oObj.KonsolideHaric || "").toUpperCase() === "X",
                aktif: String(oObj.Aktif || "").toUpperCase() === "X"
            });
            const oDialog = await this._ensureRuleDialog();
            oDialog.open();
        },

        onCloseRuleDialog() {
            if (this._pRuleDialog) {
                this._pRuleDialog.then((oDlg) => oDlg.close());
            }
            this._oEditingRuleCtx = null;
        },

        async onSaveRule() {
            const oData = this.getView().getModel("ruleDialog").getData();
            const sMat = String(oData.malzeme || "").trim().toUpperCase();
            const sYear = String(oData.maliYil || "0000").trim().padStart(4, "0").slice(0, 4);
            const sTip = String(oData.kuralTipi || "YUZDESEL").trim().toUpperCase();
            const sAdi = String(oData.kuralAdi || "").trim();
            const nOran = sTip === "YUZDESEL" ? Number(oData.istisnaOrani || 0) : 0;
            const nLimit = sTip === "LIMIT" ? Number(oData.limitTutar || 0) : 0;
            const sCurr = String(oData.paraBirimi || "TRY").trim().toUpperCase() || "TRY";
            const sDefExc = String(oData.defaultIstisnaHk || "").trim();
            const sNoCons = oData.konsolideHaric ? "X" : "";
            const sAktif = oData.aktif ? "X" : "";

            if (!sMat) {
                MessageBox.error(this._getText("msgRuleMatRequired"));
                return;
            }
            if (sTip === "YUZDESEL" && (isNaN(nOran) || nOran <= 0 || nOran >= 100)) {
                MessageBox.error(this._getText("msgRuleRateInvalid"));
                return;
            }
            if (sTip === "LIMIT" && (isNaN(nLimit) || nLimit <= 0)) {
                MessageBox.error(this._getText("msgRuleLimitInvalid"));
                return;
            }

            const oDialog = await this._ensureRuleDialog();
            oDialog.setBusy(true);
            try {
                if (this._oEditingRuleCtx) {
                    await this._oEditingRuleCtx.setProperty("Malzeme", sMat);
                    await this._oEditingRuleCtx.setProperty("MaliYil", sYear);
                    await this._oEditingRuleCtx.setProperty("KuralTipi", sTip);
                    await this._oEditingRuleCtx.setProperty("KuralAdi", sAdi);
                    await this._oEditingRuleCtx.setProperty("IstisnaOrani", nOran.toFixed(2));
                    await this._oEditingRuleCtx.setProperty("LimitTutar", nLimit.toFixed(2));
                    await this._oEditingRuleCtx.setProperty("ParaBirimi", sCurr);
                    await this._oEditingRuleCtx.setProperty("DefaultIstisnaHk", sDefExc);
                    await this._oEditingRuleCtx.setProperty("KonsolideHaric", sNoCons);
                    await this._oEditingRuleCtx.setProperty("Aktif", sAktif);
                } else {
                    const oBinding = this.byId("materialRulesTable").getBinding("items");
                    const oNewCtx = oBinding.create({
                        Malzeme: sMat,
                        MaliYil: sYear,
                        KuralTipi: sTip,
                        KuralAdi: sAdi,
                        IstisnaOrani: nOran.toFixed(2),
                        LimitTutar: nLimit.toFixed(2),
                        ParaBirimi: sCurr,
                        DefaultIstisnaHk: sDefExc,
                        KonsolideHaric: sNoCons,
                        Aktif: sAktif
                    });
                    await oNewCtx.created();
                }
                this.onCloseRuleDialog();
                this.byId("materialRulesTable").getBinding("items").refresh();
                MessageToast.show(this._getText("msgSettingsSaved"));
            } catch (err) {
                MessageBox.error(err.message || "Kural kaydedilirken hata oluştu.");
            } finally {
                oDialog.setBusy(false);
            }
        },

        onDeleteRule() {
            const oTable = this.byId("materialRulesTable");
            const aSel = oTable.getSelectedContexts();
            if (!aSel || aSel.length === 0) {
                MessageBox.warning(this._getText("msgSelectRecordFirst"));
                return;
            }
            const oCtx = aSel[0];
            const oObj = oCtx.getObject() || {};
            MessageBox.confirm(this._getText("msgDeleteRuleConfirm", [oObj.Malzeme || "", oObj.KuralAdi || ""]), {
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: async (sAction) => {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }
                    try {
                        await oCtx.delete();
                        oTable.removeSelections(true);
                        MessageToast.show(this._getText("msgSettingsDeleted"));
                    } catch (err) {
                        MessageBox.error(err.message || "Silme sırasında hata oluştu.");
                    }
                }
            });
        }
    });
});
