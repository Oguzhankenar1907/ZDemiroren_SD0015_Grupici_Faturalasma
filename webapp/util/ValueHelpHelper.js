sap.ui.define([
    "sap/m/SelectDialog",
    "sap/m/StandardListItem",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], (SelectDialog, StandardListItem, Filter, FilterOperator) => {
    "use strict";

    // Tüm F4 Value Help tanımları — Tek canlı OData V4 Custom Entity (/ValueHelp) üzerinden VhType ile beslenir
    const VH_ENTITY_SET = "/ValueHelp";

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
                        oBinding.filter(buildFilters(oConfig, sValue));
                    }
                },
                liveChange: (oLiveEvent) => {
                    const sValue = oLiveEvent.getParameter("value");
                    const oBinding = oLiveEvent.getParameter("itemsBinding");
                    if (oBinding) {
                        oBinding.filter(buildFilters(oConfig, sValue));
                    }
                },
                confirm: (oConfirmEvent) => {
                    const oSelectedItem = oConfirmEvent.getParameter("selectedItem");
                    if (oSelectedItem) {
                        const oCtx = oSelectedItem.getBindingContext();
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
