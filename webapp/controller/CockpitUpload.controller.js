sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "com/demiroren/golive/zsd0015grupicifatura/util/ExcelHelper",
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters"
], (Controller, JSONModel, MessageBox, MessageToast, BusyIndicator, ExcelHelper, Formatters) => {
    "use strict";

    const ACTION_NAMESPACE = "com.sap.gateway.srvd.zui_sd0015_log_o4.v0001.";

    const EXPORT_COLUMNS = [
        { key: "GrupId", label: "Grup Id" },
        { key: "KalemNo", label: "Kalem No" },
        { key: "KaynakSirket", label: "Kaynak Şirket" },
        { key: "Tedarikci", label: "Tedarikçi" },
        { key: "SatinalmaGrubu", label: "Satınalma Grubu" },
        { key: "HedefSirket", label: "Hedef Şirket" },
        { key: "Musteri", label: "Müşteri" },
        { key: "SatisOrg", label: "Satış Org" },
        { key: "DagitimKanali", label: "Dağıtım Kanalı" },
        { key: "SatisBelgeTuru", label: "Satış Belge Türü" },
        { key: "KayitTarihi", label: "Kayıt Tarihi" },
        { key: "Malzeme", label: "Malzeme" },
        { key: "Miktar", label: "Miktar" },
        { key: "SatisVergiSinifi", label: "Satış Vergi Sınıfı" },
        { key: "SatinalmaMasrafYeri", label: "Satınalma Masraf Yeri" },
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
        { key: "SdStatus", label: "SD Durum" },
        { key: "SdMessage", label: "SD Mesaj" },
        { key: "MmStatus", label: "MM Durum" },
        { key: "MmMessage", label: "MM Mesaj" }
    ];

    return Controller.extend("com.demiroren.golive.zsd0015grupicifatura.controller.CockpitUpload", {
        formatter: Formatters,

        onInit() {
            const oModel = new JSONModel(this._createInitialState());
            this.getView().setModel(oModel, "uploadView");
            this._aEditBackup = null;
            this._mSavedContexts = new Map();
        },

        _getText(sKey, aArgs) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText(sKey, aArgs);
        },

        onValueHelpRequest(oEvent) {
            this.getOwnerComponent().openValueHelp(this, oEvent);
        },

        _createInitialState() {
            return {
                fileName: "",
                uploadId: "",
                rows: [],
                totalRows: 0,
                groupCount: 0,
                validationErrors: [],
                validationSummary: "",
                editMode: false,
                isProcessing: false,
                hasProcessed: false,
                canSave: false
            };
        },

        /* =========================================================== */
        /* Excel Şablon İndirme & Dosya Yükleme                        */
        /* =========================================================== */

        onDownloadTemplate() {
            try {
                ExcelHelper.downloadV3Template();
                MessageToast.show(this._getText("msgTemplateDownloaded"));
            } catch (err) {
                MessageBox.error(err.message);
            }
        },

        onFileChange(oEvent) {
            const oFile = oEvent.getParameter("files") && oEvent.getParameter("files")[0];
            if (!oFile) {
                return;
            }

            const oReader = new FileReader();
            BusyIndicator.show(0);

            oReader.onload = (e) => {
                try {
                    const oParsed = ExcelHelper.parseV3Excel(e.target.result);
                    const oViewModel = this.getView().getModel("uploadView");
                    const sErrorSummary = oParsed.errors.length > 0
                        ? `${this._getText("statusValidationError")} (${oParsed.errors.length}): ${oParsed.errors.slice(0, 3).join(" | ")}${oParsed.errors.length > 3 ? " ..." : ""}`
                        : "";

                    oViewModel.setData({
                        fileName: oFile.name,
                        uploadId: "",
                        rows: oParsed.rows,
                        totalRows: oParsed.rows.length,
                        groupCount: oParsed.groupCount,
                        validationErrors: oParsed.errors,
                        validationSummary: sErrorSummary,
                        editMode: false,
                        isProcessing: false,
                        hasProcessed: false,
                        canSave: oParsed.rows.length > 0 && oParsed.errors.length === 0
                    });

                    this._aEditBackup = null;
                    this._mSavedContexts = new Map();

                    if (oParsed.errors.length > 0) {
                        MessageBox.warning(this._getText("msgUploadValidationWarn", [oParsed.errors.length]));
                    } else {
                        MessageToast.show(this._getText("msgUploadSuccess", [oParsed.rows.length, oParsed.groupCount]));
                    }
                } catch (err) {
                    MessageBox.error(this._getText("msgFileReadError", [err.message]));
                } finally {
                    BusyIndicator.hide();
                }
            };

            oReader.onerror = () => {
                BusyIndicator.hide();
                MessageBox.error(this._getText("msgFileLoadError"));
            };

            oReader.readAsArrayBuffer(oFile);
        },

        /* =========================================================== */
        /* Düzenle Modu (GrupId & KalemNo Kilitli)                     */
        /* =========================================================== */

        onStartEdit() {
            const oViewModel = this.getView().getModel("uploadView");
            const aRows = oViewModel.getProperty("/rows") || [];
            this._aEditBackup = JSON.parse(JSON.stringify(aRows));
            oViewModel.setProperty("/editMode", true);
        },

        onFinishEdit() {
            const oViewModel = this.getView().getModel("uploadView");
            const aRows = oViewModel.getProperty("/rows") || [];
            const aErrors = this._validateRows(aRows);

            oViewModel.setProperty("/validationErrors", aErrors);
            oViewModel.setProperty(
                "/validationSummary",
                aErrors.length > 0 ? `Doğrulama hataları: ${aErrors.slice(0, 3).join(" | ")}` : ""
            );
            oViewModel.setProperty("/canSave", aRows.length > 0 && aErrors.length === 0);
            oViewModel.setProperty("/editMode", false);
            this._aEditBackup = null;

            MessageToast.show(this._getText("msgEditApplied"));
        },

        onCancelEdit() {
            const oViewModel = this.getView().getModel("uploadView");
            if (this._aEditBackup) {
                oViewModel.setProperty("/rows", this._aEditBackup);
                this._aEditBackup = null;
            }
            oViewModel.setProperty("/editMode", false);
            MessageToast.show(this._getText("msgEditCancelled"));
        },

        _validateRows(aRows) {
            const aErrors = [];
            aRows.forEach((oRow, iIdx) => {
                if (oRow._isCompleted) {
                    return;
                }
                const iRowNo = iIdx + 1;
                if (!oRow.GrupId || !oRow.KalemNo) {
                    aErrors.push(`Satır ${iRowNo}: Grup Id ve Kalem No zorunludur.`);
                }
                if (!oRow.KaynakSirket || !oRow.HedefSirket) {
                    aErrors.push(`Satır ${iRowNo}: Kaynak ve Hedef Şirket zorunludur.`);
                }
                if (!oRow.Malzeme) {
                    aErrors.push(`Satır ${iRowNo}: Malzeme zorunludur.`);
                }
                const nMiktar = Number(oRow.Miktar);
                if (isNaN(nMiktar) || nMiktar <= 0) {
                    aErrors.push(`Satır ${iRowNo}: Miktar 0'dan büyük geçerli bir sayı olmalıdır.`);
                }
                const nTutar = Number(oRow.Tutar);
                if (isNaN(nTutar) || nTutar < 0) {
                    aErrors.push(`Satır ${iRowNo}: Tutar geçerli bir sayı olmalıdır.`);
                }
            });
            return aErrors;
        },

        /* =========================================================== */
        /* Kaydet ve Belge Zincirini Başlat                            */
        /* =========================================================== */

        async onSaveAndProcess() {
            const oViewModel = this.getView().getModel("uploadView");
            const aRows = oViewModel.getProperty("/rows") || [];

            if (aRows.length === 0) {
                MessageBox.warning(this._getText("msgNoSaveRows"));
                return;
            }

            const aErrors = this._validateRows(aRows);
            if (aErrors.length > 0) {
                oViewModel.setProperty("/validationErrors", aErrors);
                oViewModel.setProperty("/validationSummary", aErrors.slice(0, 3).join(" | "));
                MessageBox.error(this._getText("msgFixValidationFirst"));
                return;
            }

            const aPendingRows = aRows.filter((r) => !r._isCompleted);
            const oPendingGroups = new Set(aPendingRows.map((r) => r.GrupId));

            let oConfirmModel = this.getView().getModel("confirmModel");
            if (!oConfirmModel) {
                oConfirmModel = new JSONModel();
                this.getView().setModel(oConfirmModel, "confirmModel");
            }
            oConfirmModel.setData({
                fileName: oViewModel.getProperty("/fileName") || "Excel Verisi",
                pendingRows: aPendingRows.length,
                pendingGroups: oPendingGroups.size
            });

            if (!this._pConfirmDialog) {
                this._pConfirmDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.ConfirmProcessDialog"
                });
            }
            this._oConfirmDialog = await this._pConfirmDialog;
            this._oConfirmDialog.open();
        },

        onConfirmProcessStart() {
            if (this._oConfirmDialog) {
                this._oConfirmDialog.close();
            }
            this._executeSaveAndProcess();
        },

        onCancelConfirmProcess() {
            if (this._oConfirmDialog) {
                this._oConfirmDialog.close();
            }
        },

        _buildRowPayload(oRow, sUploadId) {
            return {
                UploadId: sUploadId,
                GrupId: String(oRow.GrupId),
                KalemNo: String(oRow.KalemNo),
                KaynakSirket: oRow.KaynakSirket || "",
                KaynakUy: oRow.KaynakUy || "",
                SatinalmaGrubu: oRow.SatinalmaGrubu || "",
                HedefSirket: oRow.HedefSirket || "",
                HedefUy: oRow.HedefUy || "",
                SatisOrg: oRow.SatisOrg || "",
                DagitimKanali: oRow.DagitimKanali || "",
                SatisBelgeTuru: oRow.SatisBelgeTuru || "",
                KayitTarihi: oRow.KayitTarihi || null,
                Malzeme: oRow.Malzeme || "",
                Miktar: String(oRow.Miktar || "1"),
                SatisVergiSinifi: oRow.SatisVergiSinifi || "",
                SatinalmaMasrafYeri: oRow.SatinalmaMasrafYeri || "",
                SatinalmaPyp: oRow.SatinalmaPyp || "",
                SatisKarMerkezi: oRow.SatisKarMerkezi || "",
                DefterikebirHesabi: oRow.DefterikebirHesabi || "",
                Tutar: String(oRow.Tutar || "0"),
                ParaBirimi: oRow.ParaBirimi || "TRY",
                Pyp: oRow.Pyp || ""
            };
        },

        async _syncEditedRowToContext(oCtx, oRow) {
            const oPayload = this._buildRowPayload(oRow, oRow.UploadId || "");
            const aEditableKeys = [
                "KaynakSirket", "SatinalmaGrubu", "HedefSirket", "SatisOrg",
                "DagitimKanali", "SatisBelgeTuru", "KayitTarihi", "Malzeme",
                "Miktar", "SatisVergiSinifi", "SatinalmaMasrafYeri", "SatinalmaPyp",
                "SatisKarMerkezi", "DefterikebirHesabi", "Tutar", "ParaBirimi", "Pyp"
            ];
            for (const sKey of aEditableKeys) {
                if (oCtx.getProperty(sKey) !== oPayload[sKey]) {
                    await oCtx.setProperty(sKey, oPayload[sKey]);
                }
            }
        },

        async _persistRowsToBackend(oODataModel, aRows, sUploadId) {
            const oListBinding = oODataModel.bindList("/LogReport");
            const oGroupContextMap = new Map();
            let iSavedCount = 0;
            let iCreateErrors = 0;

            for (let i = 0; i < aRows.length; i++) {
                const oRow = aRows[i];
                if (oRow._isCompleted) {
                    continue;
                }
                try {
                    let oCtx = this._mSavedContexts.get(i);
                    if (!oCtx) {
                        oCtx = oListBinding.create(this._buildRowPayload(oRow, sUploadId));
                        await oCtx.created();
                        this._mSavedContexts.set(i, oCtx);
                    } else {
                        await this._syncEditedRowToContext(oCtx, oRow);
                    }
                    const oObj = oCtx.getObject() || {};
                    aRows[i].LogUuid = oObj.LogUuid || aRows[i].LogUuid;
                    aRows[i].UploadId = oObj.UploadId || sUploadId;
                    aRows[i].Tedarikci = oObj.Tedarikci || aRows[i].Tedarikci;
                    aRows[i].Musteri = oObj.Musteri || aRows[i].Musteri;
                    aRows[i].SdStatus = "İŞLENİYOR";
                    aRows[i].MmStatus = "İŞLENİYOR";
                    iSavedCount++;

                    if (!oGroupContextMap.has(oRow.GrupId)) {
                        oGroupContextMap.set(oRow.GrupId, { context: oCtx, rowIndices: [] });
                    }
                    oGroupContextMap.get(oRow.GrupId).rowIndices.push(i);
                } catch (createErr) {
                    iCreateErrors++;
                    aRows[i].SdStatus = "HATA";
                    aRows[i].SdMessage = createErr.message || "Kayıt oluşturulamadı.";
                    aRows[i].MmStatus = "HATA";
                    aRows[i].MmMessage = "Kayıt oluşturulamadığı için işlenmedi.";
                }
            }

            return { oGroupContextMap, iSavedCount, iCreateErrors };
        },

        _applyGroupResult(aRows, aRowIndices, oRes) {
            const bCompleted = oRes.SdStatus === "BAŞARILI" && oRes.MmStatus === "BAŞARILI";
            aRowIndices.forEach((iRowIdx) => {
                aRows[iRowIdx].Tedarikci = oRes.Tedarikci || aRows[iRowIdx].Tedarikci;
                aRows[iRowIdx].Musteri = oRes.Musteri || aRows[iRowIdx].Musteri;
                aRows[iRowIdx].SatisBelgesi = oRes.SatisBelgesi || aRows[iRowIdx].SatisBelgesi;
                aRows[iRowIdx].SatisFaturasi = oRes.SatisFaturasi || aRows[iRowIdx].SatisFaturasi;
                aRows[iRowIdx].SatisMuhasebeBelgesi = oRes.SatisMuhasebeBelgesi || aRows[iRowIdx].SatisMuhasebeBelgesi;
                aRows[iRowIdx].EfaturaNo = oRes.EfaturaNo || aRows[iRowIdx].EfaturaNo;
                aRows[iRowIdx].SatinalmaBelgesi = oRes.SatinalmaBelgesi || aRows[iRowIdx].SatinalmaBelgesi;
                aRows[iRowIdx].SdStatus = oRes.SdStatus || "HATA";
                aRows[iRowIdx].SdMessage = oRes.SdMessage || "";
                aRows[iRowIdx].MmStatus = oRes.MmStatus || "HATA";
                aRows[iRowIdx].MmMessage = oRes.MmMessage || "";
                aRows[iRowIdx]._isCompleted = bCompleted;
            });
        },

        async _triggerGroupActions(oODataModel, aRows, oGroupContextMap) {
            let iSuccessGroups = 0;
            let iErrorGroups = 0;

            for (const [, oGroupEntry] of oGroupContextMap.entries()) {
                try {
                    const oActionCtx = oODataModel.bindContext(
                        `${ACTION_NAMESPACE}processGroupFlow(...)`,
                        oGroupEntry.context
                    );
                    await oActionCtx.execute();

                    const oBoundCtx = oActionCtx.getBoundContext();
                    const oRes = oBoundCtx ? oBoundCtx.getObject() : {};
                    if (oRes.SdStatus === "BAŞARILI" && oRes.MmStatus === "BAŞARILI") {
                        iSuccessGroups++;
                    } else {
                        iErrorGroups++;
                    }
                    this._applyGroupResult(aRows, oGroupEntry.rowIndices, oRes);
                } catch (actionErr) {
                    iErrorGroups++;
                    const sErrMsg = actionErr.message || "Backend aksiyon hatası";
                    this._applyGroupResult(aRows, oGroupEntry.rowIndices, {
                        SdStatus: "HATA",
                        SdMessage: sErrMsg,
                        MmStatus: "HATA",
                        MmMessage: sErrMsg
                    });
                }
            }

            return { iSuccessGroups, iErrorGroups };
        },

        async _executeSaveAndProcess() {
            const oViewModel = this.getView().getModel("uploadView");
            const oODataModel = this.getView().getModel();
            const aRows = oViewModel.getProperty("/rows") || [];
            const sUploadId = oViewModel.getProperty("/uploadId") || Formatters.generateUploadId();

            oViewModel.setProperty("/isProcessing", true);
            oViewModel.setProperty("/uploadId", sUploadId);
            BusyIndicator.show(0);

            try {
                const { oGroupContextMap, iSavedCount, iCreateErrors } =
                    await this._persistRowsToBackend(oODataModel, aRows, sUploadId);
                oViewModel.setProperty("/rows", aRows);

                const { iSuccessGroups, iErrorGroups } =
                    await this._triggerGroupActions(oODataModel, aRows, oGroupContextMap);

                const bAllCompleted = aRows.length > 0 && aRows.every((r) => r._isCompleted);
                oViewModel.setProperty("/rows", aRows);
                oViewModel.setProperty("/hasProcessed", bAllCompleted);
                oViewModel.setProperty("/canSave", !bAllCompleted);

                await this._openProcessResultDialog({
                    fileName: oViewModel.getProperty("/fileName") || "Excel Verisi",
                    savedRows: iSavedCount,
                    successGroups: iSuccessGroups,
                    errorGroups: iErrorGroups,
                    createErrors: iCreateErrors,
                    allSuccess: iCreateErrors === 0 && iErrorGroups === 0
                });
            } finally {
                oViewModel.setProperty("/isProcessing", false);
                BusyIndicator.hide();
            }
        },

        async _openProcessResultDialog(oSummary) {
            let oResultModel = this.getView().getModel("resultModel");
            if (!oResultModel) {
                oResultModel = new JSONModel();
                this.getView().setModel(oResultModel, "resultModel");
            }
            oResultModel.setData(oSummary);

            if (!this._pResultDialog) {
                this._pResultDialog = this.loadFragment({
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.ProcessResultDialog"
                });
            }
            this._oResultDialog = await this._pResultDialog;
            this._oResultDialog.open();
        },

        onCloseResultDialog() {
            if (this._oResultDialog) {
                this._oResultDialog.close();
            }
        },

        /* =========================================================== */
        /* Yardımcı İşlemler                                           */
        /* =========================================================== */

        onShowMessage(oEvent) {
            const sMsg = oEvent.getSource().getText();
            if (!sMsg || sMsg.trim().toUpperCase() === "BAŞARILI") {
                return;
            }
            MessageBox.information(sMsg, { title: this._getText("msgDetailTitle") });
        },

        onExportList() {
            const aRows = this.getView().getModel("uploadView").getProperty("/rows") || [];
            if (aRows.length === 0) {
                MessageBox.warning(this._getText("msgNoExportData"));
                return;
            }
            try {
                const sDate = Formatters.formatDate(new Date());
                ExcelHelper.exportRowsToExcel(
                    aRows,
                    EXPORT_COLUMNS,
                    `SD0015_Yukleme_Sonucu_${sDate}.xlsx`,
                    "Yükleme Sonucu"
                );
                MessageToast.show(this._getText("msgExportUploadDone"));
            } catch (err) {
                MessageBox.error(err.message);
            }
        },

        onClearList() {
            const oViewModel = this.getView().getModel("uploadView");
            oViewModel.setData(this._createInitialState());
            this._aEditBackup = null;
            this._mSavedContexts = new Map();

            const oUploader = this.byId("v3FileUploader");
            if (oUploader) {
                oUploader.clear();
            }
            MessageToast.show(this._getText("msgListCleared"));
        }
    });
});
