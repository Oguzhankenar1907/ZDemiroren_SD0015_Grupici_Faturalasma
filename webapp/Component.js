sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/demiroren/golive/zsd0015grupicifatura/model/models",
    "com/demiroren/golive/zsd0015grupicifatura/util/ValueHelpHelper"
], (UIComponent, models, ValueHelpHelper) => {
    "use strict";

    return UIComponent.extend("com.demiroren.golive.zsd0015grupicifatura.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            UIComponent.prototype.init.apply(this, arguments);
            this.setModel(models.createDeviceModel(), "device");
            this.getRouter().initialize();
        },

        openValueHelp(oController, oEvent) {
            ValueHelpHelper.open(oController, oEvent);
        }
    });
});
