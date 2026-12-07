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

    const SALES_EXPORT_COLUMNS = [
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
        { key: "SatisOrg", label: "Satış Org" },
        { key: "SatisOrgTanim", label: "Satış Org. Tanımı" },
        { key: "DagitimKanali", label: "Dağıtım Kanalı" },
        { key: "DagitimKanaliTanim", label: "Dağıtım Kanalı Tanımı" },
        { key: "SatisBelgeTuru", label: "Satış Belge Türü" },
        { key: "SatisBelgeTuruTanim", label: "Satış Belge Türü Tanımı" },
        { key: "KayitTarihi", label: "Kayıt Tarihi" },
        { key: "Malzeme", label: "Malzeme" },
        { key: "MalzemeTanim", label: "Malzeme Tanımı" },
        { key: "Miktar", label: "Miktar" },
        { key: "SatisVergiSinifi", label: "Satış Vergi Sınıfı" },
        { key: "SatinalmaMasrafYeri", label: "Satınalma Masraf Yeri" },
        { key: "SatinalmaPyp", label: "Satınalma PYP" },
        { key: "SatisKarMerkezi", label: "Satış Kâr Merkezi" },
        { key: "DefterikebirHesabi", label: "Defterikebir Hesabı" },
        { key: "Tutar", label: "Tutar" },
        { key: "ParaBirimi", label: "Para Birimi" },
        { key: "Pyp", label: "PYP Satış" },
        { key: "SatisBelgesi", label: "Satış Belgesi" },
        { key: "SatisFaturasi", label: "Faturalama Belgesi" },
        { key: "SatisMuhasebeBelgesi", label: "Satış Muhasebe Belgesi" },
        { key: "EfaturaNo", label: "E-Fatura No" },
        { key: "SatinalmaBelgesi", label: "Satınalma Belgesi" },
        { key: "SatinalmaFaturasi", label: "Satınalma Faturası" },
        { key: "SatinalmaMuhBelgesi", label: "Satınalma Muhasebe Belgesi" },
        { key: "SdStatus", label: "SD Durum" },
        { key: "SdMessage", label: "SD Mesaj" },
        { key: "MmStatus", label: "MM Durum" },
        { key: "MmMessage", label: "MM Mesaj" }
    ];

    return Controller.extend("com.demiroren.golive.zsd0015grupicifatura.controller.SalesReport", {
        formatter: Formatters,

        onInit() {
            const oSalesViewModel = new JSONModel({
                hasSearched: false,
                kpiTotal: 0,
                kpiSalesOrder: 0,
                kpiBilling: 0,
                kpiPurchaseOrder: 0
            });
            this.getView().setModel(oSalesViewModel, "salesView");

            const oRouter = this.getOwnerComponent().getRouter();
            if (oRouter && oRouter.getRoute("RouteSales")) {
                oRouter.getRoute("RouteSales").attachPatternMatched(this._onRouteMatched, this);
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
            const oSalesModel = this.getView().getModel("salesView");
            if (!oSalesModel || !oSalesModel.getProperty("/hasSearched")) {
                return;
            }
            const oTable = this.byId("salesReportTable");
            const oBinding = oTable && oTable.getBinding("items");
            if (oBinding && !oBinding.isSuspended()) {
                oBinding.refresh();
            }
        },

        onTableUpdateFinished(oEvent) {
            const oSalesModel = this.getView().getModel("salesView");
            if (!oSalesModel || !oSalesModel.getProperty("/hasSearched")) {
                return;
            }
            const iTotal = oEvent.getParameter("total") || 0;
            const oTitle = this.byId("salesTableTitle");
            if (oTitle) {
                oTitle.setText(`${this._getText("salesTableTitle")} (${iTotal})`);
            }

            const oBinding = oEvent.getSource().getBinding("items");
            const aContexts = oBinding && oBinding.getCurrentContexts ? oBinding.getCurrentContexts() : [];
            let iSalesOrder = 0;
            let iBilling = 0;
            let iPurchaseOrder = 0;

            aContexts.forEach((oCtx) => {
                const oObj = oCtx && oCtx.getObject ? oCtx.getObject() : null;
                if (!oObj) {
                    return;
                }
                if (oObj.SatisBelgesi) {
                    iSalesOrder++;
                }
                if (oObj.SatisFaturasi) {
                    iBilling++;
                }
                if (oObj.SatinalmaBelgesi) {
                    iPurchaseOrder++;
                }
            });

            oSalesModel.setProperty("/kpiTotal", iTotal);
            oSalesModel.setProperty("/kpiSalesOrder", iSalesOrder);
            oSalesModel.setProperty("/kpiBilling", iBilling);
            oSalesModel.setProperty("/kpiPurchaseOrder", iPurchaseOrder);
        },

        _buildCompletedBaseFilters() {
            return [
                new Filter("SdStatus", FilterOperator.EQ, "BAŞARILI"),
                new Filter("MmStatus", FilterOperator.EQ, "BAŞARILI")
            ];
        },

        onFilterSearch() {
            const aUserFilters = [];
            const sKaynak = this.byId("salesFilterKaynakSirket").getValue().trim();
            const sHedef = this.byId("salesFilterHedefSirket").getValue().trim();
            const oDateRange = this.byId("salesFilterKayitTarihi");
            const oDateFrom = oDateRange.getDateValue();
            const oDateTo = oDateRange.getSecondDateValue();

            if (sKaynak) {
                aUserFilters.push(new Filter("KaynakSirket", FilterOperator.EQ, sKaynak));
            }
            if (sHedef) {
                aUserFilters.push(new Filter("HedefSirket", FilterOperator.EQ, sHedef));
            }
            if (oDateFrom && oDateTo) {
                aUserFilters.push(new Filter(
                    "KayitTarihi",
                    FilterOperator.BT,
                    Formatters.formatDate(oDateFrom),
                    Formatters.formatDate(oDateTo)
                ));
            } else if (oDateFrom) {
                aUserFilters.push(new Filter("KayitTarihi", FilterOperator.EQ, Formatters.formatDate(oDateFrom)));
            }

            if (aUserFilters.length === 0) {
                MessageBox.warning(this._getText("msgSalesFilterRequired"));
                return;
            }

            const aFilters = this._buildCompletedBaseFilters().concat(aUserFilters);

            const oSalesModel = this.getView().getModel("salesView");
            oSalesModel.setProperty("/hasSearched", true);

            const oBinding = this.byId("salesReportTable").getBinding("items");
            if (oBinding) {
                oBinding.filter(aFilters);
                if (oBinding.isSuspended()) {
                    oBinding.resume();
                }
            }
        },

        onFilterReset() {
            this.byId("salesFilterKaynakSirket").setValue("");
            this.byId("salesFilterHedefSirket").setValue("");
            this.byId("salesFilterKayitTarihi").setValue("");

            const oSalesModel = this.getView().getModel("salesView");
            oSalesModel.setData({
                hasSearched: false,
                kpiTotal: 0,
                kpiSalesOrder: 0,
                kpiBilling: 0,
                kpiPurchaseOrder: 0
            });

            const oTitle = this.byId("salesTableTitle");
            if (oTitle) {
                oTitle.setText(this._getText("salesTableTitle"));
            }

            const oBinding = this.byId("salesReportTable").getBinding("items");
            if (oBinding && !oBinding.isSuspended()) {
                try {
                    oBinding.suspend();
                } catch {
                    // ignore suspend if binding cannot suspend
                }
            }
        },

        onRefreshTable() {
            const oSalesModel = this.getView().getModel("salesView");
            if (!oSalesModel || !oSalesModel.getProperty("/hasSearched")) {
                MessageToast.show(this._getText("msgSalesFilterRequired"));
                return;
            }
            const oBinding = this.byId("salesReportTable").getBinding("items");
            if (oBinding && !oBinding.isSuspended()) {
                oBinding.refresh();
                MessageToast.show(this._getText("msgSalesRefreshed"));
            }
        },

        onExportToExcel() {
            const oSalesModel = this.getView().getModel("salesView");
            if (!oSalesModel || !oSalesModel.getProperty("/hasSearched")) {
                MessageBox.warning(this._getText("msgNoExportData"));
                return;
            }
            const oTable = this.byId("salesReportTable");
            const oBinding = oTable && oTable.getBinding("items");
            if (!oBinding) {
                return;
            }
            const aContexts = oBinding.getCurrentContexts ? oBinding.getCurrentContexts() : [];
            if (!aContexts || aContexts.length === 0) {
                MessageBox.warning(this._getText("msgNoExportData"));
                return;
            }

            try {
                const aRows = aContexts.map((ctx) => ctx.getObject());
                const sDate = Formatters.formatDate(new Date());
                ExcelHelper.exportRowsToExcel(
                    aRows,
                    SALES_EXPORT_COLUMNS,
                    `SD0015_Satis_Raporu_${sDate}.xlsx`,
                    this._getText("salesReportTitle")
                );
                MessageToast.show(this._getText("msgExportCountDone", [aRows.length]));
            } catch (err) {
                MessageBox.error(err.message);
            }
        },

        onShowMessage(oEvent) {
            const oSource = oEvent.getSource();
            const sRawMsg = (oSource.data && oSource.data("rawMessage")) || oSource.getText();
            ErrorTranslator.showErrorDialog(sRawMsg, this._getText("msgDetailTitle"));
        },

        async onRowDetailPress(oEvent) {
            const oContext = this._extractContext(oEvent);
            if (!oContext) {
                return;
            }
            const oFullData = await this._loadFullRowData(oContext);
            await this._openDetailDialog(oFullData);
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

        _extractContext(oEvent) {
            const oSource = oEvent.getSource();
            if (oSource && oSource.getBindingContext) {
                const oCtx = oSource.getBindingContext();
                if (oCtx) {
                    return oCtx;
                }
            }
            const oListItem = oEvent.getParameter && oEvent.getParameter("listItem");
            return oListItem && oListItem.getBindingContext ? oListItem.getBindingContext() : null;
        },

        async _openDetailDialog(oRowData) {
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
            oDetailModel.setData(Object.assign({}, oRowData));
            this._oDetailDialog.open();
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
