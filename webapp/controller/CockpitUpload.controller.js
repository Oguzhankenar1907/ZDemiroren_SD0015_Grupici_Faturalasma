sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "com/demiroren/golive/zsd0015grupicifatura/util/ExcelHelper",
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters",
    "com/demiroren/golive/zsd0015grupicifatura/util/ErrorTranslator"
], (Controller, JSONModel, Filter, FilterOperator, MessageBox, MessageToast, BusyIndicator, ExcelHelper, Formatters, ErrorTranslator) => {
    "use strict";

    const ACTION_NAMESPACE = "com.sap.gateway.srvd.zui_sd0015_log_o4.v0001.";

    const EXPORT_COLUMNS = [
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
            this._mDescCache = new Map();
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
                fileHash: "",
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

        async _lookupVhDescription(oODataModel, sVhType, sCode) {
            const sClean = String(sCode || "").trim();
            if (!oODataModel || !sClean) {
                return "";
            }
            const sNormKey = sClean.replace(/^0+/, "").toUpperCase() || sClean.toUpperCase();
            const sCacheKey = `${sVhType}::${sNormKey}`;
            if (this._mDescCache.has(sCacheKey)) {
                return this._mDescCache.get(sCacheKey);
            }

            try {
                const oBinding = oODataModel.bindList(
                    "/ValueHelp",
                    null,
                    null,
                    [
                        new Filter("VhType", FilterOperator.EQ, sVhType),
                        new Filter("SearchText", FilterOperator.EQ, sClean)
                    ],
                    { $$ownRequest: true }
                );
                const aContexts = await oBinding.requestContexts(0, 25);
                let sFound = "";
                for (const oCtx of aContexts) {
                    const oObj = oCtx && oCtx.getObject ? oCtx.getObject() : null;
                    if (!oObj) {
                        continue;
                    }
                    const sItemCode = String(oObj.Code || "").trim();
                    const sItemNorm = sItemCode.replace(/^0+/, "").toUpperCase() || sItemCode.toUpperCase();
                    if (sItemNorm === sNormKey || sItemCode.toUpperCase() === sClean.toUpperCase()) {
                        sFound = String(oObj.Description || "").trim();
                        break;
                    }
                }
                this._mDescCache.set(sCacheKey, sFound);
                return sFound;
            } catch {
                return "";
            }
        },

        async _enrichRowDescriptions(aRows) {
            const oODataModel = this.getView().getModel();
            if (!oODataModel || !aRows || aRows.length === 0) {
                return;
            }

            const aTasks = [];
            const oSeenTasks = new Set();
            const enqueue = (sVhType, sCode) => {
                const sClean = String(sCode || "").trim();
                if (!sClean) {
                    return;
                }
                const sKey = `${sVhType}::${sClean.replace(/^0+/, "").toUpperCase() || sClean.toUpperCase()}`;
                if (oSeenTasks.has(sKey)) {
                    return;
                }
                oSeenTasks.add(sKey);
                aTasks.push(this._lookupVhDescription(oODataModel, sVhType, sClean));
            };

            aRows.forEach((oRow) => {
                enqueue("COMPANY_CODE", oRow.KaynakSirket);
                enqueue("COMPANY_CODE", oRow.HedefSirket);
                enqueue("SALES_ORG", oRow.SatisOrg);
                enqueue("DIST_CHANNEL", oRow.DagitimKanali);
                enqueue("MATERIAL", oRow.Malzeme);
            });

            await Promise.all(aTasks);

            const getCached = (sVhType, sCode) => {
                const sClean = String(sCode || "").trim();
                if (!sClean) {
                    return "";
                }
                const sKey = `${sVhType}::${sClean.replace(/^0+/, "").toUpperCase() || sClean.toUpperCase()}`;
                return this._mDescCache.get(sKey) || "";
            };

            aRows.forEach((oRow) => {
                oRow.KaynakSirketTanim = getCached("COMPANY_CODE", oRow.KaynakSirket);
                oRow.HedefSirketTanim = getCached("COMPANY_CODE", oRow.HedefSirket);
                if (!oRow.MusteriTanim) {
                    oRow.MusteriTanim = oRow.HedefSirketTanim;
                }
                oRow.SatisOrgTanim = getCached("SALES_ORG", oRow.SatisOrg);
                oRow.DagitimKanaliTanim = getCached("DIST_CHANNEL", oRow.DagitimKanali);
                oRow.SatisBelgeTuruTanim = "Grupiçi Faturalaşma";
                oRow.MalzemeTanim = getCached("MATERIAL", oRow.Malzeme);
            });
        },

        async _findProcessedDuplicateUpload(sFileHash, sIgnoreUploadId) {
            if (!sFileHash) {
                return null;
            }
            const oODataModel = this.getView().getModel();
            if (!oODataModel) {
                return null;
            }
            try {
                const oCheckBinding = oODataModel.bindList(
                    "/LogReport",
                    null,
                    null,
                    [new Filter("FileHash", FilterOperator.EQ, sFileHash)],
                    { $$ownRequest: true }
                );
                const aContexts = await oCheckBinding.requestContexts(0, 20);
                for (const oCtx of aContexts) {
                    const oObj = oCtx && oCtx.getObject ? oCtx.getObject() : null;
                    if (!oObj) {
                        continue;
                    }
                    if (sIgnoreUploadId && oObj.UploadId === sIgnoreUploadId) {
                        continue;
                    }
                    const bHasDoc = Boolean(
                        oObj.SatisBelgesi ||
                        oObj.SatisFaturasi ||
                        oObj.SatinalmaBelgesi ||
                        oObj.SdStatus === "BAŞARILI" ||
                        oObj.MmStatus === "BAŞARILI"
                    );
                    if (bHasDoc) {
                        return oObj.UploadId || "-";
                    }
                }
            } catch {
                // Backend'de FileHash alanı henüz aktifleştirilmediyse yüklemeyi kırma
                return null;
            }
            return null;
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

            oReader.onload = async (e) => {
                try {
                    const oParsed = ExcelHelper.parseV3Excel(e.target.result);
                    const sFileHash = await ExcelHelper.computeRowsFingerprint(oParsed.rows);
                    const sDuplicateUploadId = await this._findProcessedDuplicateUpload(sFileHash, "");

                    if (sDuplicateUploadId) {
                        const oUploader = this.byId("v3FileUploader");
                        if (oUploader) {
                            oUploader.clear();
                        }
                        MessageBox.error(this._getText("msgDuplicateExcelError", [sDuplicateUploadId]));
                        return;
                    }

                    // Canlı SAP ana verilerinden salt-okunur tanım alanlarını doldur
                    await this._enrichRowDescriptions(oParsed.rows);

                    const oViewModel = this.getView().getModel("uploadView");
                    const sErrorSummary = oParsed.errors.length > 0
                        ? `${this._getText("statusValidationError")} (${oParsed.errors.length}): ${oParsed.errors.slice(0, 3).join(" | ")}${oParsed.errors.length > 3 ? " ..." : ""}`
                        : "";

                    oViewModel.setData({
                        fileName: oFile.name,
                        fileHash: sFileHash,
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

        async onFinishEdit() {
            const oViewModel = this.getView().getModel("uploadView");
            const aRows = oViewModel.getProperty("/rows") || [];
            const oValidation = ExcelHelper.validateRows(aRows);
            const aErrors = oValidation.errors;

            BusyIndicator.show(0);
            try {
                // Düzenleme sonrası değişen kodların tanımlarını güncelle
                aRows.forEach((oRow) => {
                    if (!oRow._isCompleted) {
                        oRow.MusteriTanim = "";
                    }
                });
                await this._enrichRowDescriptions(aRows);
            } finally {
                BusyIndicator.hide();
            }

            oViewModel.setProperty("/rows", aRows);
            oViewModel.setProperty("/groupCount", oValidation.groupCount);
            oViewModel.setProperty("/validationErrors", aErrors);
            oViewModel.setProperty(
                "/validationSummary",
                aErrors.length > 0
                    ? `${this._getText("statusValidationError")} (${aErrors.length}): ${aErrors.slice(0, 3).join(" | ")}${aErrors.length > 3 ? " ..." : ""}`
                    : ""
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
            return ExcelHelper.validateRows(aRows).errors;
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
                oViewModel.setProperty("/rows", aRows);
                oViewModel.setProperty("/validationErrors", aErrors);
                oViewModel.setProperty("/validationSummary", aErrors.slice(0, 3).join(" | "));
                MessageBox.error(this._getText("msgFixValidationFirst"));
                return;
            }

            // İlk kayıtta güncel satır parmak izini yeniden hesapla (yeniden denemede ilk FileHash korunur)
            const sCurrentUploadId = oViewModel.getProperty("/uploadId") || "";
            const sCurrentHash = sCurrentUploadId
                ? (oViewModel.getProperty("/fileHash") || await ExcelHelper.computeRowsFingerprint(aRows))
                : await ExcelHelper.computeRowsFingerprint(aRows);
            oViewModel.setProperty("/fileHash", sCurrentHash);
            const sDuplicateUploadId = await this._findProcessedDuplicateUpload(sCurrentHash, sCurrentUploadId);
            if (sDuplicateUploadId) {
                MessageBox.error(this._getText("msgDuplicateExcelError", [sDuplicateUploadId]));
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

        _buildRowPayload(oRow, sUploadId, sFileHash) {
            const oPayload = {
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
                SatisBelgeTuru: "ZGRP",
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
            if (sFileHash) {
                oPayload.FileHash = sFileHash;
            }
            return oPayload;
        },

        async _syncEditedRowToContext(oCtx, oRow) {
            const oPayload = this._buildRowPayload(oRow, oRow.UploadId || "");
            const aEditableKeys = [
                "KaynakSirket", "SatinalmaGrubu", "HedefSirket", "SatisOrg",
                "DagitimKanali", "KayitTarihi", "Malzeme",
                "Miktar", "SatisVergiSinifi", "SatinalmaMasrafYeri", "SatinalmaPyp",
                "SatisKarMerkezi", "DefterikebirHesabi", "Tutar", "ParaBirimi", "Pyp"
            ];
            for (const sKey of aEditableKeys) {
                if (oCtx.getProperty(sKey) !== oPayload[sKey]) {
                    await oCtx.setProperty(sKey, oPayload[sKey]);
                }
            }
        },

        async _persistRowsToBackend(oODataModel, aRows, sUploadId, sFileHash) {
            const oListBinding = oODataModel.bindList("/LogReport");
            const oMetaModel = oODataModel.getMetaModel && oODataModel.getMetaModel();
            const bSupportsFileHash = Boolean(oMetaModel && oMetaModel.getObject("/LogReport/FileHash"));
            const sEffectiveHash = bSupportsFileHash ? sFileHash : "";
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
                        oCtx = oListBinding.create(this._buildRowPayload(oRow, sUploadId, sEffectiveHash));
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
                    aRows[i].KaynakSirketTanim = oObj.KaynakSirketTanim || aRows[i].KaynakSirketTanim;
                    aRows[i].HedefSirketTanim = oObj.HedefSirketTanim || aRows[i].HedefSirketTanim;
                    aRows[i].MusteriTanim = oObj.MusteriTanim || aRows[i].MusteriTanim;
                    aRows[i].SatisOrgTanim = oObj.SatisOrgTanim || aRows[i].SatisOrgTanim;
                    aRows[i].DagitimKanaliTanim = oObj.DagitimKanaliTanim || aRows[i].DagitimKanaliTanim;
                    aRows[i].SatisBelgeTuruTanim = oObj.SatisBelgeTuruTanim || aRows[i].SatisBelgeTuruTanim || "Grupiçi Faturalaşma";
                    aRows[i].MalzemeTanim = oObj.MalzemeTanim || aRows[i].MalzemeTanim;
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
                aRows[iRowIdx].KaynakSirketTanim = oRes.KaynakSirketTanim || aRows[iRowIdx].KaynakSirketTanim;
                aRows[iRowIdx].HedefSirketTanim = oRes.HedefSirketTanim || aRows[iRowIdx].HedefSirketTanim;
                aRows[iRowIdx].MusteriTanim = oRes.MusteriTanim || aRows[iRowIdx].MusteriTanim;
                aRows[iRowIdx].SatisOrgTanim = oRes.SatisOrgTanim || aRows[iRowIdx].SatisOrgTanim;
                aRows[iRowIdx].DagitimKanaliTanim = oRes.DagitimKanaliTanim || aRows[iRowIdx].DagitimKanaliTanim;
                aRows[iRowIdx].SatisBelgeTuruTanim = oRes.SatisBelgeTuruTanim || aRows[iRowIdx].SatisBelgeTuruTanim || "Grupiçi Faturalaşma";
                aRows[iRowIdx].MalzemeTanim = oRes.MalzemeTanim || aRows[iRowIdx].MalzemeTanim;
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

        async _resolveNextSequentialGrupId(oODataModel) {
            if (!oODataModel) {
                return 1;
            }
            try {
                const oBinding = oODataModel.bindList(
                    "/LogReport",
                    null,
                    null,
                    null,
                    {
                        $select: "GrupId",
                        $$ownRequest: true
                    }
                );
                const aContexts = await oBinding.requestContexts(0, 5000);
                let iMax = 0;
                aContexts.forEach((oCtx) => {
                    const sVal = oCtx && oCtx.getProperty ? String(oCtx.getProperty("GrupId") || "").trim() : "";
                    if (/^\d+$/.test(sVal)) {
                        const iNum = parseInt(sVal, 10);
                        if (iNum > iMax) {
                            iMax = iNum;
                        }
                    }
                });
                return iMax + 1;
            } catch {
                return 1;
            }
        },

        async _assignUniqueSequentialGroupIds(oODataModel, aRows) {
            let iNextId = await this._resolveNextSequentialGrupId(oODataModel);
            const oGroupMap = new Map();

            aRows.forEach((oRow) => {
                const sOrigKey = String(oRow.GrupId || "").trim();
                if (!oGroupMap.has(sOrigKey)) {
                    oGroupMap.set(sOrigKey, String(iNextId));
                    iNextId++;
                }
                oRow.GrupId = oGroupMap.get(sOrigKey);
            });
        },

        async _executeSaveAndProcess() {
            const oViewModel = this.getView().getModel("uploadView");
            const oODataModel = this.getView().getModel();
            const aRows = oViewModel.getProperty("/rows") || [];
            const bIsFirstSave = !oViewModel.getProperty("/uploadId");
            const sUploadId = oViewModel.getProperty("/uploadId") || Formatters.generateUploadId();
            // FileHash her zaman Excel'deki ham satırlarla (GrupId yeniden numaralanmadan önce) sabitlenir
            const sFileHash = oViewModel.getProperty("/fileHash") || await ExcelHelper.computeRowsFingerprint(aRows);

            oViewModel.setProperty("/isProcessing", true);
            oViewModel.setProperty("/uploadId", sUploadId);
            oViewModel.setProperty("/fileHash", sFileHash);
            BusyIndicator.show(0);

            try {
                // İlk kayıtta veritabanındaki son Grup Id'den devam ederek her gruba tekil Grup Id ata
                if (bIsFirstSave) {
                    await this._assignUniqueSequentialGroupIds(oODataModel, aRows);
                    oViewModel.setProperty("/rows", aRows);
                }

                const { oGroupContextMap, iSavedCount, iCreateErrors } =
                    await this._persistRowsToBackend(oODataModel, aRows, sUploadId, sFileHash);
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
            const oSource = oEvent.getSource();
            const sRawMsg = (oSource.data && oSource.data("rawMessage")) || oSource.getText();
            ErrorTranslator.showErrorDialog(sRawMsg, this._getText("msgDetailTitle"));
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
