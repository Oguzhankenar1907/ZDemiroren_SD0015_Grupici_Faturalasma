/* global XLSX */
sap.ui.define([
    "com/demiroren/golive/zsd0015grupicifatura/util/Formatters"
], (Formatters) => {
    "use strict";

    // V3 Excel Upload Şablonu — 18 Kolon (Satış Belge Türü sabit 'ZGRP', Satınalma PYP dahil)
    const V3_TEMPLATE_HEADERS = [
        "Grup Id",
        "Kalem",
        "Kaynak şirket",
        "Satınalma grubu",
        "Hedef Şirket",
        "Satış Organizasyonu",
        "Dağıtım kanalı",
        "Kayıt Tarihi",
        "Malzeme",
        "Miktar",
        "Satış Vergi sınıfı",
        "Satınalma Masraf yeri",
        "Satınalma PYP",
        "Satış Kar merkezi",
        "Defteri kebir hesabı",
        "Tutar",
        "Para birimi",
        "PYP satış"
    ];

    // Excel'de zorunlu olmayanlar: Satış Belge Türü (kalktı, sabit ZGRP), Satınalma Masraf Yeri, Satış Kâr Merkezi, Defterikebir Hesabı, PYP Satış
    // Diğer 13 kolon zorunludur (GrupId & KalemNo anahtar kontrolünde, kalan 11 alan aşağıda doğrulanır)
    const REQUIRED_TEXT_FIELDS = [
        { key: "KaynakSirket", label: "Kaynak Şirket" },
        { key: "SatinalmaGrubu", label: "Satınalma Grubu" },
        { key: "HedefSirket", label: "Hedef Şirket" },
        { key: "SatisOrg", label: "Satış Organizasyonu" },
        { key: "DagitimKanali", label: "Dağıtım Kanalı" },
        { key: "KayitTarihi", label: "Kayıt Tarihi" },
        { key: "Malzeme", label: "Malzeme" },
        { key: "SatisVergiSinifi", label: "Satış Vergi Sınıfı" },
        { key: "ParaBirimi", label: "Para Birimi" }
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
        if (vRaw === undefined || vRaw === null || String(vRaw).trim() === "") {
            return "";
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
            KaynakSirketTanim: "",
            KaynakUy: getColumnValue(aNormalizedHeaders, aRow, ["KAYNAK_UY", "KAYNAK UY", "KAYNAK URETIM YERI"]),
            Tedarikci: "",
            SatinalmaGrubu: getColumnValue(aNormalizedHeaders, aRow, ["SATINALMA_GRUBU", "SATINALMA GRUBU"]),
            HedefSirket: getColumnValue(aNormalizedHeaders, aRow, ["HEDEF_SIRKET", "HEDEF SIRKET"]),
            HedefSirketTanim: "",
            HedefUy: getColumnValue(aNormalizedHeaders, aRow, ["HEDEF_UY", "HEDEF UY", "HEDEF URETIM YERI"]),
            Musteri: "",
            MusteriTanim: "",
            SatisOrg: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_ORG", "SATIS ORGANIZASYONU", "SATIS ORG"]),
            SatisOrgTanim: "",
            DagitimKanali: getColumnValue(aNormalizedHeaders, aRow, ["DAGITIM_KANALI", "DAGITIM KANALI"]),
            DagitimKanaliTanim: "",
            SatisBelgeTuru: "ZGRP",
            SatisBelgeTuruTanim: "Grupiçi Faturalaşma",
            KayitTarihi: parseExcelDate(sKayitTarihiRaw),
            Malzeme: getColumnValue(aNormalizedHeaders, aRow, ["MALZEME", "MATERIAL"]),
            MalzemeTanim: "",
            Miktar: normalizeDecimal(sMiktarRaw, ""),
            SatisVergiSinifi: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_VERGI_SINIFI", "SATIS VERGI SINIFI", "VERGI SINIFI"]),
            SatinalmaMasrafYeri: getColumnValue(aNormalizedHeaders, aRow, [
                "SATINALMA_MASRAF_YERI",
                "SATINALMA MASRAF YERI",
                "SATINALAMA MASRAF YERI",
                "MASRAF YERI"
            ]),
            SatinalmaPyp: getColumnValue(aNormalizedHeaders, aRow, [
                "SATINALMA_PYP",
                "SATINALMA PYP",
                "SATINALAMA PYP",
                "SATINALMA WBS"
            ]),
            SatisKarMerkezi: getColumnValue(aNormalizedHeaders, aRow, ["SATIS_KAR_MERKEZI", "SATIS KAR MERKEZI", "KAR MERKEZI"]),
            DefterikebirHesabi: getColumnValue(aNormalizedHeaders, aRow, [
                "DEFTERIKEBIR_HESABI",
                "DEFTERI KEBIR HESABI",
                "DEFTERIKEBIR HESABI",
                "DK HESABI"
            ]),
            Tutar: normalizeDecimal(sTutarRaw, ""),
            ParaBirimi: getColumnValue(aNormalizedHeaders, aRow, ["PARA_BIRIMI", "PARA BIRIMI", "DOVIZ"]),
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

    function validateSingleRow(oRow, oSeenKeys, oGroupIds, oGroupCompanyMap) {
        const sGrupId = String(oRow.GrupId ?? "").trim();
        const sKalemNo = String(oRow.KalemNo ?? "").trim();
        const aRowErrors = validateCompositeKey(sGrupId, sKalemNo, oSeenKeys, oGroupIds);

        // Grup Id bazında Kaynak Şirket ve Hedef Şirket tüm kalemlerde aynı olmalıdır
        if (sGrupId) {
            const sKaynak = String(oRow.KaynakSirket ?? "").trim();
            const sHedef = String(oRow.HedefSirket ?? "").trim();
            if (!oGroupCompanyMap.has(sGrupId)) {
                oGroupCompanyMap.set(sGrupId, { kaynak: sKaynak, hedef: sHedef });
            } else {
                const oExpected = oGroupCompanyMap.get(sGrupId);
                if (!oExpected.kaynak && sKaynak) {
                    oExpected.kaynak = sKaynak;
                } else if (sKaynak && oExpected.kaynak && sKaynak !== oExpected.kaynak) {
                    aRowErrors.push(`Grup Id (${sGrupId}) içinde Kaynak Şirket farklı olamaz (${oExpected.kaynak} ≠ ${sKaynak})`);
                }
                if (!oExpected.hedef && sHedef) {
                    oExpected.hedef = sHedef;
                } else if (sHedef && oExpected.hedef && sHedef !== oExpected.hedef) {
                    aRowErrors.push(`Grup Id (${sGrupId}) içinde Hedef Şirket farklı olamaz (${oExpected.hedef} ≠ ${sHedef})`);
                }
            }
        }

        if (oRow._isCompleted) {
            return aRowErrors;
        }

        const aMissingLabels = [];
        REQUIRED_TEXT_FIELDS.forEach((oField) => {
            const sVal = String(oRow[oField.key] ?? "").trim();
            if (!sVal) {
                aMissingLabels.push(oField.label);
            }
        });

        const sKayitTarihi = String(oRow.KayitTarihi ?? "").trim();
        if (sKayitTarihi && !/^\d{4}-\d{2}-\d{2}$/.test(sKayitTarihi)) {
            aRowErrors.push("Kayıt Tarihi geçerli değil (GG.AA.YYYY)");
        }

        const sMiktar = normalizeDecimal(oRow.Miktar, "");
        const nMiktar = Number(sMiktar);
        if (!sMiktar) {
            aMissingLabels.push("Miktar");
        } else if (isNaN(nMiktar) || nMiktar <= 0) {
            aRowErrors.push("Miktar 0'dan büyük geçerli bir sayı olmalıdır");
        }

        const sTutar = normalizeDecimal(oRow.Tutar, "");
        const nTutar = Number(sTutar);
        if (!sTutar) {
            aMissingLabels.push("Tutar");
        } else if (isNaN(nTutar) || nTutar <= 0) {
            aRowErrors.push("Tutar 0'dan büyük geçerli bir sayı olmalıdır");
        }

        if (aMissingLabels.length > 0) {
            aRowErrors.push(`Zorunlu alan(lar) boş: ${aMissingLabels.join(", ")}`);
        }

        // SAS hesap tayini kuralı: Satınalma Masraf Yeri (K) veya PYP (P) alanlarından en az biri zorunlu
        const sMasrafYeri = String(oRow.SatinalmaMasrafYeri ?? "").trim();
        const sSatinalmaPyp = String(oRow.SatinalmaPyp ?? "").trim();
        const sPyp = String(oRow.Pyp ?? "").trim();
        if (!sMasrafYeri && !sSatinalmaPyp && !sPyp) {
            aRowErrors.push("Satınalma Masraf Yeri veya PYP alanlarından en az biri dolu olmalıdır");
        }

        return aRowErrors;
    }

    function validateRowList(aRows, bUseExcelRowNumbers) {
        const aErrors = [];
        const oSeenKeys = new Set();
        const oGroupIds = new Set();
        const oGroupCompanyMap = new Map();

        (aRows || []).forEach((oRow, iIdx) => {
            const aRowErrors = validateSingleRow(oRow, oSeenKeys, oGroupIds, oGroupCompanyMap);
            oRow._validationError = aRowErrors.join("; ");
            if (aRowErrors.length > 0) {
                const iDisplayRow = bUseExcelRowNumbers ? iIdx + 2 : iIdx + 1;
                aErrors.push(`Satır ${iDisplayRow}: ${aRowErrors.join(" | ")}`);
            }
        });

        return { errors: aErrors, groupCount: oGroupIds.size };
    }

    function normalizeCanonicalString(aRows) {
        const aNormalized = (aRows || []).map((oRow) => [
            String(oRow.GrupId || "").trim(),
            String(oRow.KalemNo || "").trim(),
            String(oRow.KaynakSirket || "").trim(),
            String(oRow.SatinalmaGrubu || "").trim(),
            String(oRow.HedefSirket || "").trim(),
            String(oRow.SatisOrg || "").trim(),
            String(oRow.DagitimKanali || "").trim(),
            String(oRow.KayitTarihi || "").trim(),
            String(oRow.Malzeme || "").trim().toUpperCase(),
            String(Number(oRow.Miktar || 0)),
            String(oRow.SatisVergiSinifi || "").trim(),
            String(oRow.SatinalmaMasrafYeri || "").trim().toUpperCase(),
            String(oRow.SatinalmaPyp || "").trim().toUpperCase(),
            String(oRow.SatisKarMerkezi || "").trim().toUpperCase(),
            String(oRow.DefterikebirHesabi || "").trim(),
            String(Number(oRow.Tutar || 0)),
            String(oRow.ParaBirimi || "TRY").trim().toUpperCase(),
            String(oRow.Pyp || "").trim().toUpperCase()
        ].join("|")).sort();

        return aNormalized.join("\n");
    }

    function fallbackHashHex(sInput) {
        let h1 = 0xdeadbeef;
        let h2 = 0x41c6ce57;
        for (let i = 0; i < sInput.length; i++) {
            const ch = sInput.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        const sPart = (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
        return `FB${sPart.toUpperCase()}`;
    }

    return {
        V3_TEMPLATE_HEADERS,

        validateRows(aRows) {
            return validateRowList(aRows, false);
        },

        async computeRowsFingerprint(aRows) {
            const sCanonical = normalizeCanonicalString(aRows);
            if (!sCanonical) {
                return "";
            }
            const oSubtle = globalThis.crypto && globalThis.crypto.subtle;
            if (oSubtle && typeof TextEncoder !== "undefined") {
                try {
                    const oBytes = new TextEncoder().encode(sCanonical);
                    const oHashBuf = await oSubtle.digest("SHA-256", oBytes);
                    return Array.from(new Uint8Array(oHashBuf))
                        .map((b) => b.toString(16).padStart(2, "0"))
                        .join("")
                        .toUpperCase();
                } catch {
                    return fallbackHashHex(sCanonical);
                }
            }
            return fallbackHashHex(sCanonical);
        },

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

            for (let i = 1; i < aRawData.length; i++) {
                const aRow = aRawData[i];
                const bIsEmpty = !aRow || aRow.length === 0 || aRow.every((c) => c === null || c === undefined || String(c).trim() === "");
                if (bIsEmpty) {
                    continue;
                }

                const sGrupId = getColumnValue(aNormalizedHeaders, aRow, ["GRUPID", "GRUP_ID", "GRUP ID"]);
                const sKalemNo = getColumnValue(aNormalizedHeaders, aRow, ["KALEM", "KALEMNO", "KALEM_NO", "KALEM NO"]);
                aRows.push(mapExcelRow(aNormalizedHeaders, aRow, sGrupId, sKalemNo, ""));
            }

            const oValidation = validateRowList(aRows, true);
            return { rows: aRows, errors: oValidation.errors, groupCount: oValidation.groupCount };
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
