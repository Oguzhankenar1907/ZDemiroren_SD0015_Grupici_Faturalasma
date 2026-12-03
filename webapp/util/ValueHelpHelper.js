sap.ui.define([
    "sap/m/SelectDialog",
    "sap/m/StandardListItem",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel"
], (SelectDialog, StandardListItem, Filter, FilterOperator, JSONModel) => {
    "use strict";

    // Tüm F4 Value Help tanımları — Tek canlı OData V4 Custom Entity (/ValueHelp) üzerinden VhType ile beslenir
    const VH_ENTITY_SET = "/ValueHelp";

    // SAP TTX1 Satış Vergi Sınıflaması (TSKMT aktif kodları: 0..8)
    const SALES_TAX_CLASS_ITEMS = [
        { Code: "0", Description: "Vergisiz", ExtraInfo: "TTX1" },
        { Code: "1", Description: "%1", ExtraInfo: "TTX1" },
        { Code: "2", Description: "%10", ExtraInfo: "TTX1" },
        { Code: "3", Description: "%20", ExtraInfo: "TTX1" },
        { Code: "4", Description: "%20KDV 2/10 Tevkifat", ExtraInfo: "TTX1" },
        { Code: "5", Description: "%20KDV 3/10 Tevkifat", ExtraInfo: "TTX1" },
        { Code: "6", Description: "%20KDV 5/10 Tevkifat", ExtraInfo: "TTX1" },
        { Code: "7", Description: "%20KDV 7/10 Tevkifat", ExtraInfo: "TTX1" },
        { Code: "8", Description: "%20KDV 9/10 Tevkifat", ExtraInfo: "TTX1" }
    ];

    const VH_CONFIGS = {
        CompanyCode: {
            vhType: "COMPANY_CODE",
            titleKey: "vhCompanyCodeTitle"
        },
        Material: {
            vhType: "MATERIAL",
            titleKey: "vhMaterialTitle"
        },
        CostCenter: {
            vhType: "COST_CENTER",
            titleKey: "vhCostCenterTitle"
        },
        WbsElement: {
            vhType: "WBS",
            titleKey: "vhWbsElementTitle"
        },
        GLAccount: {
            vhType: "GL_ACCOUNT",
            titleKey: "vhGLAccountTitle"
        },
        ProfitCenter: {
            vhType: "PROFIT_CENTER",
            titleKey: "vhProfitCenterTitle"
        },
        PurchasingGroup: {
            vhType: "PURCH_GROUP",
            titleKey: "vhPurchasingGroupTitle"
        },
        SalesOrganization: {
            vhType: "SALES_ORG",
            titleKey: "vhSalesOrgTitle"
        },
        DistributionChannel: {
            vhType: "DIST_CHANNEL",
            titleKey: "vhDistChannelTitle"
        },
        SalesDocType: {
            vhType: "SALES_DOC_TYPE",
            titleKey: "vhSalesDocTypeTitle"
        },
        Currency: {
            vhType: "CURRENCY",
            titleKey: "vhCurrencyTitle"
        },
        TaxCode: {
            vhType: "TAX_CODE",
            titleKey: "vhTaxCodeTitle"
        },
        SalesTaxClass: {
            vhType: "SALES_TAX_CLASS",
            titleKey: "vhSalesTaxClassTitle",
            staticItems: SALES_TAX_CLASS_ITEMS
        },
        PurchaseOrder: {
            vhType: "PURCHASE_ORDER",
            titleKey: "vhPurchaseOrderTitle"
        }
    };

    function applySelectionToInput(oInput, sSelectedKey) {
        if (!oInput) {
            return;
        }
        oInput.setValue(sSelectedKey);
        const oValueBinding = oInput.getBinding("value");
        if (oValueBinding && oValueBinding.setValue) {
            oValueBinding.setValue(sSelectedKey);
        }
        if (oInput.fireLiveChange) {
            oInput.fireLiveChange({ value: sSelectedKey });
        }
        if (oInput.fireChange) {
            oInput.fireChange({ value: sSelectedKey });
        }
    }

    function buildFilters(oConfig, sSearchValue) {
        const aFilters = [
            new Filter("VhType", FilterOperator.EQ, oConfig.vhType)
        ];
        const sTrimmed = String(sSearchValue || "").trim();
        if (sTrimmed) {
            aFilters.push(new Filter("SearchText", FilterOperator.EQ, sTrimmed));
        }
        return aFilters;
    }

    function buildStaticFilters(sSearchValue) {
        const sTrimmed = String(sSearchValue || "").trim();
        if (!sTrimmed) {
            return [];
        }
        return [
            new Filter({
                filters: [
                    new Filter("Code", FilterOperator.Contains, sTrimmed),
                    new Filter("Description", FilterOperator.Contains, sTrimmed)
                ],
                and: false
            })
        ];
    }

    return {
        VH_CONFIGS,

        open(oController, oEvent) {
            const oInput = oEvent.getSource();
            const sVhType = oInput && oInput.data ? oInput.data("vhType") : "";
            const oConfig = VH_CONFIGS[sVhType];
            if (!oConfig) {
                return;
            }

            const oView = oController.getView();
            const oBundle = oController.getOwnerComponent().getModel("i18n").getResourceBundle();
            const bIsStatic = Array.isArray(oConfig.staticItems);

            const oDialog = new SelectDialog({
                title: oBundle.getText(oConfig.titleKey),
                noDataText: oBundle.getText("vhNoData"),
                growing: true,
                growingThreshold: 50,
                rememberSelections: false,
                contentWidth: "36rem",
                search: (oSearchEvent) => {
                    const sValue = oSearchEvent.getParameter("value");
                    const oBinding = oSearchEvent.getParameter("itemsBinding");
                    if (oBinding) {
                        oBinding.filter(bIsStatic ? buildStaticFilters(sValue) : buildFilters(oConfig, sValue));
                    }
                },
                liveChange: (oLiveEvent) => {
                    const sValue = oLiveEvent.getParameter("value");
                    const oBinding = oLiveEvent.getParameter("itemsBinding");
                    if (oBinding) {
                        oBinding.filter(bIsStatic ? buildStaticFilters(sValue) : buildFilters(oConfig, sValue));
                    }
                },
                confirm: (oConfirmEvent) => {
                    const oSelectedItem = oConfirmEvent.getParameter("selectedItem");
                    if (oSelectedItem) {
                        const sModelName = bIsStatic ? "staticVh" : undefined;
                        const oCtx = oSelectedItem.getBindingContext(sModelName);
                        const sKeyVal = oCtx ? oCtx.getProperty("Code") : oSelectedItem.getTitle();
                        applySelectionToInput(oInput, String(sKeyVal || ""));
                    }
                    oDialog.destroy();
                },
                cancel: () => {
                    oDialog.destroy();
                }
            });

            oView.addDependent(oDialog);

            if (bIsStatic) {
                oDialog.setModel(new JSONModel({ items: oConfig.staticItems }), "staticVh");
                const oStaticTemplate = new StandardListItem({
                    title: "{staticVh>Code}",
                    description: "{staticVh>Description}",
                    info: "{staticVh>ExtraInfo}",
                    type: "Active"
                });
                oDialog.bindAggregation("items", {
                    path: "staticVh>/items",
                    template: oStaticTemplate
                });
                oDialog.open("");
                return;
            }

            const oTemplate = new StandardListItem({
                title: "{Code}",
                description: "{Description}",
                info: "{ExtraInfo}",
                type: "Active"
            });

            const sCurrentVal = oInput.getValue ? oInput.getValue().trim() : "";

            oDialog.bindAggregation("items", {
                path: VH_ENTITY_SET,
                filters: buildFilters(oConfig, sCurrentVal),
                template: oTemplate
            });

            oDialog.open(sCurrentVal);
        }
    };
});
