sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "com/demiroren/golive/zsd0015grupicifatura/util/ExcelHelper",
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters",
    "com/demiroren/golive/zsd0015grupicifatura/util/ErrorTranslator"
], (Controller, JSONModel, Filter, FilterOperator, MessageBox, MessageToast, ExcelHelper, Formatters, ErrorTranslator) => {
    "use strict";

    const ACTION_NAMESPACE = "com.sap.gateway.srvd.zui_sd0015_log_o4.v0001.";
    const UPDATE_GROUP_ID = "purchaseEditGroup";

    const PURCHASE_EXPORT_COLUMNS = [
        { key: "GrupId", label: "Grup Id" },
        { key: "KalemNo", label: "Kalem No" },
        { key: "KaynakSirket", label: "Kaynak Şirket" },
        { key: "KaynakSirketTanim", label: "Kaynak Şirket Tanımı" },
        { key: "Tedarikci", label: "Tedarikçi" },
        { key: "SatinalmaGrubu", label: "Satınalma Grubu" },
        { key: "HedefSirket", label: "Hedef Şirket" },
        { key: "HedefSirketTanim", label: "Hedef Şirket Tanımı" },
        { key: "Musteri", label: "Müşteri" },
        { key: "MusteriTanim", label: "Müşteri Tanımı" },
        { key: "KayitTarihi", label: "Kayıt Tarihi" },
        { key: "Malzeme", label: "Malzeme" },
        { key: "MalzemeTanim", label: "Malzeme Tanımı" },
        { key: "Miktar", label: "Miktar" },
        { key: "SatinalmaMasrafYeri", label: "Satınalma Masraf Yeri" },
        { key: "SatinalmaPyp", label: "Satınalma PYP" },
        { key: "DefterikebirHesabi", label: "Defterikebir Hesabı" },
        { key: "Tutar", label: "Tutar" },
        { key: "ParaBirimi", label: "Para Birimi" },
        { key: "EfaturaNo", label: "E-Fatura No" },
        { key: "SatinalmaBelgesi", label: "Satınalma Belgesi (SAS)" },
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
            const oViewModel = new JSONModel({
                editMode: false,
                kpiTotal: 0,
                kpiPending: 0,
                kpiInvoiced: 0
            });
            this.getView().setModel(oViewModel, "purchaseView");

            const oInvDialogModel = new JSONModel({});
            this.getView().setModel(oInvDialogModel, "invDialogModel");
            this._oSelectedInvoiceContext = null;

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
            if (oBinding && !this.getView().getModel("purchaseView").getProperty("/editMode")) {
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

        _buildBaseFilters() {
            return [new Filter("SatinalmaBelgesi", FilterOperator.NE, "")];
        },

        onFilterSearch() {
            const aFilters = this._buildBaseFilters();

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
                oBinding.filter(this._buildBaseFilters());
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
        /* Düzenleme Modu (Fatura Kesilene Kadar PYP / MY / DK)        */
        /* =========================================================== */

        onStartEdit() {
            this.getView().getModel("purchaseView").setProperty("/editMode", true);
        },

        async onSaveEdits() {
            const oModel = this.getView().getModel();
            if (!oModel.hasPendingChanges(UPDATE_GROUP_ID)) {
                this.getView().getModel("purchaseView").setProperty("/editMode", false);
                MessageToast.show(this._getText("msgNoPendingChanges"));
                return;
            }

            this.getView().setBusy(true);
            try {
                await oModel.submitBatch(UPDATE_GROUP_ID);
                this.getView().getModel("purchaseView").setProperty("/editMode", false);
                MessageToast.show(this._getText("msgEditsSaved"));
                this.byId("purchaseTable").getBinding("items").refresh();
            } catch (err) {
                MessageBox.error(this._getText("msgEditsSaveError", [err.message]));
            } finally {
                this.getView().setBusy(false);
            }
        },

        onCancelEdit() {
            const oModel = this.getView().getModel();
            if (oModel && oModel.hasPendingChanges(UPDATE_GROUP_ID)) {
                oModel.resetChanges(UPDATE_GROUP_ID);
            }
            this.getView().getModel("purchaseView").setProperty("/editMode", false);
            MessageToast.show(this._getText("msgEditCancelled"));
        },

        /* =========================================================== */
        /* Satınalma Faturası Pop-Up & Aksiyon                         */
        /* =========================================================== */

        async onOpenSupplierInvoiceDialog() {
            const oTable = this.byId("purchaseTable");
            const aSelected = oTable.getSelectedContexts();
            if (!aSelected || aSelected.length === 0) {
                MessageBox.warning(this._getText("msgSelectSasFirst"));
                return;
            }

            const oContext = aSelected[0];
            const oRow = oContext.getObject() || {};

            if (oRow.SatinalmaFaturasi) {
                MessageBox.warning(this._getText("msgSasAlreadyInvoiced", [oRow.SatinalmaBelgesi, oRow.SatinalmaFaturasi]));
                return;
            }

            this._oSelectedInvoiceContext = oContext;

            const sDefaultTaxCode = String(oRow.VergiGostergesi || "").trim();
            const sDefaultRef = String(oRow.FaturaRefId || oRow.EfaturaNo || oRow.SatisFaturasi || "").trim().slice(0, 16);
            const sDefaultCostCenter = String(oRow.SatinalmaMasrafYeri || "").trim();
            const sDefaultPyp = String(oRow.SatinalmaPyp || oRow.Pyp || "").trim();
            const sDefaultGlAccount = String(oRow.DefterikebirHesabi || "").trim();

            const oInvDialogModel = this.getView().getModel("invDialogModel");
            oInvDialogModel.setData({
                satinalmaBelgesi: oRow.SatinalmaBelgesi || "",
                grupId: oRow.GrupId || oRow.SiraNo || "-",
                kalemNo: oRow.KalemNo || "-",
                hedefSirket: oRow.HedefSirket || "",
                tedarikci: oRow.Tedarikci || "-",
                malzeme: oRow.Malzeme || "",
                miktar: oRow.Miktar || "",
                tutar: oRow.Tutar || "",
                paraBirimi: oRow.ParaBirimi || "",
                currentCostCenter: sDefaultCostCenter || "-",
                currentPyp: sDefaultPyp || "-",
                currentGlAccount: sDefaultGlAccount || "-",
                taxCode: sDefaultTaxCode,
                invoiceRefId: sDefaultRef,
                costCenter: sDefaultCostCenter,
                wbsElement: sDefaultPyp,
                glAccount: sDefaultGlAccount,
                initialCostCenter: sDefaultCostCenter,
                initialWbsElement: sDefaultPyp,
                initialGlAccount: sDefaultGlAccount,
                taxCodeState: "None",
                refIdState: "None"
            });

            if (!this._pInvoiceDialog) {
                this._pInvoiceDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.SupplierInvoiceDialog"
                });
            }
            this._oInvoiceDialog = await this._pInvoiceDialog;
            this._oInvoiceDialog.open();
        },

        onInvoiceFieldLiveChange() {
            const oInvModel = this.getView().getModel("invDialogModel");
            if (String(oInvModel.getProperty("/taxCode") || "").trim()) {
                oInvModel.setProperty("/taxCodeState", "None");
            }
            if (String(oInvModel.getProperty("/invoiceRefId") || "").trim()) {
                oInvModel.setProperty("/refIdState", "None");
            }
        },

        onCloseInvoiceDialog() {
            if (this._oInvoiceDialog) {
                this._oInvoiceDialog.close();
            }
            this._oSelectedInvoiceContext = null;
        },

        async onConfirmCreateSupplierInvoice() {
            const oInvModel = this.getView().getModel("invDialogModel");
            const sTaxCode = String(oInvModel.getProperty("/taxCode") || "").trim().toUpperCase();
            const sRefId = String(oInvModel.getProperty("/invoiceRefId") || "").trim();

            let bValid = true;
            if (!sTaxCode) {
                oInvModel.setProperty("/taxCodeState", "Error");
                bValid = false;
            }
            if (!sRefId) {
                oInvModel.setProperty("/refIdState", "Error");
                bValid = false;
            }
            if (!bValid) {
                MessageBox.error(this._getText("msgInvRequiredError"));
                return;
            }

            if (!this._oSelectedInvoiceContext) {
                return;
            }

            const sCostCenter = String(oInvModel.getProperty("/costCenter") || "").trim();
            const sPyp = String(oInvModel.getProperty("/wbsElement") || "").trim();
            const sGlAccount = String(oInvModel.getProperty("/glAccount") || "").trim();

            const sInitialCostCenter = String(oInvModel.getProperty("/initialCostCenter") || "").trim();
            const sInitialPyp = String(oInvModel.getProperty("/initialWbsElement") || "").trim();
            const sInitialGlAccount = String(oInvModel.getProperty("/initialGlAccount") || "").trim();

            // Sadece pop-up'ta kullanıcı tarafından değiştirilen opsiyonel alanları override olarak gönder
            // (Çok kalemli SAS'ta değiştirilmemiş alanların diğer kalemleri ezmesini engeller; PYP doluysa Masraf Yeri gönderilmez)
            const sOverrideCostCenter = (!sPyp && sCostCenter !== sInitialCostCenter) ? sCostCenter : "";
            const sOverridePyp = (sPyp !== sInitialPyp) ? sPyp : "";
            const sOverrideGlAccount = (sGlAccount !== sInitialGlAccount) ? sGlAccount : "";

            this._oInvoiceDialog.setBusy(true);
            try {
                const oModel = this.getView().getModel();
                const oActionCtx = oModel.bindContext(
                    `${ACTION_NAMESPACE}createSupplierInvoice(...)`,
                    this._oSelectedInvoiceContext
                );

                oActionCtx.setParameter("vergi_gostergesi", sTaxCode);
                oActionCtx.setParameter("fatura_ref_id", sRefId);
                oActionCtx.setParameter("satinalma_masraf_yeri", sOverrideCostCenter);
                oActionCtx.setParameter("satinalma_pyp", sOverridePyp);
                oActionCtx.setParameter("defterikebir_hesabi", sOverrideGlAccount);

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
                MessageBox.error(this._getText("msgActionError", [err.message]));
            } finally {
                if (this._oInvoiceDialog) {
                    this._oInvoiceDialog.setBusy(false);
                }
            }
        },

        /* =========================================================== */
        /* Yardımcılar (Excel Export, Mesaj & Detay Pop-Up)            */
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
        },

        async onRowDetailPress(oEvent) {
            const oSource = oEvent.getSource();
            const oContext = oSource && oSource.getBindingContext ? oSource.getBindingContext() : null;
            if (!oContext) {
                return;
            }
            if (!this._pDetailDialog) {
                this._pDetailDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.RowDetailDialog"
                });
            }
            this._oDetailDialog = await this._pDetailDialog;
            let oDetailModel = this.getView().getModel("detailModel");
            if (!oDetailModel) {
                oDetailModel = new JSONModel();
                this.getView().setModel(oDetailModel, "detailModel");
            }
            const oFullData = await this._loadFullRowData(oContext);
            oDetailModel.setData(oFullData);
            this._oDetailDialog.open();
        },

        async _loadFullRowData(oContext) {
            const oBase = Object.assign({}, oContext.getObject());
            try {
                const oModel = this.getView().getModel();
                const oFullCtx = oModel.bindContext(oContext.getPath(), null, { $$ownRequest: true });
                const oFresh = await oFullCtx.requestObject();
                oFullCtx.destroy();
                return Object.assign(oBase, oFresh || {});
            } catch {
                return oBase;
            }
        },

        onCloseDetailDialog() {
            if (this._oDetailDialog) {
                this._oDetailDialog.close();
            }
        },

        onCopyRowDetails() {
            const oDetailModel = this.getView().getModel("detailModel");
            if (!oDetailModel) {
                return;
            }
            const sText = Formatters.formatRowDetailsText(oDetailModel.getData());
            Formatters.copyTextToClipboard(sText)
                .then(() => MessageToast.show(this._getText("msgCopied")))
                .catch(() => MessageToast.show(this._getText("msgCopyDone")));
        }
    });
});
