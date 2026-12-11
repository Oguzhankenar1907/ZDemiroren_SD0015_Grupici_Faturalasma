sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel"
], (Controller, JSONModel) => {
    "use strict";

    return Controller.extend("com.demiroren.golive.zsd0015grupicifatura.controller.App", {
        onInit() {
            const oAppViewModel = new JSONModel({
                selectedTab: "upload"
            });
            this.getView().setModel(oAppViewModel, "appView");

            const oRouter = this.getOwnerComponent().getRouter();
            if (oRouter) {
                oRouter.attachRouteMatched(this._onRouteMatched, this);
            }
        },

        _onRouteMatched(oEvent) {
            const sRouteName = oEvent.getParameter("name");
            const oAppViewModel = this.getView().getModel("appView");
            if (!oAppViewModel) {
                return;
            }

            if (sRouteName === "RouteSales") {
                oAppViewModel.setProperty("/selectedTab", "sales");
            } else if (sRouteName === "RoutePurchase") {
                oAppViewModel.setProperty("/selectedTab", "purchase");
            } else if (sRouteName === "RouteSettings") {
                oAppViewModel.setProperty("/selectedTab", "settings");
            } else {
                oAppViewModel.setProperty("/selectedTab", "upload");
            }
        },

        onTabSelect(oEvent) {
            const sKey = oEvent.getParameter("key");
            const oRouter = this.getOwnerComponent().getRouter();
            if (!oRouter) {
                return;
            }

            if (sKey === "sales") {
                oRouter.navTo("RouteSales");
            } else if (sKey === "purchase") {
                oRouter.navTo("RoutePurchase");
            } else if (sKey === "settings") {
                oRouter.navTo("RouteSettings");
            } else {
                oRouter.navTo("RouteUpload");
            }
        }
    });
});
