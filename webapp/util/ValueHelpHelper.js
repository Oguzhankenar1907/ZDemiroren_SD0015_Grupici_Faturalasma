sap.ui.define([
    "sap/m/SelectDialog",
    "sap/m/StandardListItem",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], (SelectDialog, StandardListItem, Filter, FilterOperator) => {
    "use strict";

    // Tüm F4 Value Help tanımları — Backend ZUI_SD0015_LOG_O4 servisinden canlı OData V4 ile beslenir
    const VH_CONFIGS = {
        CompanyCode: {
            entitySet: "/CompanyCodeVH",
            keyField: "CompanyCode",
            descField: "CompanyCodeName",
            titleKey: "vhCompanyCodeTitle"
        },
        Material: {
            entitySet: "/MaterialVH",
            keyField: "Product",
            descField: "ProductName",
            titleKey: "vhMaterialTitle"
        },
        CostCenter: {
            entitySet: "/CostCenterVH",
            keyField: "CostCenter",
            descField: "CostCenterName",
            infoField: "ControllingArea",
            titleKey: "vhCostCenterTitle"
        },
        WbsElement: {
            entitySet: "/WbsElementVH",
            keyField: "WBSElementExternalID",
            descField: "WBSDescription",
            titleKey: "vhWbsElementTitle"
        },
        GLAccount: {
            entitySet: "/GLAccountVH",
            keyField: "GLAccount",
            descField: "GLAccountName",
            infoField: "ChartOfAccounts",
            titleKey: "vhGLAccountTitle"
        },
        ProfitCenter: {
            entitySet: "/ProfitCenterVH",
            keyField: "ProfitCenter",
            descField: "ProfitCenterName",
            infoField: "ControllingArea",
            titleKey: "vhProfitCenterTitle"
        },
        PurchasingGroup: {
            entitySet: "/PurchasingGroupVH",
            keyField: "PurchasingGroup",
            descField: "PurchasingGroupName",
            titleKey: "vhPurchasingGroupTitle"
        },
        SalesOrganization: {
            entitySet: "/SalesOrgVH",
            keyField: "SalesOrganization",
            descField: "SalesOrganizationName",
            titleKey: "vhSalesOrgTitle"
        },
        DistributionChannel: {
            entitySet: "/DistChannelVH",
            keyField: "DistributionChannel",
            descField: "DistributionChannelName",
            titleKey: "vhDistChannelTitle"
        },
        SalesDocType: {
            entitySet: "/SalesDocTypeVH",
            keyField: "SalesDocumentType",
            descField: "SalesDocumentTypeName",
            titleKey: "vhSalesDocTypeTitle"
        },
        Currency: {
            entitySet: "/CurrencyVH",
            keyField: "Currency",
            descField: "CurrencyName",
            titleKey: "vhCurrencyTitle"
        },
        TaxCode: {
            entitySet: "/TaxCodeVH",
            keyField: "TaxCode",
            descField: "TaxCodeName",
            titleKey: "vhTaxCodeTitle"
        },
        PurchaseOrder: {
            entitySet: "/PurchaseOrderVH",
            keyField: "SatinalmaBelgesi",
            descField: "Malzeme",
            infoField: "HedefSirket",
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

    function buildSearchFilter(oConfig, sSearchValue) {
        const sTrimmed = String(sSearchValue || "").trim();
        if (!sTrimmed) {
            return [];
        }
        const aOrFilters = [
            new Filter(oConfig.keyField, FilterOperator.Contains, sTrimmed)
        ];
        if (oConfig.descField) {
            aOrFilters.push(new Filter(oConfig.descField, FilterOperator.Contains, sTrimmed));
        }
        return [new Filter({ filters: aOrFilters, and: false })];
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
                contentWidth: "34rem",
                search: (oSearchEvent) => {
                    const sValue = oSearchEvent.getParameter("value");
                    const oBinding = oSearchEvent.getParameter("itemsBinding");
                    if (oBinding) {
                        oBinding.filter(buildSearchFilter(oConfig, sValue));
                    }
                },
                liveChange: (oLiveEvent) => {
                    const sValue = oLiveEvent.getParameter("value");
                    const oBinding = oLiveEvent.getParameter("itemsBinding");
                    if (oBinding) {
                        oBinding.filter(buildSearchFilter(oConfig, sValue));
                    }
                },
                confirm: (oConfirmEvent) => {
                    const oSelectedItem = oConfirmEvent.getParameter("selectedItem");
                    if (oSelectedItem) {
                        const oCtx = oSelectedItem.getBindingContext();
                        const sKeyVal = oCtx ? oCtx.getProperty(oConfig.keyField) : oSelectedItem.getTitle();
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
                title: `{${oConfig.keyField}}`,
                description: oConfig.descField ? `{${oConfig.descField}}` : "",
                info: oConfig.infoField ? `{${oConfig.infoField}}` : "",
                type: "Active"
            });

            oDialog.bindAggregation("items", {
                path: oConfig.entitySet,
                template: oTemplate
            });

            const sCurrentVal = oInput.getValue ? oInput.getValue().trim() : "";
            oDialog.open(sCurrentVal);
        }
    };
});
