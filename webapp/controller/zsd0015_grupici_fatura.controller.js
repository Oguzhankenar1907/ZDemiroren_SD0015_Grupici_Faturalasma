/* global XLSX */
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/Fragment"
], (Controller, JSONModel, Filter, FilterOperator, Sorter, MessageBox, MessageToast, BusyIndicator, Fragment) => {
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
        /* Biçimlendiriciler (Formatters)                              */
        /* =========================================================== */

        formatMessageVisible(sStatus, sMessage) {
            if (!sMessage) {
                return false;
            }
            const sTrimmed = String(sMessage).trim().toUpperCase();
            if (sTrimmed === "BAŞARILI" || sTrimmed === "SUCCESS" || sStatus === "BAŞARILI") {
                return false;
            }
            return true;
        },

        /* =========================================================== */
        /* Tablo ve Filtreleme Olayları                                */
        /* =========================================================== */

        onTableUpdateFinished(oEvent) {
            const iTotalItems = oEvent.getParameter("total");
            const oTableTitle = this.byId("tableTitle");
            if (oTableTitle) {
                oTableTitle.setText(`Kayıtlar (${iTotalItems || 0})`);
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
                aFilters.push(new Filter("SatinalmaPyp", FilterOperator.Contains, sMasrafYeri));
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
            if (!sMsg || sMsg.trim().toUpperCase() === "BAŞARILI") {
                return;
            }
            MessageBox.information(sMsg, { title: "Hata Mesajı Detayı" });
        },

        /* =========================================================== */
        /* Spektteki 4 Adet İşlem Butonunun Aksiyonları               */
        /* =========================================================== */

        onActionCreateSalesOrder() {
            this._executeAction("createSalesOrder", "Satış Siparişi Yaratma");
        },

        onActionCreateBillingDoc() {
            this._executeAction("createBillingDoc", "Satış Faturası Yaratma");
        },

        onActionCreatePurchaseOrder() {
            this._executeAction("createPurchaseOrder", "Satınalma Siparişi (SAS) Yaratma");
        },

        onActionCreateSupplierInvoice() {
            this._executeAction("createSupplierInvoice", "Satınalma Faturası Yaratma");
        },

        async _executeAction(sActionName, sTitle) {
            const oTable = this.byId("logTable");
            const aSelectedContexts = oTable.getSelectedContexts();

            if (!aSelectedContexts || aSelectedContexts.length === 0) {
                MessageBox.warning("Lütfen işlem yapılacak bir satır seçiniz.");
                return;
            }

            const oContext = aSelectedContexts[0];
            const sSiraNo = oContext.getProperty("SiraNo") || "";

            // --- İş Kuralları ve Çapraz Süreç (SD vs MM) Kontrolleri ---
            if (sActionName === "createSalesOrder") {
                // 1. MM Kontrolü: Bu kayıt için daha önce Satınalma yapılmış mı?
                if (oContext.getProperty("SatinalmaBelgesi") || oContext.getProperty("SatinalmaFaturasi")) {
                    MessageBox.warning(`Seçilen kayıt için Satınalma (SAS) süreci başlatılmıştır (SAS: ${oContext.getProperty("SatinalmaBelgesi") || "-"}). Bir sipariş hem Satış hem Satınalma olamaz.`);
                    return;
                }
                // 2. Mükerrer Satış Siparişi Kontrolü
                if (oContext.getProperty("SatisBelgesi")) {
                    MessageBox.warning(`Bu kayıt için Satış Siparişi zaten oluşturulmuştur (Sipariş: ${oContext.getProperty("SatisBelgesi")}). Tekrar sipariş oluşturulamaz.`);
                    return;
                }
            } else if (sActionName === "createBillingDoc") {
                // 1. MM Kontrolü
                if (oContext.getProperty("SatinalmaBelgesi") || oContext.getProperty("SatinalmaFaturasi")) {
                    MessageBox.warning(`Bu kayıt Satınalma (SAS) sürecine aittir. Satış Faturası kesilemez.`);
                    return;
                }
                // 2. Sipariş Kontrolü
                if (!oContext.getProperty("SatisBelgesi")) {
                    MessageBox.warning(`Fatura oluşturabilmek için önce Satış Siparişi yaratılmalıdır.`);
                    return;
                }
                if (oContext.getProperty("SatisFaturasi") && oContext.getProperty("SatisMuhasebeBelgesi")) {
                    MessageBox.warning(`Bu kayıt için Satış Faturası ve Muhasebe Belgesi zaten tamamlanmıştır (Fatura: ${oContext.getProperty("SatisFaturasi")}, Muhasebe: ${oContext.getProperty("SatisMuhasebeBelgesi")}).`);
                    return;
                }
            } else if (sActionName === "createPurchaseOrder") {
                // 1. SD Kontrolü
                if (oContext.getProperty("SatisBelgesi") || oContext.getProperty("SatisFaturasi")) {
                    MessageBox.warning(`Seçilen kayıt için Satış süreci başlatılmıştır (Satış Belgesi: ${oContext.getProperty("SatisBelgesi") || "-"}). Bir sipariş hem Satış hem Satınalma olamaz.`);
                    return;
                }
                // 2. Mükerrer SAS Kontrolü
                if (oContext.getProperty("SatinalmaBelgesi")) {
                    MessageBox.warning(`Bu kayıt için Satınalma Siparişi (SAS) zaten oluşturulmuştur (SAS: ${oContext.getProperty("SatinalmaBelgesi")}). Tekrar SAS oluşturulamaz.`);
                    return;
                }
            } else if (sActionName === "createSupplierInvoice") {
                // 1. SD Kontrolü
                if (oContext.getProperty("SatisBelgesi") || oContext.getProperty("SatisFaturasi")) {
                    MessageBox.warning(`Bu kayıt Satış sürecine aittir. Satınalma Faturası kesilemez.`);
                    return;
                }
                // 2. Mükerrer Fatura Kontrolü (SAS yoksa backend önce SAS ardından Fatura yaratır)
                if (oContext.getProperty("SatinalmaFaturasi")) {
                    MessageBox.warning(`Bu kayıt için Satınalma Faturası zaten kesilmiştir (Fatura: ${oContext.getProperty("SatinalmaFaturasi")}).`);
                    return;
                }
            }

            let sConfirmMsg = `Sıra No ${sSiraNo} kaydı için '${sTitle}' işlemi çalıştırılacaktır. Onaylıyor musunuz?`;
            if (sActionName === "createSupplierInvoice" && !oContext.getProperty("SatinalmaBelgesi")) {
                sConfirmMsg = `Sıra No ${sSiraNo} kaydı için SAS henüz oluşturulmamış. Önce Satınalma Siparişi (SAS), ardından Satınalma Faturası yaratılacaktır. Onaylıyor musunuz?`;
            }

            MessageBox.confirm(sConfirmMsg, {
                title: sTitle,
                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                emphasizedAction: MessageBox.Action.YES,
                onClose: async (sAction) => {
                    if (sAction !== MessageBox.Action.YES) {
                        return;
                    }

                    BusyIndicator.show(0);
                    const oModel = this.getView().getModel();

                    try {
                        const oActionContext = oModel.bindContext(
                            `${ACTION_NAMESPACE}${sActionName}(...)`,
                            oContext
                        );
                        await oActionContext.execute();

                        const oActionResult = oActionContext.getBoundContext() ? oActionContext.getBoundContext().getObject() : null;
                        const bIsSd = sActionName.toLowerCase().includes("sales") || sActionName.toLowerCase().includes("billing");
                        const sStatus = oActionResult ? (bIsSd ? oActionResult.SdStatus : oActionResult.MmStatus) : null;
                        const sMsg = oActionResult ? (bIsSd ? oActionResult.SdMessage : oActionResult.MmMessage) : "";

                        // Tabloyu tazele
                        oTable.getBinding("items").refresh();
                        oTable.removeSelections(true);

                        if (sStatus === "BAŞARILI") {
                            MessageBox.success(`İşlem başarıyla tamamlandı.`);
                        } else {
                            MessageBox.error(`İşlem sırasında hata oluştu:\n\n${sMsg || "Bilinmeyen hata"}`);
                        }
                    } catch (err) {
                        MessageBox.error("İşlem sırasında hata oluştu: " + err.message);
                    } finally {
                        BusyIndicator.hide();
                    }
                }
            });
        },

        /* =========================================================== */
        /* Rapor Dışa Aktarma (Excel Export)                           */
        /* =========================================================== */

        onExportToExcel() {
            if (typeof XLSX === "undefined") {
                MessageBox.error("Excel kütüphanesi yüklenemedi.");
                return;
            }

            const oTable = this.byId("logTable");
            const aSelectedContexts = oTable.getSelectedContexts();

            if (!aSelectedContexts || aSelectedContexts.length === 0) {
                MessageBox.warning("Lütfen Excel'e aktarmak için bir satır seçiniz.");
                return;
            }

            const aHeaders = [
                "Sıra No", "Kaynak Şirket", "Kaynak ÜY", "Satınalma Grubu",
                "Hedef Şirket", "Hedef ÜY", "Satış Org", "Dağıtım Kanalı",
                "Satış Belge Türü", "Kayıt Tarihi", "Malzeme", "Miktar",
                "Satınalma PYP", "Satış Kâr Merkezi",
                "Defterikebir Hesabı", "Tutar", "Para Birimi", "PYP",
                "Satış Belgesi", "Satış Faturası", "Satış Muhasebe Belgesi",
                "SD Durumu", "SD Mesajı",
                "Satınalma Belgesi", "Satınalma Faturası", "MM Durumu", "MM Mesajı"
            ];

            const aExportRows = [aHeaders];

            for (const ctx of aSelectedContexts) {
                if (!ctx) continue;

                aExportRows.push([
                    ctx.getProperty("SiraNo") || "",
                    ctx.getProperty("KaynakSirket") || "",
                    ctx.getProperty("KaynakUy") || "",
                    ctx.getProperty("SatinalmaGrubu") || "",
                    ctx.getProperty("HedefSirket") || "",
                    ctx.getProperty("HedefUy") || "",
                    ctx.getProperty("SatisOrg") || "",
                    ctx.getProperty("DagitimKanali") || "",
                    ctx.getProperty("SatisBelgeTuru") || "",
                    ctx.getProperty("KayitTarihi") || "",
                    ctx.getProperty("Malzeme") || "",
                    ctx.getProperty("Miktar") || "",
                    ctx.getProperty("SatinalmaPyp") || ctx.getProperty("SatinalmaMasrafYeri") || "",
                    ctx.getProperty("SatisKarMerkezi") || "",
                    ctx.getProperty("DefterikebirHesabi") || "",
                    ctx.getProperty("Tutar") || "",
                    ctx.getProperty("ParaBirimi") || "",
                    ctx.getProperty("Pyp") || "",
                    ctx.getProperty("SatisBelgesi") || "",
                    ctx.getProperty("SatisFaturasi") || "",
                    ctx.getProperty("SatisMuhasebeBelgesi") || "",
                    ctx.getProperty("SdStatus") || "",
                    ctx.getProperty("SdMessage") || "",
                    ctx.getProperty("SatinalmaBelgesi") || "",
                    ctx.getProperty("SatinalmaFaturasi") || "",
                    ctx.getProperty("MmStatus") || "",
                    ctx.getProperty("MmMessage") || ""
                ]);
            }

            const ws = XLSX.utils.aoa_to_sheet(aExportRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Rapor");

            const sDate = this._formatDate(new Date());
            const sSiraNo = aSelectedContexts[0].getProperty("SiraNo") || "Kayit";
            XLSX.writeFile(wb, `SD0015_Grupici_Faturalasma_SiraNo_${sSiraNo}_${sDate}.xlsx`);
            MessageToast.show("Seçilen kayıt Excel olarak başarıyla indirildi.");
        },

        onDeleteSelected() {
            const oTable = this.byId("logTable");
            const aSelectedContexts = oTable.getSelectedContexts();

            if (!aSelectedContexts || aSelectedContexts.length === 0) {
                MessageBox.warning("Lütfen silinecek bir satır seçiniz.");
                return;
            }

            const oContext = aSelectedContexts[0];
            const sSiraNo = oContext.getProperty("SiraNo") || "";

            MessageBox.confirm(`Sıra No ${sSiraNo} kaydını veritabanından silmek istediğinize emin misiniz?`, {
                title: "Kaydı Sil",
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: async (sAction) => {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }

                    BusyIndicator.show(0);
                    try {
                        await oContext.delete();
                        MessageToast.show("Kayıt başarıyla silindi.");
                        oTable.getBinding("items").refresh();
                        oTable.removeSelections(true);
                    } catch (err) {
                        MessageBox.error("Kayıt silinirken hata oluştu: " + err.message);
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

        /* =========================================================== */
        /* Satır Detay Pop-Up'ı                                        */
        /* =========================================================== */

        async onRowDetailPress(oEvent) {
            let oContext = null;
            const oSource = oEvent.getSource();

            // Eğer tıklanan satır ise (ColumnListItem)
            if (oSource && oSource.getBindingContext) {
                oContext = oSource.getBindingContext();
            }

            // Eğer itemPress eventinden geldiyse (parameter "listItem")
            if (!oContext && oEvent.getParameter) {
                const oListItem = oEvent.getParameter("listItem");
                if (oListItem && oListItem.getBindingContext) {
                    oContext = oListItem.getBindingContext();
                }
            }

            if (!oContext) {
                return;
            }

            // İlgili satırı tabloda da seçili hale getir
            const oTable = this.byId("logTable");
            let oItemToSelect = null;
            if (oSource && oSource.isA && oSource.isA("sap.m.ColumnListItem")) {
                oItemToSelect = oSource;
            } else if (oEvent.getParameter && oEvent.getParameter("listItem")) {
                oItemToSelect = oEvent.getParameter("listItem");
            } else if (oSource && oSource.getParent && oSource.getParent().isA("sap.m.ColumnListItem")) {
                oItemToSelect = oSource.getParent();
            }

            if (oTable && oItemToSelect) {
                oTable.setSelectedItem(oItemToSelect, true);
            }

            const oRowData = oContext.getObject();
            await this._openDetailDialog(oRowData);
        },

        async _openDetailDialog(oRowData) {
            if (!this._oDetailDialog) {
                this._oDetailDialog = await Fragment.load({
                    id: this.getView().getId(),
                    name: "com.demiroren.golive.zsd0015grupicifatura.view.fragment.RowDetailDialog",
                    controller: this
                });
                this.getView().addDependent(this._oDetailDialog);
            }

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
            const oData = oDetailModel.getData();
            const aLines = [
                `Sıra No: ${oData.SiraNo || ""}`,
                `Kaynak Şirket / ÜY: ${oData.KaynakSirket || ""} / ${oData.KaynakUy || ""}`,
                `Hedef Şirket / ÜY: ${oData.HedefSirket || ""} / ${oData.HedefUy || ""}`,
                `Satınalma Grubu: ${oData.SatinalmaGrubu || ""}`,
                `Kayıt Tarihi: ${oData.KayitTarihi || ""}`,
                `Malzeme: ${oData.Malzeme || ""}`,
                `Miktar: ${oData.Miktar || ""}`,
                `Tutar: ${oData.Tutar || ""} ${oData.ParaBirimi || ""}`,
                `Satış Org / Dağıtım / Belge Türü: ${oData.SatisOrg || ""} / ${oData.DagitimKanali || ""} / ${oData.SatisBelgeTuru || ""}`,
                `Satış PYP: ${oData.Pyp || ""}`,
                `Satış Kâr Merkezi: ${oData.SatisKarMerkezi || ""}`,
                `Satış Sipariş No: ${oData.SatisBelgesi || "Yok"}`,
                `Satış Fatura No: ${oData.SatisFaturasi || "Yok"}`,
                `Satış Muhasebe No: ${oData.SatisMuhasebeBelgesi || "Yok"}`,
                `SD Durum & Mesaj: ${oData.SdStatus || ""} - ${oData.SdMessage || ""}`,
                `Satınalma PYP: ${oData.SatinalmaPyp || ""}`,
                `Defterikebir: ${oData.DefterikebirHesabi || ""}`,
                `Satınalma Sipariş No: ${oData.SatinalmaBelgesi || "Yok"}`,
                `Satınalma Fatura No: ${oData.SatinalmaFaturasi || "Yok"}`,
                `MM Durum & Mesaj: ${oData.MmStatus || ""} - ${oData.MmMessage || ""}`
            ];
            const sFormatted = aLines.join("\n");

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(sFormatted)
                    .then(() => MessageToast.show("Satır bilgileri panoya kopyalandı!"))
                    .catch(() => MessageToast.show("Kopyalama tamamlandı."));
            } else {
                MessageToast.show("Kayıt bilgileri hazırlandı.");
            }
        },

        async _getMaxSiraNo() {
            let iMax = 0;
            const oTable = this.byId("logTable");
            if (oTable) {
                const oBinding = oTable.getBinding("items");
                if (oBinding) {
                    const aContexts = oBinding.getCurrentContexts ? oBinding.getCurrentContexts() : oBinding.getContexts();
                    if (aContexts) {
                        aContexts.forEach(ctx => {
                            const val = parseInt(ctx.getProperty("SiraNo"), 10);
                            if (!isNaN(val) && val > iMax) {
                                iMax = val;
                            }
                        });
                    }
                }
            }

            try {
                const oModel = this.getView().getModel();
                const oListBinding = oModel.bindList("/LogReport");
                const aBackendCtx = await oListBinding.requestContexts(0, 100);
                if (aBackendCtx) {
                    aBackendCtx.forEach(ctx => {
                        const val = parseInt(ctx.getProperty("SiraNo"), 10);
                        if (!isNaN(val) && val > iMax) {
                            iMax = val;
                        }
                    });
                }
            } catch (e) {
                // Ignore backend fetch error, fallback to table contexts
            }

            return iMax;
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

            oReader.onload = async (e) => {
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

                    // Mevcut en büyük Sıra No'yu bulup üstüne ekleyelim
                    let iCurrentMax = await this._getMaxSiraNo();

                    for (let i = 1; i < aRawData.length; i++) {
                        const aRow = aRawData[i];
                        if (!aRow || aRow.length === 0 || aRow.every(cell => cell === null || cell === undefined || cell === "")) {
                            continue; // Boş satırı atla
                        }

                        iCurrentMax++;
                        const oRowData = this._mapExcelRowToEntity(aHeaders, aRow, iCurrentMax);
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

            // Sıra No kullanıcı tarafından girilmez, sistem tarafından 1'den başlayarak otomatik artırılır
            const sSiraNo = String(iIndex);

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
                SatinalmaPyp: getVal(["SATINALMA_PYP", "SATINALMA PYP", "SATINALMA_MASRAF_YERI", "MASRAF YERI", "SATINALMA MASRAF YERİ"]),
                SatinalmaMasrafYeri: getVal(["SATINALMA_PYP", "SATINALMA PYP", "SATINALMA_MASRAF_YERI", "MASRAF YERI", "SATINALMA MASRAF YERİ"]),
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
                        const oPayload = {
                            SiraNo: String(row.SiraNo),
                            KaynakSirket: row.KaynakSirket || "",
                            KaynakUy: row.KaynakUy || "",
                            SatinalmaGrubu: row.SatinalmaGrubu || "",
                            HedefSirket: row.HedefSirket || "",
                            HedefUy: row.HedefUy || "",
                            SatisOrg: row.SatisOrg || "",
                            DagitimKanali: row.DagitimKanali || "",
                            SatisBelgeTuru: row.SatisBelgeTuru || "",
                            KayitTarihi: row.KayitTarihi || null,
                            Malzeme: row.Malzeme || "",
                            Miktar: String(row.Miktar || "1"),
                            SatinalmaPyp: row.SatinalmaPyp || row.SatinalmaMasrafYeri || "",
                            SatisKarMerkezi: row.SatisKarMerkezi || "",
                            DefterikebirHesabi: row.DefterikebirHesabi || "",
                            Tutar: String(row.Tutar || "0"),
                            ParaBirimi: row.ParaBirimi || "TRY",
                            Pyp: row.Pyp || ""
                        };
                        const oNewContext = oListBinding.create(oPayload);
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
                    MessageBox.warning(`${iSuccess} satır kaydedildi, ${iError} satırda hata oluştu.`);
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

            // Spektteki birebir 17 alan (SIRA_NO otomatik atanır, OLCU_BIRIMI spekte yoktur)
            const aHeaders = [
                "KAYNAK_SIRKET", "KAYNAK_UY", "SATINALMA_GRUBU",
                "HEDEF_SIRKET", "HEDEF_UY", "SATIS_ORG", "DAGITIM_KANALI",
                "SATIS_BELGE_TURU", "KAYIT_TARIHI", "MALZEME", "MIKTAR",
                "SATINALMA_PYP", "SATIS_KAR_MERKEZI", "DEFTERIKEBIR_HESABI",
                "TUTAR", "PARA_BIRIMI", "PYP"
            ];

            // Şablonun içi tamamen boş, sadece başlık satırı bulunur
            const wsData = [aHeaders];
            const ws = XLSX.utils.aoa_to_sheet(wsData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Excel Şablonu");

            XLSX.writeFile(wb, "SD0015_Grupici_Faturalasma_Sablon.xlsx");
            MessageToast.show("Boş şablon dosyası indirildi.");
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