sap.ui.define([
    "sap/m/MessageBox"
], (MessageBox) => {
    "use strict";

    const ERROR_RULES = [
        {
            match: (u) => u.includes("BUDGET") || u.includes("TOLERANCE LIMIT") || u.includes("BÜTÇE") || u.includes("BUTCE"),
            message: "Bütçe tolerans limiti aşıldı: Seçili PYP veya Masraf Yeri bütçe sınırına (%100) ulaşmış.",
            field: "PYP / Masraf Yeri Bütçesi",
            action: "CO/PS ekibiyle ilgili PYP veya Masraf Yerinin bütçe toleransını kontrol edin."
        },
        {
            match: (u) => u.includes("TO_SUPPLIERINVOICEITMACCTASSGMT") || u.includes("ACCOUNTASSIGNMENTISUNPLANNED") || u.includes("ORDINALNUMBER") || u.includes("ÇOKLU HESAP TAYİNİ") || u.includes("COKLU HESAP TAYINI"),
            message: "Çoklu hesap tayini (dağıtım) verilerinde uyuşmazlık var.",
            field: "Fatura Dağıtım Satırları (Masraf Yeri / PYP / DK Hesabı / Miktar)",
            action: "Dağıtım satırlarının tutar/yüzde toplamlarını, hesap tayinlerini ve DK hesaplarını kontrol edin."
        },
        {
            match: (u) => u.includes("DECIMAL PLACES") || u.includes("FRACTIONAL") || u.includes("KESİRLİ") || u.includes("ONDALIKLI"),
            message: "Malzemenin ölçü birimi kesirli (ondalıklı) dağıtım miktarını kabul etmiyor.",
            field: "Dağıtım Miktarı / Ölçü Birimi",
            action: "MM ekibiyle ölçü biriminin ondalık/değer bazlı dağıtım ayarını kontrol edin."
        },
        {
            match: (u) => u.includes("DEFAULT MASRAF YERİ TANIMLI DEĞİL") || u.includes("DEFAULT MASRAF YERI TANIMLI DEGIL"),
            message: "Hedef Şirket için Default Masraf Yeri ve DK Hesabı tanımlı değil.",
            field: "Kural & Default Ayarları",
            action: "'Kural & Default Ayarları' sekmesinden ilgili Hedef Şirket (veya '*' genel) için Default Masraf Yeri ve DK Hesabı ekleyin."
        },
        {
            match: (u) => u.includes("FAULTY ACCOUNT ASSIGNMENT") || u.includes("ENTER ACCOUNT ASSIGNMENT") || u.includes("HESAP TAYİNİ EKSİK") || u.includes("HESAP TAYINI EKSIK") || u.includes("HESAP TAYİNİ HATALI"),
            message: "Hesap tayini eksik veya hatalı: Satınalma Masraf Yeri, Satınalma PYP veya Defterikebir Hesabı eksik/geçersiz.",
            field: "Satınalma Masraf Yeri / Satınalma PYP / Defterikebir Hesabı",
            action: "Düzenle butonuna basarak geçerli bir Masraf Yeri veya Satınalma PYP kodu girip işlemi tekrarlayın."
        },
        {
            match: (u) => (u.includes("COST CENTER") || u.includes("COSTCENTER") || u.includes("MASRAF YER")) && (u.includes("BLOCK") || u.includes("LOCK") || u.includes("BLOK")),
            message: "Seçilen Satınalma Masraf Yeri kayda blokeli.",
            field: "Satınalma Masraf Yeri",
            action: "F4 aramasından kayda açık başka bir Masraf Yeri seçin veya CO ekibiyle görüşün."
        },
        {
            match: (u) => u.includes("COST CENTER") || u.includes("COSTCENTER") || u.includes("MASRAF YER"),
            message: "Satınalma Masraf Yeri geçersiz, sistemde bulunamadı veya geçerlilik süresi dolmuş.",
            field: "Satınalma Masraf Yeri",
            action: "F4 aramasından Hedef Şirket için geçerli bir Masraf Yeri seçin."
        },
        {
            match: (u) => u.includes("WBS ELEMENT") || u.includes("WBSELEMENT") || u.includes("PROJECT ELEMENT") || u.includes("PYP"),
            message: "PYP (WBS) kodu geçersiz, sistemde bulunamadı veya kayda kapalı.",
            field: "Satınalma PYP / PYP Satış",
            action: "F4 aramasından açık ve geçerli bir PYP kodu seçin."
        },
        {
            match: (u) => u.includes("G/L ACCOUNT") || u.includes("GLACCOUNT") || u.includes("ACCOUNT DETERMINATION") || u.includes("DEFTERİKEBİR") || u.includes("DEFTERIKEBIR"),
            message: "Defterikebir Hesabı geçersiz veya şirket kodunda tanımlı değil.",
            field: "Defterikebir Hesabı",
            action: "F4 aramasından geçerli bir Defterikebir Hesabı seçin veya alanı boş bırakarak sistem belirlemesini kullanın."
        },
        {
            match: (u) => u.includes("PROFIT CENTER") || u.includes("PROFITCENTER") || u.includes("KÂR MERKEZ") || u.includes("KAR MERKEZ"),
            message: "Satış Kâr Merkezi geçersiz, süresi dolmuş veya blokeli.",
            field: "Satış Kâr Merkezi",
            action: "F4 aramasından geçerli bir Kâr Merkezi seçin veya alanı boş bırakın."
        },
        {
            match: (u) => u.includes("POSTING PERIOD") || (u.includes("PERIOD") && u.includes("NOT OPEN")) || u.includes("MUHASEBE DÖNEM") || u.includes("KAYIT DÖNEM"),
            message: "Kayıt Tarihi için muhasebe dönemi kapalı.",
            field: "Kayıt Tarihi",
            action: "Açık bir döneme ait Kayıt Tarihi girin veya FI ekibinden dönemi açmasını isteyin."
        },
        {
            match: (u) => u.includes("DELIVERY DATE") && u.includes("IN THE PAST"),
            message: "Teslimat / Kayıt Tarihi geçmiş bir tarihte.",
            field: "Kayıt Tarihi",
            action: "Kayıt Tarihini bugüne veya ileri bir tarihe güncelleyin."
        },
        {
            match: (u) => u.includes("REFERENCEDOCUMENT") || u.includes("TO_SUPLRINVCITEMPURORDREF") || u.includes("MAL GİRİŞİ (MIGO) REFERANSI EKSİK"),
            message: "Mal girişi (MIGO) referansı eksik: Bu SAS kaleminde Mal Girişi Bazlı Fatura Kontrolü (GR-Based IV) aktif.",
            field: "Satınalma Belgesi (SAS) / Mal Girişi (MIGO)",
            action: "Bu SAS için MIGO mal girişi yapılmalı veya SAS kaleminde 'Mal Girişi Bazlı Fatura Kontrolü' tiki kaldırılmalıdır (yeni açılan SAS'larda otomatik kapalı gelir)."
        },
        {
            match: (u) => u.includes("BALANCE IS NOT ZERO") || u.includes("BALANCE NOT ZERO") || u.includes("DIFFERENCE TOO LARGE") || u.includes("KDV HESABI UYUŞMUYOR"),
            message: "Fatura brüt tutarı ile KDV hesabı uyuşmuyor.",
            field: "Vergi Göstergesi / Tutar",
            action: "Seçilen Vergi Göstergesinin doğru KDV oranına karşılık geldiğini kontrol edin."
        },
        {
            match: (u) => u.includes("DUPLICATE INVOICE") || (u.includes("INVOICE") && u.includes("ALREADY EXISTS")) || u.includes("MÜKERRER FATURA") || u.includes("MUKERRER FATURA"),
            message: "Bu Fatura Referans ID ile daha önce satınalma faturası oluşturulmuş.",
            field: "Fatura Referans ID",
            action: "Satınalma ekranında mevcut faturayı kontrol edin veya farklı bir Fatura Referans ID girin."
        },
        {
            match: (u) => u.includes("TAX CODE") || u.includes("TAXCODE") || u.includes("VERGİ GÖSTERGES") || u.includes("VERGI GOSTERGES"),
            message: "Vergi Göstergesi geçersiz veya sistemde tanımlı değil.",
            field: "Vergi Göstergesi",
            action: "F4 listesinden 0TXTR şemasına ait geçerli bir Vergi Göstergesi seçin."
        },
        {
            match: (u) => u.includes("TAX CLASSIFICATION") || u.includes("TAXCLASSIFICATION") || u.includes("SATIŞ VERGİ SINIF") || u.includes("SATIS VERGI SINIF"),
            message: "Satış Vergi Sınıfı eksik veya geçersiz.",
            field: "Satış Vergi Sınıfı",
            action: "F4 listesinden 0 ile 8 arasında geçerli bir Satış Vergi Sınıfı (TTX1) seçin."
        },
        {
            match: (u) => u.includes("NOT DEFINED FOR SALES ORG") || u.includes("SALES AREA") || u.includes("SATIŞ ALANINDA TANIMLI DEĞİL") || u.includes("SATIS ALANINDA TANIMLI DEGIL"),
            message: "Malzeme veya Müşteri seçilen Satış Organizasyonu / Dağıtım Kanalı için tanımlı değil.",
            field: "Satış Organizasyonu / Dağıtım Kanalı / Malzeme / Kaynak Şirket",
            action: "Satış Org, Dağıtım Kanalı ve malzeme/müşteri satış alanı genişletmesini kontrol edin."
        },
        {
            match: (u) => u.includes("SOLD-TO") || u.includes("SİPARİŞ VEREN MÜŞTERİ") || u.includes("SIPARIS VEREN MUSTERI") || (u.includes("CUSTOMER") && (u.includes("NOT") || u.includes("EXIST") || u.includes("BLOCK"))),
            message: "Sipariş veren Müşteri (Kaynak Şirket) sistemde tanımlı değil veya satışa blokeli.",
            field: "Kaynak Şirket / Müşteri",
            action: "Kaynak Şirket kodunu ve müşteri anaverisini kontrol edin."
        },
        {
            match: (u) => u.includes("SUPPLIER") || u.includes("VENDOR") || u.includes("INVOICING PARTY") || u.includes("TEDARİKÇİ") || u.includes("TEDARIKCI"),
            message: "Tedarikçi ilgili Hedef Şirket veya Satınalma Organizasyonu (1000) için tanımlı değil ya da blokeli.",
            field: "Kaynak Şirket / Hedef Şirket / Tedarikçi",
            action: "Tedarikçi anaverisinin Hedef Şirket ve 1000 Satınalma Org için açıldığını kontrol edin."
        },
        {
            match: (u) => u.includes("PURCHASING GROUP") || u.includes("SATINALMA GRUBU"),
            message: "Satınalma Grubu sistemde tanımlı değil.",
            field: "Satınalma Grubu",
            action: "F4 aramasından geçerli bir Satınalma Grubu seçin."
        },
        {
            match: (u) => u.includes("UNIT OF MEASURE") || u.includes("DİLİNDE BİRİM") || u.includes("DILINDE BIRIM") || u.includes("IN LANGUAGE TR") || u.includes("IN LANGUAGE EN") || u.includes("ÖLÇÜ BİRİMİ"),
            message: "Malzeme temel ölçü birimi (TR/EN) oturum diliyle uyuşmuyor.",
            field: "Malzeme",
            action: "Malzemenin temel ölçü birimi bakımını kontrol edin."
        },
        {
            match: (u) => u.includes("MATERIAL") || u.includes("PRODUCT") || u.includes("MALZEME"),
            message: "Malzeme sistemde bulunamadı, ilgili üretim yerinde tanımlı değil veya blokeli.",
            field: "Malzeme / Hedef Şirket",
            action: "F4 aramasından geçerli bir Malzeme kodu seçin ve üretim yeri tanımını kontrol edin."
        },
        {
            match: (u) => u.includes("CONDITION") || u.includes("PRICING") || u.includes("NET PRICE") || u.includes("FİYATLANDIRMA") || u.includes("TUTAR 0"),
            message: "Fiyatlandırma veya tutar hatası oluştu.",
            field: "Tutar / Para Birimi",
            action: "Tutar (> 0), Para Birimi ve ZFYT fiyat koşulu tanımını kontrol edin."
        },
        {
            match: (u) => u.includes("NO BILLING DOCUMENTS WERE GENERATED") || u.includes("BILLING BLOCK") || u.includes("SATIŞ FATURASI OLUŞTURULAMADI"),
            message: "Satış faturası oluşturulamadı (faturalama blokesi veya faturalanacak kalem eksik).",
            field: "Satış Belgesi / Faturalama",
            action: "Oluşan satış siparişini SAP'de kontrol edip faturalama blokesi varsa kaldırın."
        },
        {
            match: (u) => u.includes("HTTP 401") || u.includes("HTTP 403") || u.includes("UNAUTHORIZED") || u.includes("FORBIDDEN") || u.includes("YETKİ HATASI"),
            message: "SAP API yetki hatası oluştu.",
            field: "Sistem Yetkisi",
            action: "İletişim kullanıcısının (Communication User) ilgili API yetkilerini sistem yöneticisiyle kontrol edin."
        },
        {
            match: (u) => u.includes("HTTP 500") || u.includes("HTTP 502") || u.includes("HTTP 503") || u.includes("TIMEOUT") || u.includes("CONNECTION") || u.includes("BAĞLANTI"),
            message: "SAP servisinde geçici bağlantı veya sistem hatası oluştu.",
            field: "Sistem Bağlantısı",
            action: "Kısa bir süre sonra işlemi yeniden deneyin."
        },
        {
            match: (u) => u.includes("MÜKERRER YÜKLEME") || u.includes("MUKERRER YUKLEME") || u.includes("AYNI EXCEL"),
            message: "Bu Excel içeriği daha önce işlenip SAP belgeleri oluşturulduğu için mükerrer kayıt engellendi.",
            field: "Excel Dosyası",
            action: "Satış Raporu sekmesinden mevcut belgeleri kontrol edin."
        }
    ];

    function escapeHtml(sText) {
        return String(sText || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function splitBackendMessage(sRaw) {
        const sClean = String(sRaw || "").trim();
        const oMatch = sClean.match(/^(.*?)\s*\[SAP:\s*(.+?)\]\s*$/);
        if (oMatch) {
            return {
                hasBackendTranslation: true,
                backendTurkish: oMatch[1].trim(),
                rawSap: oMatch[2].trim()
            };
        }
        return {
            hasBackendTranslation: false,
            backendTurkish: "",
            rawSap: sClean
        };
    }

    function analyze(sRawMessage) {
        const sOriginal = String(sRawMessage || "").trim();
        if (!sOriginal) {
            return {
                userMessage: "",
                fieldHint: "",
                actionHint: "",
                technicalMessage: ""
            };
        }

        const oSplit = splitBackendMessage(sOriginal);
        const sUpper = sOriginal.toUpperCase();
        const oRule = ERROR_RULES.find((r) => r.match(sUpper));

        if (oSplit.hasBackendTranslation) {
            return {
                userMessage: oSplit.backendTurkish,
                fieldHint: oRule ? oRule.field : "",
                actionHint: oRule ? oRule.action : "İlgili alanları kontrol edip işlemi tekrar deneyin.",
                technicalMessage: oSplit.rawSap
            };
        }

        // Backend ön kontrolünden doğrudan anlaşılır Türkçe mesaj geldiyse onu koru, alan/aksiyon ipucu ekle
        const bLooksTurkish = /[ğüşöçıİĞÜŞÖÇ]/.test(sOriginal) ||
            /^(Kalem\s|Kaynak\s|Hedef\s|Satış\s|Satınalma\s|Dağıtım\s|Müşteri\s|Tedarikçi\s|Vergi\s|Fatura\s|Girilen\s|Mükerrer\s|Sipariş\s)/i.test(sOriginal);

        if (bLooksTurkish) {
            return {
                userMessage: sOriginal,
                fieldHint: oRule ? oRule.field : "",
                actionHint: oRule ? oRule.action : "",
                technicalMessage: ""
            };
        }

        // Eski kayıt veya ham İngilizce SAP mesajı ise Türkçeye çevir + orijinali teknik detayda sakla
        if (oRule) {
            return {
                userMessage: oRule.message,
                fieldHint: oRule.field,
                actionHint: oRule.action,
                technicalMessage: sOriginal
            };
        }

        return {
            userMessage: sOriginal,
            fieldHint: "",
            actionHint: "Hata detayını inceleyip ilgili satır verilerini kontrol edin.",
            technicalMessage: sOriginal
        };
    }

    function formatShortMessage(sRawMessage) {
        const sClean = String(sRawMessage || "").trim();
        if (!sClean || sClean.toUpperCase() === "BAŞARILI") {
            return sClean;
        }
        return analyze(sClean).userMessage || sClean;
    }

    function showErrorDialog(sRawMessage, sDialogTitle) {
        const sClean = String(sRawMessage || "").trim();
        if (!sClean || sClean.toUpperCase() === "BAŞARILI") {
            return;
        }

        const oInfo = analyze(sClean);
        const aLines = [oInfo.userMessage];

        if (oInfo.fieldHint) {
            aLines.push("", `• Kontrol Edilecek Alan: ${oInfo.fieldHint}`);
        }
        if (oInfo.actionHint) {
            aLines.push(oInfo.fieldHint ? `• Öneri: ${oInfo.actionHint}` : `\n• Öneri: ${oInfo.actionHint}`);
        }

        const oOptions = {
            title: sDialogTitle || "İşlem Hatası Detayı"
        };

        if (oInfo.technicalMessage && oInfo.technicalMessage !== oInfo.userMessage) {
            oOptions.details = `<p><strong>Teknik SAP Mesajı:</strong></p><p>${escapeHtml(oInfo.technicalMessage)}</p>`;
        }

        MessageBox.error(aLines.join("\n"), oOptions);
    }

    return {
        analyze,
        formatShortMessage,
        showErrorDialog
    };
});
