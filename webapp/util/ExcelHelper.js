/* global XLSX */
sap.ui.define([
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters"
], (Formatters) => {
    "use strict";

    // V3 Excel Upload Şablonu — 18 Kolon
    const V3_TEMPLATE_HEADERS = [
        "Grup Id",
        "Kalem",
        "Kaynak şirket",
        "Satınalma grubu",
        "Hedef Şirket",
        "Satış Organizasyonu",
        "Dağıtım kanalı",
        "Satış belge türü",
        "Kayıt Tarihi",
        "Malzeme",
        "Miktar",
        "Satış Vergi sınıfı",
        "Satınalma Masraf yeri",
        "Satış Kar merkezi",
        "Defteri kebir hesabı",
        "Tutar",
        "Para birimi",
        "PYP satış"
    ];

    function normalizeHeader(sHeader) {
        return String(sHeader || "")
            .replace(/İ/g, "I")
            .replace(/ı/g, "I")
            .replace(/Ş/g, "S")
            .replace(/ş/g, "S")
            .replace(/Ğ/g, "G")
            .replace(/ğ/g, "G")
            .replace(/Ü/g, "U")
            .replace(/ü/g, "U")
            .replace(/Ö/g, "O")
            .replace(/ö/g, "O")
            .replace(/Ç/g, "C")
            .replace(/ç/g, "C")
            .toUpperCase()
            .replace(/[\s_-]+/g, "")
            .trim();
    }

    function normalizeDecimal(sRaw, sFallback) {
        const sVal = String(sRaw ?? "").trim();
        if (!sVal) {
            return sFallback;
        }
        if (sVal.includes(",") && sVal.includes(".")) {
            return sVal.replace(/\./g, "").replace(",", ".");
        }
        if (sVal.includes(",")) {
            return sVal.replace(",", ".");
        }
        return sVal;
    }

    function parseExcelDate(vRaw) {
        if (vRaw === undefined || vRaw === null || vRaw === "") {
            return Formatters.formatDate(new Date());
        }
        const sVal = String(vRaw).trim();
        if (!isNaN(sVal) && Number(sVal) > 30000) {
            const oDate = new Date(Math.round((Number(sVal) - 25569) * 86400 * 1000));
            return Formatters.formatDate(oDate);
        }
        if (sVal.includes(".")) {
            const aParts = sVal.split(".");
            if (aParts.length === 3) {
                return `${aParts[2]}-${aParts[1].padStart(2, "0")}-${aParts[0].padStart(2, "0")}`;
            }
        }
        if (sVal.includes("/")) {
            const aParts = sVal.split("/");
            if (aParts.length === 3) {
                if (aParts[0].length === 4) {
                    return `${aParts[0]}-${aParts[1].padStart(2, "0")}-${aParts[2].padStart(2, "0")}`;
                }
                return `${aParts[2]}-${aParts[1].padStart(2, "0")}-${aParts[0].padStart(2, "0")}`;
            }
        }
        return sVal;
    }

    function getColumnValue(aNormalizedHeaders, aRow, aAliases) {
        for (const sAlias of aAliases) {
            const sNormAlias = normalizeHeader(sAlias);
            const iIdx = aNormalizedHeaders.indexOf(sNormAlias);
            if (iIdx !== -1 && aRow[iIdx] !== undefined && aRow[iIdx] !== null) {
                return String(aRow[iIdx]).trim();
            }
        }
        return "";
    }

    function mapExcelRow(aNormalizedHeaders, aRow, sGrupId, sKalemNo, sValidationError) {
        const sKayitTarihiRaw = getColumnValue(aNormalizedHeaders, aRow, ["KAYIT_TARIHI", "KAYIT TARIHI", "TARIH"]);
        const sMiktarRaw = getColumnValue(aNormalizedHeaders, aRow, ["MIKTAR", "ORDERQUANTITY", "REQUESTEDQUANTITY"]);
        const sTutarRaw = getColumnValue(aNormalizedHeaders, aRow, ["TUTAR", "NETPRICEAMOUNT", "PRICE"]);

        return {
            LogUuid: "",
            UploadId: "",
            GrupId: sGrupId,
            KalemNo: sKalemNo,
            KaynakSirket: getColumnValue(aNormalizedHeaders, aRow, ["KAYNAK_SIRKET", "KAYNAK SIRKET"]),
            KaynakUy: getColumnValue(aNormalizedHeaders, aRow, ["KAYNAK_UY", "KAYNAK UY", "KAYNAK URETIM YERI"]),
            Tedarikci: "",
            SatinalmaGrubu: getColumnValue(aNormalizedHeaders, aRow, ["SATINALMA_GRUBU", "SATINALMA GRUBU"]),
            HedefSirket: getColumnValue(aNormalizedHeaders, aRow, ["HEDEF_SIRKET", "HEDEF SIRKET"]),
            HedefUy: getColumnValue(aNormalizedHeaders, aRow, ["HEDEF_UY", "HEDEF UY", "HEDEF URETIM YERI"]),
            Musteri: "",
            SatisOrg: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_ORG", "SATIS ORGANIZASYONU", "SATIS ORG"]),
            DagitimKanali: getColumnValue(aNormalizedHeaders, aRow, ["DAGITIM_KANALI", "DAGITIM KANALI"]),
            SatisBelgeTuru: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_BELGE_TURU", "SATIS BELGE TURU"]),
            KayitTarihi: parseExcelDate(sKayitTarihiRaw),
            Malzeme: getColumnValue(aNormalizedHeaders, aRow, ["MALZEME", "MATERIAL"]),
            Miktar: normalizeDecimal(sMiktarRaw, "1"),
            SatisVergiSinifi: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_VERGI_SINIFI", "SATIS VERGI SINIFI", "VERGI SINIFI"]),
            SatinalmaMasrafYeri: getColumnValue(aNormalizedHeaders, aRow, [
                "SATINALMA_MASRAF_YERI",
                "SATINALMA MASRAF YERI",
                "SATINALAMA MASRAF YERI",
                "MASRAF YERI"
            ]),
            SatinalmaPyp: getColumnValue(aNormalizedHeaders, aRow, ["SATINALMA_PYP", "SATINALMA PYP"]),
            SatisKarMerkezi: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_KAR_MERKEZI", "SATIS KAR MERKEZI", "KAR MERKEZI"]),
            DefterikebirHesabi: getColumnValue(aNormalizedHeaders, aRow, [
                "DEFTERIKEBIR_HESABI",
                "DEFTERI KEBIR HESABI",
                "DEFTERIKEBIR HESABI",
                "DK HESABI"
            ]),
            Tutar: normalizeDecimal(sTutarRaw, "0"),
            ParaBirimi: getColumnValue(aNormalizedHeaders, aRow, ["PARA_BIRIMI", "PARA BIRIMI", "DOVIZ"]) || "TRY",
            Pyp: getColumnValue(aNormalizedHeaders, aRow, ["PYP_SATIS", "PYP SATIS", "PYP", "WBS", "WBS ELEMENT"]),
            SatisBelgesi: "",
            SatisFaturasi: "",
            SatisMuhasebeBelgesi: "",
            EfaturaNo: "",
            SatinalmaBelgesi: "",
            SatinalmaFaturasi: "",
            SatinalmaMuhBelgesi: "",
            SdStatus: "",
            SdMessage: "",
            MmStatus: "",
            MmMessage: "",
            _isCompleted: false,
            _validationError: sValidationError
        };
    }

    function validateCompositeKey(sGrupId, sKalemNo, oSeenKeys, oGroupIds) {
        const aRowErrors = [];
        if (!sGrupId) {
            aRowErrors.push("Grup Id boş olamaz");
        }
        if (!sKalemNo) {
            aRowErrors.push("Kalem No boş olamaz");
        }
        if (sGrupId && sKalemNo) {
            const sCompositeKey = `${sGrupId}::${sKalemNo}`;
            if (oSeenKeys.has(sCompositeKey)) {
                aRowErrors.push(`Mükerrer Grup Id (${sGrupId}) + Kalem (${sKalemNo})`);
            } else {
                oSeenKeys.add(sCompositeKey);
            }
            oGroupIds.add(sGrupId);
        }
        return aRowErrors;
    }

    return {
        V3_TEMPLATE_HEADERS,

        isXlsxAvailable() {
            return typeof XLSX !== "undefined";
        },

        downloadV3Template() {
            if (!this.isXlsxAvailable()) {
                throw new Error("Excel kütüphanesi (XLSX) yüklenemedi.");
            }
            const ws = XLSX.utils.aoa_to_sheet([V3_TEMPLATE_HEADERS]);
            ws["!cols"] = V3_TEMPLATE_HEADERS.map((h) => ({ wch: Math.max(h.length + 4, 14) }));

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Excel Upload Şablonu");
            XLSX.writeFile(wb, "SD0015_Grupici_Faturalasma_V3_Sablon.xlsx");
        },

        parseV3Excel(oArrayBuffer) {
            if (!this.isXlsxAvailable()) {
                throw new Error("Excel kütüphanesi (XLSX) yüklenemedi.");
            }

            const oWorkbook = XLSX.read(new Uint8Array(oArrayBuffer), { type: "array" });
            const oWorksheet = oWorkbook.Sheets[oWorkbook.SheetNames[0]];
            const aRawData = XLSX.utils.sheet_to_json(oWorksheet, { header: 1, defval: "" });

            if (!aRawData || aRawData.length < 2) {
                throw new Error("Seçilen Excel dosyasında veri satırı bulunamadı.");
            }

            const aNormalizedHeaders = aRawData[0].map((h) => normalizeHeader(h));
            const aRows = [];
            const aErrors = [];
            const oSeenKeys = new Set();
            const oGroupIds = new Set();

            for (let i = 1; i < aRawData.length; i++) {
                const aRow = aRawData[i];
                const bIsEmpty = !aRow || aRow.length === 0 || aRow.every((c) => c === null || c === undefined || String(c).trim() === "");
                if (bIsEmpty) {
                    continue;
                }

                const sGrupId = getColumnValue(aNormalizedHeaders, aRow, ["GRUPID", "GRUP_ID", "GRUP ID"]);
                const sKalemNo = getColumnValue(aNormalizedHeaders, aRow, ["KALEM", "KALEMNO", "KALEM_NO", "KALEM NO"]);
                const aRowErrors = validateCompositeKey(sGrupId, sKalemNo, oSeenKeys, oGroupIds);

                if (aRowErrors.length > 0) {
                    aErrors.push(`Satır ${i + 1}: ${aRowErrors.join(", ")}`);
                }

                aRows.push(mapExcelRow(aNormalizedHeaders, aRow, sGrupId, sKalemNo, aRowErrors.join("; ")));
            }

            return { rows: aRows, errors: aErrors, groupCount: oGroupIds.size };
        },

        exportRowsToExcel(aRows, aColumns, sFileName, sSheetName) {
            if (!this.isXlsxAvailable()) {
                throw new Error("Excel kütüphanesi (XLSX) yüklenemedi.");
            }
            const aSheetData = [aColumns.map((c) => c.label)];
            aRows.forEach((oRow) => {
                aSheetData.push(aColumns.map((c) => oRow[c.key] ?? ""));
            });

            const ws = XLSX.utils.aoa_to_sheet(aSheetData);
            ws["!cols"] = aColumns.map((c) => ({ wch: Math.max(c.label.length + 3, 12) }));
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, sSheetName || "Rapor");
            XLSX.writeFile(wb, sFileName);
        }
    };
});
