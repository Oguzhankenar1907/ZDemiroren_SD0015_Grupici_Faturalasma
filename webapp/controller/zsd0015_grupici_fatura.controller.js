/* global XLSX */
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/Fragment"
], (Controller, JSONModel, Filter, FilterOperator, MessageBox, MessageToast, BusyIndicator, Fragment) => {
    "use strict";

    const ACTION_NAMESPACE = "com.sap.gateway.srvd.zui_sd0015_log_o4.v0001.";

    return Controller.extend("com.demiroren.golive.zsd0015grupicifatura.controller.zsd0015_grupici_fatura", {

        onInit() {
            // Upload dialogu için JSON model
            const oUploadModel = new JSONModel({
                previewRows: [],
                totalRows: 0,
                valid: false,
                canSave: false
            });
            this.getView().setModel(oUploadModel, "uploadModel");
        },

        /* =========================================================== */
        /* Tablo ve Filtreleme Olayları                                */
        /* =========================================================== */

        onTableUpdateFinished(oEvent) {
            const iTotalItems = oEvent.getParameter("total");
            const oTableTitle = this.byId("tableTitle");
            if (oTableTitle) {
                oTableTitle.setText(`Grupiçi Faturalaşma Kayıtları (${iTotalItems || 0})`);
            }
        },

        onFilterSearch() {
            const aFilters = [];

            const sSiraNo = this.byId("filterSiraNo").getValue().trim();
            const sKaynakSirket = this.byId("filterKaynakSirket").getValue().trim();
            const sHedefSirket = this.byId("filterHedefSirket").getValue().trim();
            const sMasrafYeri = this.byId("filterMasrafYeri").getValue().trim();
            const sKarMerkezi = this.byId("filterKarMerkezi").getValue().trim();
            const sPyp = this.byId("filterPyp").getValue().trim();

            const oDateRange = this.byId("filterKayitTarihi");
            const oDateFrom = oDateRange.getDateValue();
            const oDateTo = oDateRange.getSecondDateValue();

            if (sSiraNo) {
                aFilters.push(new Filter("SiraNo", FilterOperator.Contains, sSiraNo));
            }
            if (sKaynakSirket) {
                aFilters.push(new Filter("KaynakSirket", FilterOperator.EQ, sKaynakSirket));
            }
            if (sHedefSirket) {
                aFilters.push(new Filter("HedefSirket", FilterOperator.EQ, sHedefSirket));
            }
            if (sMasrafYeri) {
                aFilters.push(new Filter("SatinalmaMasrafYeri", FilterOperator.Contains, sMasrafYeri));
            }
            if (sKarMerkezi) {
                aFilters.push(new Filter("SatisKarMerkezi", FilterOperator.Contains, sKarMerkezi));
            }
            if (sPyp) {
                aFilters.push(new Filter("Pyp", FilterOperator.Contains, sPyp));
            }
            if (oDateFrom && oDateTo) {
                const sFrom = this._formatDate(oDateFrom);
                const sTo = this._formatDate(oDateTo);
                aFilters.push(new Filter("KayitTarihi", FilterOperator.BT, sFrom, sTo));
            } else if (oDateFrom) {
                aFilters.push(new Filter("KayitTarihi", FilterOperator.EQ, this._formatDate(oDateFrom)));
            }

            const oBinding = this.byId("logTable").getBinding("items");
            if (oBinding) {
                oBinding.filter(aFilters);
            }
        },

        onFilterReset() {
            this.byId("filterSiraNo").setValue("");
            this.byId("filterKaynakSirket").setValue("");
            this.byId("filterHedefSirket").setValue("");
            this.byId("filterKayitTarihi").setValue("");
            this.byId("filterMasrafYeri").setValue("");
            this.byId("filterKarMerkezi").setValue("");
            this.byId("filterPyp").setValue("");

            const oBinding = this.byId("logTable").getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        },

        onRefreshTable() {
            const oBinding = this.byId("logTable").getBinding("items");
            if (oBinding) {
                oBinding.refresh();
                MessageToast.show("Veriler güncellendi.");
            }
        },

        onShowMessagePopover(oEvent) {
            const sMsg = oEvent.getSource().getText();
            MessageBox.information(sMsg, { title: "Süreç Mesajı Detayı" });
        },

        /* =========================================================== */
        /* Spektteki 4 Adet İşlem Butonunun Aksiyonları               */
        /* =========================================================== */

        onActionCreateSalesOrder() {
            this._executeAction("createSalesOrder", "Satış Siparişi ve Fatura Yaratma");
        },

        onActionCreateBillingDoc() {
            this._executeAction("createBillingDoc", "Satış Faturası Yaratma");
        },

        onActionCreatePurchaseOrder() {
            this._executeAction("createPurchaseOrder", "Satınalma Siparişi (SAS) ve Fatura Yaratma");
        },

        onActionCreateSupplierInvoice() {
            this._executeAction("createSupplierInvoice", "Satınalma Faturası Yaratma");
        },

        async _executeAction(sActionName, sTitle) {
            const oTable = this.byId("logTable");
            const aSelectedContexts = oTable.getSelectedContexts();

            if (!aSelectedContexts || aSelectedContexts.length === 0) {
                MessageBox.warning("Lütfen işlem yapılacak en az bir satır seçiniz.");
                return;
            }

            MessageBox.confirm(`Seçilen ${aSelectedContexts.length} adet kayıt için '${sTitle}' işlemi çalıştırılacaktır. Onaylıyor musunuz?`, {
                title: sTitle,
                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                emphasizedAction: MessageBox.Action.YES,
                onClose: async (sAction) => {
                    if (sAction !== MessageBox.Action.YES) {
                        return;
                    }

                    BusyIndicator.show(0);
                    let iSuccess = 0;
                    let iError = 0;
                    const oModel = this.getView().getModel();

                    try {
                        for (const oContext of aSelectedContexts) {
                            try {
                                const oActionContext = oModel.bindContext(
                                    `${ACTION_NAMESPACE}${sActionName}(...)`,
                                    oContext
                                );
                                await oActionContext.execute();
                                iSuccess++;
                            } catch (err) {
                                iError++;
                            }
                        }

                        // Tabloyu tazele
                        oTable.getBinding("items").refresh();
                        oTable.removeSelections(true);

                        if (iError === 0) {
                            MessageBox.success(`İşlem başarıyla tamamlandı. (${iSuccess} kayıt işlendi)`);
                        } else {
                            MessageBox.warning(`İşlem tamamlandı. Başarılı: ${iSuccess}, Hatalı: ${iError}. Detaylar için satırlardaki durum ve mesaj kolonlarını inceleyiniz.`);
                        }
                    } finally {
                        BusyIndicator.hide();
                    }
                }
            });
        },

        onDeleteSelected() {
            const oTable = this.byId("logTable");
            const aSelectedContexts = oTable.getSelectedContexts();

            if (!aSelectedContexts || aSelectedContexts.length === 0) {
                MessageBox.warning("Lütfen silinecek satırları seçiniz.");
                return;
            }

            MessageBox.confirm(`Seçilen ${aSelectedContexts.length} satırı veritabanından silmek istediğinize emin misiniz?`, {
                title: "Kayıtları Sil",
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: async (sAction) => {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }

                    BusyIndicator.show(0);
                    try {
                        for (const oContext of aSelectedContexts) {
                            await oContext.delete();
                        }
                        MessageToast.show("Seçilen kayıtlar başarıyla silindi.");
                        oTable.getBinding("items").refresh();
                        oTable.removeSelections(true);
                    } catch (err) {
                        MessageBox.error("Kayıtlar silinirken hata oluştu: " + err.message);
                    } finally {
                        BusyIndicator.hide();
                    }
                }
            });
        },

        /* =========================================================== */
        /* Excel Yükleme ve Önizleme                                   */
        /* =========================================================== */

        async onOpenUploadDialog() {
            if (!this._oUploadDialog) {
                this._oUploadDialog = await Fragment.load({
                    id: this.getView().getId(),
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.UploadDialog",
                    controller: this
                });
                this.getView().addDependent(this._oUploadDialog);
            }

            // Dialog modelini sıfırla
            const oUploadModel = this.getView().getModel("uploadModel");
            oUploadModel.setData({
                previewRows: [],
                totalRows: 0,
                valid: false,
                canSave: false
            });

            const oUploader = this.byId("fileUploader");
            if (oUploader) {
                oUploader.clear();
            }

            this._oUploadDialog.open();
        },

        onCloseUploadDialog() {
            if (this._oUploadDialog) {
                this._oUploadDialog.close();
            }
        },

        onFileChange(oEvent) {
            const oFile = oEvent.getParameter("files") && oEvent.getParameter("files")[0];
            if (!oFile) {
                return;
            }

            if (typeof XLSX === "undefined") {
                MessageBox.error("Excel okuma kütüphanesi (XLSX) yüklenemedi. Lütfen sayfayı yenileyiniz.");
                return;
            }

            const oReader = new FileReader();
            BusyIndicator.show(0);

            oReader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: "array" });

                    // İlk sayfayı oku
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const aRawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                    if (!aRawData || aRawData.length < 2) {
                        MessageBox.error("Seçilen Excel dosyasında veri satırı bulunamadı.");
                        BusyIndicator.hide();
                        return;
                    }

                    // Başlık satırını oku ve eşle
                    const aHeaders = aRawData[0].map(h => String(h || "").trim().toUpperCase());
                    const aParsedRows = [];

                    for (let i = 1; i < aRawData.length; i++) {
                        const aRow = aRawData[i];
                        if (!aRow || aRow.length === 0 || aRow.every(cell => cell === null || cell === undefined || cell === "")) {
                            continue; // Boş satırı atla
                        }

                        const oRowData = this._mapExcelRowToEntity(aHeaders, aRow, i);
                        aParsedRows.push(oRowData);
                    }

                    const oUploadModel = this.getView().getModel("uploadModel");
                    oUploadModel.setProperty("/previewRows", aParsedRows);
                    oUploadModel.setProperty("/totalRows", aParsedRows.length);
                    oUploadModel.setProperty("/valid", aParsedRows.length > 0);
                    oUploadModel.setProperty("/canSave", aParsedRows.length > 0);

                    MessageToast.show(`${aParsedRows.length} adet satır başarıyla okundu.`);
                } catch (err) {
                    MessageBox.error("Excel dosyası okunurken hata oluştu: " + err.message);
                } finally {
                    BusyIndicator.hide();
                }
            };

            oReader.readAsArrayBuffer(oFile);
        },

        _mapExcelRowToEntity(aHeaders, aRow, iIndex) {
            const getVal = (colNames) => {
                for (const col of colNames) {
                    const idx = aHeaders.indexOf(col.toUpperCase());
                    if (idx !== -1 && aRow[idx] !== undefined && aRow[idx] !== null) {
                        return String(aRow[idx]).trim();
                    }
                }
                return "";
            };

            let sSiraNo = getVal(["SIRA_NO", "SIRA NO", "SIRA"]);
            if (!sSiraNo) {
                sSiraNo = String(iIndex);
            }

            let sKayitTarihi = getVal(["KAYIT_TARIHI", "KAYIT TARIHI", "TARIH"]);
            if (sKayitTarihi) {
                // Excel tarih sayısı (serial) kontrolü
                if (!isNaN(sKayitTarihi) && Number(sKayitTarihi) > 30000) {
                    const oDate = new Date(Math.round((Number(sKayitTarihi) - 25569) * 86400 * 1000));
                    sKayitTarihi = this._formatDate(oDate);
                } else if (sKayitTarihi.includes(".")) {
                    const parts = sKayitTarihi.split(".");
                    if (parts.length === 3) {
                        sKayitTarihi = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
                    }
                }
            } else {
                sKayitTarihi = this._formatDate(new Date());
            }

            const sMiktar = getVal(["MIKTAR", "ORDERQUANTITY", "REQUESTEDQUANTITY"]) || "1";
            const sTutar = getVal(["TUTAR", "NETPRICEAMOUNT", "PRICE"]) || "0";

            return {
                SiraNo: sSiraNo,
                KaynakSirket: getVal(["KAYNAK_SIRKET", "KAYNAK SIRKET"]),
                KaynakUy: getVal(["KAYNAK_UY", "KAYNAK URETIM YERI", "KAYNAK ÜY"]),
                SatinalmaGrubu: getVal(["SATINALMA_GRUBU", "SATINALMA GRUBU"]),
                HedefSirket: getVal(["HEDEF_SIRKET", "HEDEF SIRKET"]),
                HedefUy: getVal(["HEDEF_UY", "HEDEF URETIM YERI", "HEDEF ÜY"]),
                SatisOrg: getVal(["SATIS_ORG", "SATIS ORGANIZASYONU", "SATIŞ ORG"]),
                DagitimKanali: getVal(["DAGITIM_KANALI", "DAGITIM KANALI", "DAĞITIM KANALI"]),
                SatisBelgeTuru: getVal(["SATIS_BELGE_TURU", "SATIS BELGE TURU", "SATIŞ BELGE TÜRÜ"]),
                KayitTarihi: sKayitTarihi,
                Malzeme: getVal(["MALZEME", "MATERIAL"]),
                Miktar: sMiktar,
                OlcuBirimi: getVal(["OLCU_BIRIMI", "BIRIM"]) || "PC",
                SatinalmaMasrafYeri: getVal(["SATINALMA_MASRAF_YERI", "MASRAF YERI", "SATINALMA MASRAF YERİ"]),
                SatisKarMerkezi: getVal(["SATIS_KAR_MERKEZI", "KAR MERKEZI", "SATIŞ KÂR MERKEZİ"]),
                DefterikebirHesabi: getVal(["DEFTERIKEBIR_HESABI", "DEFTERIKEBIR HESABI"]),
                Tutar: sTutar,
                ParaBirimi: getVal(["PARA_BIRIMI", "PARA BIRIMI", "DOVIZ"]) || "TRY",
                Pyp: getVal(["PYP", "WBS", "WBS ELEMENT"]),
                SdStatus: "",
                SdMessage: "",
                MmStatus: "",
                MmMessage: ""
            };
        },

        async onSaveExcelData() {
            const oUploadModel = this.getView().getModel("uploadModel");
            const aRows = oUploadModel.getProperty("/previewRows");

            if (!aRows || aRows.length === 0) {
                MessageBox.warning("Aktarılacak satır bulunamadı.");
                return;
            }

            BusyIndicator.show(0);
            const oModel = this.getView().getModel();
            const oListBinding = oModel.bindList("/LogReport");

            let iSuccess = 0;
            let iError = 0;

            try {
                for (const row of aRows) {
                    try {
                        const oNewContext = oListBinding.create(row);
                        await oNewContext.created();
                        iSuccess++;
                    } catch (err) {
                        iError++;
                    }
                }

                this.onCloseUploadDialog();
                this.byId("logTable").getBinding("items").refresh();

                if (iError === 0) {
                    MessageBox.success(`${iSuccess} adet kayıt başarıyla veritabanına aktarıldı!`);
                } else {
                    MessageBox.warning(`${iSuccess} satır kaydedildi, ${iError} satırda hata oluştu. (Sıra No mükerrer olabilir)`);
                }
            } finally {
                BusyIndicator.hide();
            }
        },

        /* =========================================================== */
        /* Excel Şablonunu İndirme                                    */
        /* =========================================================== */

        onDownloadTemplate() {
            if (typeof XLSX === "undefined") {
                MessageBox.error("Excel kütüphanesi yüklenemedi.");
                return;
            }

            const aHeaders = [
                "SIRA_NO", "KAYNAK_SIRKET", "KAYNAK_UY", "SATINALMA_GRUBU",
                "HEDEF_SIRKET", "HEDEF_UY", "SATIS_ORG", "DAGITIM_KANALI",
                "SATIS_BELGE_TURU", "KAYIT_TARIHI", "MALZEME", "MIKTAR",
                "SATINALMA_MASRAF_YERI", "SATIS_KAR_MERKEZI", "DEFTERIKEBIR_HESABI",
                "TUTAR", "PARA_BIRIMI", "PYP"
            ];

            const aSampleRow = [
                "1", "1000", "1000", "S01",
                "1500", "1500", "1000", "10",
                "Z001", this._formatDate(new Date()), "200020", "20",
                "TEST1500", "TEST1000", "100000",
                "100.00", "TRY", ""
            ];

            const wsData = [aHeaders, aSampleRow];
            const ws = XLSX.utils.aoa_to_sheet(wsData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Excel Şablonu");

            XLSX.writeFile(wb, "SD0015_Grupici_Faturalasma_Sablon.xlsx");
            MessageToast.show("Şablon dosyası indirildi.");
        },

        _formatDate(oDate) {
            if (!oDate) {
                return "";
            }
            const y = oDate.getFullYear();
            const m = String(oDate.getMonth() + 1).padStart(2, "0");
            const d = String(oDate.getDate()).padStart(2, "0");
            return `${y}-${m}-${d}`;
        }
    });
});