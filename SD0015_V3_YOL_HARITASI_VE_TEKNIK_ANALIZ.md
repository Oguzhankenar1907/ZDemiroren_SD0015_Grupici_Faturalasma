# SD0015 — Grupiçi Faturalaşma (V3) Detaylı Teknik Analiz ve Geliştirme Yol Haritası

> **Hazırlanma Tarihi:** 2026-11-30  
> **Kapsam:** SAP S/4HANA Public Cloud (ABAP Cloud — Language Version 5) Backend (RAP) + SAPUI5 Freestyle Frontend  
> **Amaç:** Bu doküman, başka hiçbir harici dosyaya ihtiyaç duymadan; uygulamanın iş gereksinimlerini, mevcut kod tabanının dosya bazlı analizini, V3 hedef mimarisini, dosya/klasör bazlı değişiklik planını, API payload tasarımlarını, riskleri ve fazlandırılmış geliştirme adımlarını tek bir referans kaynakta toplar.

---

## İçindekiler

1. [Proje Kimliği, Ortam Bilgileri ve Klasör Haritası](#1-proje-kimliği-ortam-bilgileri-ve-klasör-haritası)
2. [İş Süreci, Kavramsal Kurallar ve Kapsam](#2-iş-süreci-kavramsal-kurallar-ve-kapsam)
3. [Mevcut Uygulamanın (V1) Derinlemesine Analizi ve Teknik Borçlar](#3-mevcut-uygulamanın-v1-derinlemesine-analizi-ve-teknik-borçlar)
4. [V3 Hedef Uygulama Mimarisi ve Ekran Tasarımları](#4-v3-hedef-uygulama-mimarisi-ve-ekran-tasarımları)
5. [Backend Değişiklik Planı (Dosya & Nesne Bazlı)](#5-backend-değişiklik-planı-dosya--nesne-bazlı)
6. [Frontend Değişiklik Planı (Klasör & Dosya Bazlı)](#6-frontend-değişiklik-planı-klasör--dosya-bazlı)
7. [Geliştirme Öncesi Netleştirilmesi Gereken Açık Noktalar](#7-geliştirme-öncesi-netleştirilmesi-gereken-açık-noktalar)
8. [Fazlandırılmış Uygulama Yol Haritası (Adım Adım Plan)](#8-fazlandırılmış-uygulama-yol-haritası-adım-adım-plan)
9. [Uçtan Uca Test Matrisi ve Kabul Kriterleri](#9-uçtan-uca-test-matrisi-ve-kabul-kriterleri)

---

## 1. Proje Kimliği, Ortam Bilgileri ve Klasör Haritası

### 1.1 Sistem ve Teknik Kimlik Bilgileri

| Bileşen | Değer / Teknik Ad | Açıklama |
|---|---|---|
| **UI5 App ID** | `com.demiroren.golive.zsd0015grupicifatura` | `webapp/manifest.json` |
| **BSP / ABAP UI5 Repo** | `Z_SD0015_FATURA` | `ui5-deploy.yaml` |
| **ABAP Paketi** | `ZSD` | `zDemirO_RAP_SD_Package` (paylaşımlı SD RAP paketi) |
| **OData V4 Servisi** | `/sap/opu/odata4/sap/zui_sd0015_log_o4/srvd/sap/zui_sd0015_log_o4/0001/` | Service Binding: `ZUI_SD0015_LOG_O4` |
| **Ana Entity Set** | `LogReport` | Projection CDS: `ZC_SD0015_LOG` → Interface CDS: `ZI_SD0015_LOG` |
| **Log Tablosu** | `ZSD0015_T_LOG` | Persistent DB table |
| **FLP Navigation** | Semantic Object: `ZSD0015` / Action: `Display` | `z_sd0015_fatura_ui5r.uiad.json` |
| **IAM App / Catalog** | `ZUI_SD0015_GRUPICI_FATURA_O4_EXT` / `Z_SD0015_GRPICI_FATURALASMA` | `*.sia6.xml`, `*.sia1.xml` |
| **Self-Loopback Scenario** | `ZSD0015_SELF_CSCN` / Outbound Service: `ZSD0015_SELF_API_REST` | `comm_system_id = 'ZCS_INTEGRATION_SYSTEM_OUT'` |
| **RTC E-Fatura Scenario** | `YY1_RTC_EINV_OUTBOUND_CS` / Service: `YY1_RTC_EINV_REST` | Mevcut `ZCL_EFATURA_QUERY_PRV` sınıfında aktif |
| **UI5 Proxy URL (Dev)** | `https://my440393-api.s4hana.cloud.sap` | `ui5.yaml` |
| **UI5 Deploy URL** | `https://my440403-api.s4hana.cloud.sap` (Client `080`, TR `HMXK900585`) | `ui5-deploy.yaml` *(Proxy ile farklı tenant — kontrol edilmeli!)* |
| **Min UI5 Sürümü / Tema** | `1.148.10` / `sap_horizon` | `manifest.json`, `ui5.yaml` |

### 1.2 Fiziksel Klasör ve Dosya Haritası

#### Frontend Kök Dizini
`C:\Users\aytac.huzmeli\OneDrive - GoLive Yazılım Hizmetleri A.Ş\Masaüstü\Proje\demiroren\ZDemiroren_SD0015_Grupici_Faturalasma`

```text
ZDemiroren_SD0015_Grupici_Faturalasma/
├── package.json                                  # UI5 CLI v4, xlsx ^0.18.5, Fiori Tools scripts
├── ui5.yaml                                      # Lokal geliştirme proxy (my440393)
├── ui5-deploy.yaml                               # ABAP deploy konfigürasyonu (my440403 / Z_SD0015_FATURA)
├── zcl_sd0015_mm_processor.clas.abap             # [ESKİ KOPYA - SİLİNMELİ] Backend ile senkron değil
├── zcl_sd0015_sd_processor.clas.abap             # [ESKİ KOPYA - SİLİNMELİ] Backend ile senkron değil
└── webapp/
    ├── manifest.json                             # OData V4 model, routing, lib/xlsx.full.min.js
    ├── Component.js                              # UIComponent, device model, router init
    ├── index.html                                # Bootstrap
    ├── css/
    │   └── style.css                             # Layout, scroll, sticky kolon, dialog stilleri
    ├── i18n/
    │   └── i18n.properties                       # Uygulama metinleri
    ├── lib/
    │   └── xlsx.full.min.js                      # SheetJS (Excel okuma/yazma kütüphanesi)
    ├── localService/mainService/
    │   └── metadata.xml                          # [GÜNCELLENMELİ] OData V4 metadata snapshot
    ├── model/
    │   └── models.js                             # Device model helper
    ├── view/
    │   ├── App.view.xml                          # Root App container
    │   ├── zsd0015_grupici_fatura.view.xml       # Mevcut ana sayfa (V3'te yeniden yapılandırılacak)
    │   └── fragment/
    │       ├── UploadDialog.fragment.xml         # Mevcut Excel upload pop-up'ı
    │       └── RowDetailDialog.fragment.xml      # 4 sekmeli kayıt detay pop-up'ı
    └── controller/
        ├── App.controller.js                     # Root controller
        └── zsd0015_grupici_fatura.controller.js  # Mevcut tüm iş mantığı (782 satır)
```

#### Backend Kök Dizini (abapGit — `ZSD` Paketi)
`C:\Users\aytac.huzmeli\OneDrive - GoLive Yazılım Hizmetleri A.Ş\Masaüstü\Proje\demiroren\backend\zDemirO_RAP_SD_Package`

```text
zDemirO_RAP_SD_Package/src/
├── [SD0015 Çekirdek Nesneleri]
│   ├── zsd0015_t_log.tabl.xml                    # Log veritabanı tablosu
│   ├── zi_sd0015_log.ddls.asddls                 # Root Interface CDS View
│   ├── zi_sd0015_log.bdef.asbdef                 # Managed Behavior Definition (strict 2)
│   ├── zbp_i_sd0015_log.clas.abap                # Behavior Pool global class
│   ├── zbp_i_sd0015_log.clas.locals_imp.abap     # Behavior Pool handler implementasyonu (443 satır)
│   ├── zc_sd0015_log.ddls.asddls                 # Projection CDS View + UI Annotations
│   ├── zc_sd0015_log.bdef.asbdef                 # Projection Behavior Definition
│   ├── zui_sd0015_log_o4.srvd.srvdsrv            # Service Definition (expose ZC_SD0015_LOG as LogReport)
│   ├── zui_sd0015_log_o4.srvb.xml                # OData V4 UI Service Binding
│   ├── zcl_sd0015_sd_processor.clas.abap         # SD API entegrasyon sınıfı (363 satır)
│   ├── zcl_sd0015_mm_processor.clas.abap         # MM API entegrasyon sınıfı (389 satır)
│   ├── zsd0015_self_cscn.sco1.xml                # Self-Loopback Communication Scenario
│   ├── zsd0015_self_api_rest.sco3.xml            # Self-Loopback Outbound REST Service
│   ├── z_sd0015_fatura_ui5r.uiad.json            # Launchpad App Descriptor (ZSD0015-Display)
│   ├── zui_sd0015_grupici_fatura_o4_ext.sia6.xml # IAM App
│   └── z_sd0015_grpici_faturalasma.sia1.xml      # Business Catalog
├── [Aynı Paketteki Yardımcı/Referans Nesne]
│   └── zcl_efatura_query_prv.clas.abap           # RTC E-Fatura sorgulama sınıfı (invoiceID çeker)
└── [Aynı Paketteki İlgisiz Diğer SD Geliştirmeleri — DOKUNULMAYACAK]
    ├── *barter_ml*, *gond_sekli*, *pack_type*, *sdvbak_mandty*
```

---

## 2. İş Süreci, Kavramsal Kurallar ve Kapsam

### 2.1 Temel İş Kavramı
- **Kapsam:** Demirören grup şirketlerinin kendi aralarında gerçekleştirdiği mal ve hizmet hareketlerinin grupiçi yansıtma/faturalaşma süreçleridir.
  - Malı veya hizmeti **satan şirket (Kaynak Şirket)** kendi tarafında **Satış (SD)** süreci belgelerini (Satış Siparişi → Satış Faturası → Muhasebe Belgesi → E-Fatura) oluşturur.
  - Malı veya hizmeti **alan şirket (Hedef Şirket)** kendi tarafında **Satınalma (MM)** süreci belgelerini (Satınalma Siparişi / SAS → Satınalma Ekranında kontrol ve düzenleme → Satınalma Faturası / MIRO → Muhasebe Belgesi) oluşturur.
- **Kapsam Dışı Süreçler:**
  - **Dekontlaşma süreci:** Otomatik yapıya uydurulamayacağı için mevcut şekilde manuel FI olarak yürütülecektir.
  - **Tahakkuk süreci:** FI tarafından yönetilecektir.
  - **Kira yansıtmaları:** Faturalama planı (`VF04`) ile sözleşme üzerinden dönemsel yönetilecektir.
  - **Dönem sonu sistemden hesaplanan yansıtmalar (`ZFI_J_MT`):** Farklı grup şirketleri arası / şirket içi / hizmet / kira dönem sonu transferleri `ZFI_J_MT` yöntemi ve 5 Z-tablo (`ZFI_T_MSTR_B`, `ZFI_T_MSTR_H`, `ZFI_T_MSTR_MC`, `ZFI_T_MSTR_MY`, `ZFI_T_MSTR_SK`) ile yürütülür.
  - **Vade farkı yansıtmaları:** Ayrı geliştirme konusu olmakla birlikte, şirketler arası manuel tetiklenecek kayıtların ileride bu **kokpite düşmesi** hedeflenmektedir.

### 2.2 Kokpit (Excel Upload) Kapsamındaki Yansıtma Türleri ve QA Malzeme Kodları

| Yansıtma Türü | Kaynak Birim | Yöntem / Not | QA Malzeme Kodu | Malzeme Tanımı |
|---|---|---|---|---|
| **Efor Yansıtmaları** | İK + DMY + Hürriyet | Excel Kokpit | `700114` / `700125` / `700128` | Ücret / Yemek / Sağlık |
| **Efor Harici Yansıtmalar** | İK + DMY + Vergi Ekibi | Excel Kokpit | `700129` / `700130` / `700131` | Ücret / Yemek / Sağlık |
| **Araç Kira Yansıtmaları** | DMY | Excel Kokpit | `700132` | Araç kira yansıtmaları |
| **Taşeron-Servis-Araç Firma** | DMY | Excel Kokpit | `700133` | Taşeron-Servis-Araç Firma yansıtmaları |
| **Damga Vergisi Yansıtmaları** | Vergi Ekibi | Excel Kokpit (**KDV'siz!**) | `700134` | Damga vergisi yansıtmaları |
| **Demirbaş Yansıtmaları** | İK | Excel Kokpit | *(QA kodu henüz tanımlı değil)* | Demirbaş Yansıtmaları |
| **Ortak Masraf Yansıtmaları** | Hürriyet + Kanal D | Excel Kokpit | `700116` | Ortak masraf Yansıtmaları |
| **Dijital Yansıtma (TV)** | DMY | Excel Kokpit | *(QA kodu henüz tanımlı değil)* | Digital yansıtma (TV) |
| **360 Projeler Yansıtmaları** | Grup geneli | PYP'li / PYP'siz her iki yöntem | `700117` / `700118` | Gazete / Dijital |
| *Diğer Yansıtma Malzemeleri* | Sistem / Diğer | `ZFI_J_MT` / Vade / Kira | `700119`–`700123` | Farklı Grup GI, Kendi Şirket GI, Hizmet, Kira, Vade Farkı |

### 2.3 Şirket Gruplarına Göre Kullanım Özeti
- **Demirören Medya Çatı:** Araç kiralama, İK efor yansıtmaları (eski `ZSGFI25`), diğer hizmet yansıtmaları → Excel Kokpit.
- **Milliyet, Fanatik, Posta, Vatan:** DMY/İK üzerinden gelen efor, demirbaş, taşeron araç/servis yansıtmaları → Excel Kokpit. 360 projelerde `649*–659*` hesaplar çalışır.
- **Hürriyet:** Efor-harici (eski GY FI), hizmet yansıtmaları (eski `ZHURFI_J_FAT`), damga vergisi (KDV'siz) → Excel Kokpit.
- **D-Smart:** Bordro/efor, ortak maliyet, demirbaş → Excel Kokpit. (Gelir aktarımı `ZFI_J_MT`, vade farkı `ZFI_MUFA_V2`, reklamlar Puzzle).
- **TV (Kanal D):** Efor, ortak maliyet, hizmet, arşiv bedeli, personel yansıtmaları → Excel Kokpit.

### 2.4 PYP (WBS Element) ve 360 Proje Kuralları
1. 360 Projeler PS modülünde proje olarak açılır; proje altına şirket kodu bazlı PYP'ler tanımlanır ve şirket bazlı bütçe kontrolü yapılır.
2. Çatı firma ve alt yükleniciler için ayrı PYP kodları açılır: çatı şirket kendi PYP'sinde **geliri**, alt şirketler kendi PYP'lerinde **gideri** takip eder.
3. 360 proje için satış sözleşmesi açılır ve siparişte tutulur.
4. **KRİTİK SİSTEM KURALI:** Satış ve satınalma belgelerini yaratırken **PYP alanı zorunlu DEĞİLDİR!** PYP girilmediği durumda gelir/gider PYP özelinde değil, **hesap / masraf yeri / kâr merkezi** bazında takip edilir.

---

## 3. Mevcut Uygulamanın (V1) Derinlemesine Analizi ve Teknik Borçlar

### 3.1 Mevcut Sistem Nasıl Çalışıyor?
- **Veri Modeli:** `ZSD0015_T_LOG` tablosunda tek anahtar `SIRA_NO` (`CHAR 10`). Her satır bağımsız tek kalemli işlem (`SalesOrderItem = "10"`, `PurchaseOrderItem = "10"`).
- **Frontend Akışı:** Tek sayfa (`zsd0015_grupici_fatura.view.xml`), tek satır seçimi (`SingleSelectLeft`).
  - Excel yüklendiğinde önizleme dialogunda (`UploadDialog.fragment.xml`) salt-okunur gösterilir ve doğrudan `LogReport` entity set'ine satır satır `POST` edilir.
  - Toolbar'da 4 ayrı buton vardır: `Satış Siparişi`, `Satış Faturası`, `Satınalma Siparişi`, `Satınalma Faturası`.
- **Backend İş Akışı (`zbp_i_sd0015_log.clas.locals_imp.abap`):**
  - `createSalesOrder` → `zcl_sd0015_sd_processor->process_full_sd_flow()` (Sipariş + Fatura + Muhasebe Belgesi birlikte yaratılır).
  - `createBillingDoc` → Önce `I_BillingDocumentItem`'dan kurtarma arar, yoksa Fatura yaratır + Muhasebe Belgesi okur.
  - `createPurchaseOrder` → Yalnızca SAS yaratır (`AccountAssignmentCategory = "P"` sabit).
  - `createSupplierInvoice` → SAS yoksa `process_full_mm_flow()` (SAS + Fatura), varsa sadece Fatura yaratır.

### 3.2 Mevcut Koddaki Tespit Edilen Hatalar, Eksikler ve V3 ile Çelişkiler

| # | Konum (Dosya & Satır) | Sorun / Çelişki | V3'te Yapılması Gereken |
|---|---|---|---|
| 1 | `zsd0015_grupici_fatura.controller.js` `#L166-215` | Frontend aynı satırda hem SD hem MM yapılmasını engelliyor (*"Bir sipariş hem Satış hem Satınalma olamaz"*). | **Kaldırılacak!** V3'te aynı kayıt hem SD belgelerini hem MM SAS'ı tek `Kaydet` aksiyonuyla üretir. |
| 2 | `zsd0015_grupici_fatura.controller.js` `#L521-556` | `_getMaxSiraNo()` yalnızca ilk 100 kaydı okuyarak `SiraNo` üretiyor (100+ kayıtta veya eşzamanlı kullanımda duplicate key). | **Backend managed UUID + Upload/Batch ID + Grup ID + Kalem No** yapısına geçilecek. |
| 3 | `zsd0015_t_log.tabl.xml` | `GrupId`, `KalemNo`, `Tedarikci`, `Musteri`, `SatisVergiSinifi`, `SatinalmaMasrafYeri`, `EfaturaNo`, `SatinalmaMuhasebeBelgesi`, `UploadId` alanları yok. | Tablo şeması V3 alanlarıyla genişletilecek. |
| 4 | `zcl_sd0015_sd_processor.clas.abap` & `zcl_sd0015_mm_processor.clas.abap` | Sadece tek satır (`is_log`) alıp tek kalem (`10`) üretiyor. | Aynı `GrupId` altındaki tüm kalemleri (`it_logs`) alıp **çok kalemli (`10, 20, 30...`)** tek Sipariş/Fatura/SAS üretecek. |
| 5 | `zcl_sd0015_mm_processor.clas.abap` `#L165-166, L278-282` | `CompanyCode` da `hedef_sirket`, `Supplier` ve `InvoicingParty` de `hedef_sirket` gönderiliyor. `zbp_i_sd0015_log`'da `kaynak_sirket` MM'e map edilmemiş. | SAP eşlemesinden gelen `Tedarikci` (Kaynak Şirket BP) → `Supplier` / `InvoicingParty`; `Hedef Şirket` → `CompanyCode`. |
| 6 | `zcl_sd0015_mm_processor.clas.abap` `#L173-194` | `AccountAssignmentCategory = "P"` (PYP) sabit kodlanmış; PYP boşsa hata verir, Masraf Yeri (`K`) desteklenmiyor. | Dinamik hesap tayini: `PYP` doluysa `P` (`WBSElementExternalID`), boşsa `K` (`CostCenter`). |
| 7 | `zcl_sd0015_mm_processor.clas.abap` `#L263-292` | KDV oranı **%20 (`* 1.20`)** ve `TaxCode = "IC"` sabit; `SupplierInvoiceIDByInvcgParty` 16 karaktere kesildiği için `sira_no`'nun sadece ilk hanesi sığıyor (mükerrer ref hatası). | Pop-up'tan gelen zorunlu `Vergi Göstergesi` + `Fatura Referans ID` kullanılacak, KDV oranı vergi koduna göre dinamik hesaplanacak. |
| 8 | `zcl_sd0015_sd_processor.clas.abap` `#L165-193` & `mm_processor` | JSON body manuel string birleştirme, yanıtlar `SPLIT` ile parse ediliyor; özel karakterlerde JSON bozulabilir. | `/ui2/cl_json` (veya `xco_cp_json`) ile tip güvenli serialize/deserialize. |
| 9 | `webapp/css/style.css` `#L75-120` | `#logTable` direkt ID seçicisi UI5 view prefix'i yüzünden canlıda eşleşmeyebilir. | Custom CSS class (`.stickyLogTable`) veya `[id$="--logTable"]` seçicisine çevrilecek. |
| 10 | Frontend kök klasörü + `metadata.xml` | Kök klasörde eski `zcl_sd0015_*.clas.abap` dosyaları kalmış; `metadata.xml`'de kaldırılmış `OlcuBirimi` alanı duruyor. | Eski `.abap` kopyaları silinecek, `metadata.xml` canlı servisten yenilenecek. |
| 11 | `ui5.yaml` vs `ui5-deploy.yaml` | Proxy `my440393`, deploy `my440403` farklı tenantlara bakıyor. | Hedef tenant URL'leri doğrulanıp hizalanacak. |
| 12 | `RowDetailDialog.fragment.xml` `#L43` | Ölçü birimi `"PC"` metin olarak sabit yazılmış. | Yeni V3 alanlarıyla birlikte dinamik/güncel hale getirilecek. |

---

## 4. V3 Hedef Uygulama Mimarisi ve Ekran Tasarımları

Toplantı kararına göre **tek bir SAPUI5 Fiori uygulaması** (`Z_SD0015_FATURA`) içerisinde **3 ayrı ekran/görünüm** yer alacaktır.

### 4.1 Uygulama İçi Navigasyon Yapısı
Önerilen en temiz Fiori deseni: `sap.m.IconTabBar` veya üst başlıkta **3 sekmeli / route bazlı görünüm** (URL hash ile doğrudan erişilebilir `Router` + üst navigasyon barı):
1. **Sekme / Route 1 (`upload` — Varsayılan Giriş):** *Excel Yükleme & Veri Listesi*
2. **Sekme / Route 2 (`sales`):** *Satış Raporu* (Salt Okunur)
3. **Sekme / Route 3 (`purchase`):** *Satınalma Ekranı* (SAS Kontrol, Düzenleme & Fatura Kesme)

> **Neden Route + Üst Navigasyon Barı?**
> - Tek uygulama içinde 3 ayrı XML View + 3 ayrı Controller olur (782 satırlık tek devasa controller yerine modüler, bakımı kolay kod).
> - İleride satış ve satınalma kullanıcıları için sekme görünürlüğü yetkiye göre kolayca ayrılabilir.

---

### 4.2 Ekran 1: Excel Yükleme ve "Yükleme Sonrası Veri Listesi"

#### Adım 1 — Şablon İndirme ve Excel Yükleme (Tek Ekranda)
- Üst kartta/araç çubuğunda iki ana işlem yan yana yer alır:
  - **`Şablon İndir (.xlsx)`:** Aşağıdaki **18 kolonluk** boş V3 Excel şablonunu indirir.
  - **`Excel Yükle (.xlsx)`:** `sap.ui.unified.FileUploader` ile dosyayı okur, satırları parse eder ve doğrudan alttaki **Yükleme Sonrası Veri Listesi** tablosuna doldurur (isteğe bağlı olarak mevcut yükleme yoksa direkt ekranda gösterir).

#### V3 Excel Upload Şablonu (18 Kolon — Birebir Alan Listesi)

| # | Excel Başlığı | Önerilen Teknik Alan | Tip / Uzunluk | Doldurma / İş Kuralı | Ekranda Düzenlenebilir mi? |
|---|---|---|---|---|---|
| 1 | `Grup Id` | `GRUP_ID` | `CHAR 10` | Aynı belgeye gidecek kalemler aynı `Grup Id` alır (örn. `1`, `1`, `2`). | **HAYIR (Read-Only!)** |
| 2 | `Kalem` | `KALEM_NO` | `NUMC 6` / `CHAR 6` | Grup içi kalem sırası (`1`, `2`, ... → API'de `10`, `20`, ...). | **HAYIR (Read-Only!)** |
| 3 | `Kaynak şirket` | `KAYNAK_SIRKET` | `CHAR 4` | Satan şirket kodu (örn. `1422`). SAP'de `Tedarikçi` ile eşlenir. | Evet (`Düzenle` modunda) |
| 4 | `Satınalma grubu` | `SATINALMA_GRUBU` | `CHAR 3` | Manuel girilir (örn. `S01`). | Evet |
| 5 | `Hedef Şirket` | `HEDEF_SIRKET` | `CHAR 4` | Alan şirket kodu (örn. `1613`). SAP'de `Müşteri` ile eşlenir. | Evet |
| 6 | `Satış Organizasyonu` | `SATIS_ORG` | `CHAR 4` | Manuel girilir. | Evet |
| 7 | `Dağıtım kanalı` | `DAGITIM_KANALI` | `CHAR 2` | Manuel girilir. | Evet |
| 8 | `Satış belge türü` | `SATIS_BELGE_TURU` | `CHAR 4` | Manuel girilir (örn. `ZGRP`). | Evet |
| 9 | `Kayıt Tarihi` | `KAYIT_TARIHI` | `DATS` | Belge/kayıt tarihi (`YYYY-MM-DD`). | Evet |
| 10 | `Malzeme` | `MALZEME` | `CHAR 40` | Yansıtma malzeme kodu (örn. `700114`). | Evet |
| 11 | `Miktar` | `MIKTAR` | `DEC 13,3` | Varsayılan `1`. | Evet |
| 12 | `Satış Vergi sınıfı` | `SATIS_VERGI_SINIFI` | `CHAR 4` | Yeni alan (ör. KDV'li vs Damga Vergisi KDV'siz ayrımı). | Evet |
| 13 | `satınalama Masraf yeri` | `SATINALMA_MASRAF_YERI` | `CHAR 10` | PYP boşsa satınalma hesap tayini (`K`) olarak kullanılır. | Evet |
| 14 | `Satış Kar merkezi` | `SATIS_KAR_MERKEZI` | `CHAR 10` | Manuel girilebilir; boşsa malzeme ana verisinden otomatik gelebilir. | Evet |
| 15 | `Defteri kebir hesabı` | `DEFTERIKEBIR_HESABI` | `CHAR 10` | Manuel girilebilir (veya değerleme sınıfıyla otomatik). | Evet |
| 16 | `Tutar` | `TUTAR` | `CURR 15,2` | Kalem birim/net tutarı. | Evet |
| 17 | `Para birimi` | `PARA_BIRIMI` | `CUKY 5` | Örn. `TRY`, `USD`, `EUR`. | Evet |
| 18 | `PYP satış` | `PYP` | `CHAR 24` | Zorunlu değil! Girilirse PYP bazlı takip yapılır. | Evet |

> **Önemli:** Eski şablondaki `KAYNAK_UY` ve `HEDEF_UY` kolonları V3 şablonunda bulunmamaktadır; şablon okuyucu geriye dönük uyumluluk için gelirse okuyabilir ama gelmezse backend'de şirket kodundan türetme kuralı uygulanacaktır (bkz. Bölüm 7).

#### Adım 2 — Yükleme Sonrası Veri Listesi (24 Kolon + 2 Ana Buton)
Tablo kolonları:
- Excel'den gelen 18 alan *(Not: `Satış Vergi sınıfı` dahil)* + SAP'de otomatik eşlenen **`Tedarikçi`** (Kaynak Şirket karşılığı) ve **`Müşteri`** (Hedef Şirket karşılığı) + işlem sonrası dolacak sonuç kolonları: **`Satış Belgesi`**, **`Faturalama Belgesi`**, **`Muhasebe Belgesi`**, **`E-Fatura No`**, **`Satınalma Belgesi`**, **`İşlem Durumu / Mesaj`**.
- **Butonlar:**
  1. **`Düzenle` (Toggle Edit Mode):**
     - Basıldığında tablo düzenleme moduna geçer.
     - **`Grup Id`** ve **`Kalem No`** kesinlikle **değişikliğe kapalı (read-only)** kalır.
     - Sonuç alanları (`Satış Belgesi`, `Faturalama Belgesi`, `Muhasebe Belgesi`, `E-Fatura No`, `Satınalma Belgesi`) **read-only** kalır.
     - Excel'den gelen tüm diğer alanlar (`Malzeme`, `Miktar`, `Tutar`, `Masraf Yeri`, `Kâr Merkezi`, `DK Hesabı`, `PYP`, `Kayıt Tarihi` vb.) satır içi `sap.m.Input` / `DatePicker` ile düzenlenebilir olur.
     - Kullanıcı değişiklikleri onaylayıp (`Düzenlemeyi Bitir` / `Vazgeç`) kontrol edebilir.
  2. **`Kaydet` (İşlemi Başlat):**
     - Önce ekrandaki (varsa düzenlenmiş) tüm satırları aynı `UploadId` (Batch) altında backend DB'ye kaydeder ve SAP master data eşlemelerini (`Tedarikçi`, `Müşteri`, gerekirse ÜY) tamamlar.
     - Ardından her benzersiz **`Grup Id`** için backend'de ardışık belge zincirini tetikler:
       1. **Satış Siparişi Yarat** (aynı `Grup Id` altındaki tüm kalemler tek siparişte `10, 20, ...` olarak)
       2. **Faturalama Belgesi (Satış Faturası) Yarat** (oluşan Satış Siparişine referansla)
       3. **Satış Muhasebe Belgesi Oku** (`I_BillingDocument` / `I_JournalEntry`)
       4. **E-Fatura No Çek** (RTC API `YY1_RTC_EINV_OUTBOUND_CS` üzerinden)
       5. **Satınalma Siparişi (SAS) Yarat** (aynı `Grup Id` altındaki tüm kalemler tek SAS'ta `10, 20, ...` olarak + **E-Fatura No'nun SAS içine yazılması**)
     - Her adımın sonucu aynı `Grup Id` içindeki tüm kalem satırlarına yazılır ve tablo yenilenir.
     - **Satınalma Faturası bu ekranda YARATILMAZ.**

---

### 4.3 Ekran 2: Satış Raporu (Salt Okunur)

- **Amaç:** Oluşturulmuş tüm grupiçi süreç belgelerinin tek yerden salt-okunur izlenmesi.
- **Filtre Alanları (3 Adet — Toplantıda kesinleşti):**
  1. `Kaynak Şirket` (`CHAR 4`)
  2. `Hedef Şirket` (`CHAR 4`)
  3. `Kayıt Tarihi` (Tarih Aralığı — `DateRangeSelection`)
- **Kurallar:**
  - **Hiçbir düzenleme veya belge oluşturma butonu bulunmaz** (salt okunur).
  - Yardımcı butonlar: `Filtrele`, `Temizle`, `Yenile`, `Excel'e Aktar` (filtrelenmiş veya seçili satırlar).
- **Tablo Kolonları (26 Kolon):**
  `Grup Id`, `Kalem No`, `Kaynak Şirket`, `Tedarikçi`, `Satınalma Grubu`, `Hedef Şirket`, `Müşteri`, `Satış Org`, `Dağıtım Kanalı`, `Satış Belge Türü`, `Kayıt Tarihi`, `Malzeme`, `Miktar`, `Satış Vergi Sınıfı`, `Satınalma Masraf Yeri`, `Satış Kâr Merkezi`, `Defterikebir Hesabı`, `Tutar`, `Para Birimi`, `PYP Satış`, `Satış Belgesi`, `Faturalama Belgesi`, `Satış Muhasebe Belgesi`, `E-Fatura No`, `Satınalma Belgesi`, `Satınalma Faturası`, `Satınalma Muhasebe Belgesi` (+ Durum/Mesaj).

---

### 4.4 Ekran 3: Satınalma Ekranı (SAS Kontrol, Düzenleme ve Satınalma Faturası)

- **Amaç:** Oluşturulmuş Satınalma Siparişlerinin (`SatinalmaBelgesi IS NOT INITIAL`) satınalma ekibi tarafından listelenmesi, fatura öncesi hesap tayini alanlarının kontrol/düzenlenmesi ve **SAS bazında Satınalma Faturasının (MIRO)** kesilmesi.
- **Filtre Alanları (6 Adet — `Satınalma` gereksinimi):**
  1. `Satınalma Belgesi` (SAS No)
  2. `Satınalma Faturası Durumu` (`Select`: *Tümü* / *Faturası Bulunan* / *Faturası Bulunmayan*)
  3. `Kaynak Şirket`
  4. `Hedef Şirket`
  5. `Malzeme`
  6. `Kayıt Tarihi` (Tarih aralığı)
- **Toolbar Butonları (2 Ana Buton + Yardımcılar):**
  1. **`Düzenleme` (Edit Modu):**
     - Tablodaki **`PYP`**, **`Satınalma Masraf Yeri`** ve **`Defterikebir Hesabı`** alanları **yalnızca Satınalma Faturası henüz yaratılmamış (`SatinalmaFaturasi` boş) satırlarda editable** olur.
     - Satınalma Faturası kesilmiş satırlarda bu 3 alan **salt okunur (kapalı)** kalır.
     - Kullanıcı değişiklik yaptıktan sonra **`Değişiklikleri Kaydet`** ile OData V4 `PATCH` gönderir (backend RAP `get_instance_features` da fatura kesilmiş satırlarda update'i reddederek güvenliği çift taraflı garanti eder).
  2. **`Satınalma Faturası`:**
     - Kullanıcı fatura kesilmemiş bir SAS (veya SAS grubu) seçip bu butona bastığında **`SupplierInvoiceDialog` Pop-Up** açılır.
     - **Pop-Up Alanları ve Kuralları:**

| Alan | Zorunluluk | Davranış |
|---|---|---|
| **Vergi Göstergesi** (`TaxCode`) | **ZORUNLU** | Boş bırakılamaz (örn. `IC`, `I0`, `I2` vb.). Fatura API'sine ve KDV hesabına bu değer gider. |
| **Fatura Referans ID** (`InvoiceRefId`) | **ZORUNLU** | Boş bırakılamaz (`SupplierInvoiceIDByInvcgParty` olarak gider; varsa E-Fatura No varsayılan öneri olarak doldurulabilir). |
| **Masraf Yeri** (`CostCenter`) | Opsiyonel | Girilirse API çağrısında tablodaki değer yerine bu değer kullanılır (**override**); boş bırakılırsa tablodaki mevcut değer kullanılır. |
| **PYP** (`WbsElement`) | Opsiyonel | Girilirse override edilir; boşsa tablodaki mevcut değer kullanılır. |
| **Defterikebir Hesabı** (`GlAccount`) | Opsiyonel | Girilirse override edilir; boşsa tablodaki mevcut değer kullanılır. |

     - Pop-up onaylandığında backend `createSupplierInvoice` aksiyonu çalışır → (override alanları girildiyse gerekirse PO/log güncellenir) → **Satınalma Faturası** ve **Satınalma Muhasebe Belgesi** üretilir → log tablosu güncellenir → satır artık düzenlemeye kapanır.

---

## 5. Backend Değişiklik Planı (Dosya & Nesne Bazlı)

Tüm backend değişiklikleri `C:\Users\aytac.huzmeli\OneDrive - GoLive Yazılım Hizmetleri A.Ş\Masaüstü\Proje\demiroren\backend\zDemirO_RAP_SD_Package\src\` dizininde yapılacaktır.

### 5.1 Veritabanı Tablosu — `zsd0015_t_log.tabl.xml`

#### Neden Key Değişmeli?
Eski key `SIRA_NO` tek kalemli yapıya göreydi. V3'te her Excel yüklemesinde kullanıcı `Grup Id = 1, Kalem = 1` diye yeniden başlayacaktır. Key'i sadece `GRUP_ID + KALEM_NO` yapmak ikinci yüklemede duplicate key hatası yaratır.  
**Çözüm:** Teknik Primary Key olarak **`LOG_UUID` (`SYSUUID_X16`)** kullanmak + **`UPLOAD_ID` (`SYSUUID_X16` veya timestamp tabanlı batch no)** ile `GRUP_ID` + `KALEM_NO` alanlarını normal/indeksli alan olarak tutmak.

#### Hedef `ZSD0015_T_LOG` Alan Listesi

| Kategori | Alan Adı | Tip / Uzunluk | Açıklama |
|---|---|---|---|
| **Key** | `CLIENT` | `CLNT 3` | Mandant (Key) |
| **Key** | `LOG_UUID` | `SYSUUID_X16` | RAP Managed UUID (Key — çakışmasız benzersiz kayıt) |
| **Gruplama** | `UPLOAD_ID` | `CHAR 20` | Aynı Excel yüklemesine ait batch kimliği |
| **Gruplama** | `GRUP_ID` | `CHAR 10` | Excel'den gelen Grup ID (aynı siparişte birleşecek kalemler) |
| **Gruplama** | `KALEM_NO` | `NUMC 6` | Excel'den gelen Kalem No (`1, 2...` → API'de `10, 20...`) |
| **Geriye Dönük** | `SIRA_NO` | `CHAR 10` | Görüntüleme/takip için otomatik veya sıralı numara (opsiyonel) |
| **Organizasyon** | `KAYNAK_SIRKET` | `CHAR 4` | Kaynak Şirket (Satan) |
| **Organizasyon** | `KAYNAK_UY` | `CHAR 4` | Kaynak Üretim Yeri (şirketten türetilir / opsiyonel) |
| **Eşlenen BP** | `TEDARIKCI` | `CHAR 10` | **YENİ:** Kaynak Şirket'ten SAP'de eşlenen Tedarikçi BP No |
| **Organizasyon** | `SATINALMA_GRUBU` | `CHAR 3` | Satınalma Grubu |
| **Organizasyon** | `HEDEF_SIRKET` | `CHAR 4` | Hedef Şirket (Alan) |
| **Organizasyon** | `HEDEF_UY` | `CHAR 4` | Hedef Üretim Yeri (şirketten türetilir / opsiyonel) |
| **Eşlenen BP** | `MUSTERI` | `CHAR 10` | **YENİ:** Hedef Şirket'ten SAP'de eşlenen Müşteri BP No |
| **Satış** | `SATIS_ORG` | `CHAR 4` | Satış Organizasyonu |
| **Satış** | `DAGITIM_KANALI` | `CHAR 2` | Dağıtım Kanalı |
| **Satış** | `SATIS_BELGE_TURU` | `CHAR 4` | Satış Belge Türü |
| **Genel** | `KAYIT_TARIHI` | `DATS 8` | Kayıt Tarihi |
| **Kalem** | `MALZEME` | `CHAR 40` | Malzeme |
| **Kalem** | `MIKTAR` | `DEC 13,3` | Miktar |
| **Kalem** | `SATIS_VERGI_SINIFI` | `CHAR 4` | **YENİ:** Satış Vergi Sınıfı |
| **Hesap Tayini** | `SATINALMA_MASRAF_YERI` | `CHAR 10` | **YENİ:** Satınalma Masraf Yeri (`K` tayini için) |
| **Hesap Tayini** | `SATINALMA_PYP` | `CHAR 24` | Satınalma PYP (`P` tayini için — opsiyonel) |
| **Hesap Tayini** | `SATIS_KAR_MERKEZI` | `CHAR 10` | Satış Kâr Merkezi |
| **Hesap Tayini** | `DEFTERIKEBIR_HESABI` | `CHAR 10` | Defterikebir Hesabı |
| **Tutar** | `TUTAR` | `CURR 15,2` | Tutar (`REFFIELD = PARA_BIRIMI`) |
| **Tutar** | `PARA_BIRIMI` | `CUKY 5` | Para Birimi |
| **Hesap Tayini** | `PYP` | `CHAR 24` | PYP Satış (opsiyonel) |
| **SD Sonuç** | `SATIS_BELGESI` | `CHAR 10` | Oluşturulan Satış Siparişi No |
| **SD Sonuç** | `SATIS_FATURASI` | `CHAR 10` | Oluşturulan Satış Fatura Belgesi |
| **SD Sonuç** | `SATIS_MUHASEBE_BELGESI` | `CHAR 10` | Satış Muhasebe Belgesi |
| **SD Sonuç** | `EFATURA_NO` | `CHAR 35` | **YENİ:** RTC'den alınan E-Fatura Numarası |
| **SD Sonuç** | `SD_STATUS` | `CHAR 10` | `BEKLIYOR` / `BAŞARILI` / `HATA` |
| **SD Sonuç** | `SD_MESSAGE` | `CHAR 255` | SD Hata/Bilgi Mesajı |
| **MM Sonuç** | `SATINALMA_BELGESI` | `CHAR 10` | Oluşturulan Satınalma Siparişi (SAS) No |
| **MM Sonuç** | `SATINALMA_FATURASI` | `CHAR 10` | Oluşturulan Satınalma Fatura Belgesi |
| **MM Sonuç** | `SATINALMA_MUH_BELGESI` | `CHAR 10` | **YENİ:** Satınalma Muhasebe Belgesi |
| **MM Sonuç** | `VERGI_GOSTERGESI` | `CHAR 2` | **YENİ:** Fatura pop-up'ında girilen Vergi Kodu |
| **MM Sonuç** | `FATURA_REF_ID` | `CHAR 16` | **YENİ:** Fatura pop-up'ında girilen Referans ID |
| **MM Sonuç** | `MM_STATUS` | `CHAR 10` | `BEKLIYOR` / `BAŞARILI` / `HATA` |
| **MM Sonuç** | `MM_MESSAGE` | `CHAR 255` | MM Hata/Bilgi Mesajı |
| **Audit** | `LOCAL_CREATED_BY/AT`, `LOCAL_LAST_CHANGED_BY/AT`, `LAST_CHANGED_AT` | Standart `ABP_*` | RAP Yönetimsel Alanlar |

---

### 5.2 CDS Katmanı & Abstract Entity

1. **`zi_sd0015_log.ddls.asddls`:**
   - Yeni key `key log_uuid as LogUuid` ve tüm yeni alanların projection'ı.
   - Satınalma ekranındaki *"Satınalma Faturası bulunan / bulunmayan"* filtresi için **hesaplanmış bayrak alanı** eklenebilir:
     ```abap
     case when satinalma_faturasi is initial then '' else 'X' end as HasSupplierInvoice
     ```
     *(Böylece OData V4 `$filter=HasSupplierInvoice eq 'X'` veya `eq ''` ile son derece temiz filtrelenir!)*
2. **`zc_sd0015_log.ddls.asddls`:**
   - Tüm yeni alanları expose eder (`UploadId`, `GrupId`, `KalemNo`, `Tedarikci`, `Musteri`, `SatisVergiSinifi`, `SatinalmaMasrafYeri`, `EfaturaNo`, `SatinalmaMuhBelgesi`, `VergiGostergesi`, `FaturaRefId`, `HasSupplierInvoice`).
3. **`za_sd0015_inv_param.ddls.asddls` *(YENİ — Abstract Entity)*:**
   - Satınalma Faturası pop-up'ından backend'e parametre göndermek için OData V4 Action Parameter Entity:
     ```abap
     @EndUserText.label: 'SD0015 Satınalma Faturası Parametreleri'
     define abstract entity ZA_SD0015_INV_PARAM
     {
       vergi_gostergesi       : abap.char(2);   // Zorunlu
       fatura_ref_id          : abap.char(16);  // Zorunlu
       satinalma_masraf_yeri  : abap.char(10);  // Opsiyonel Override
       satinalma_pyp          : abap.char(24);  // Opsiyonel Override
       defterikebir_hesabi    : abap.char(10);  // Opsiyonel Override
     }
     ```
4. **`zui_sd0015_log_o4.srvd.srvdsrv`:**
   - `ZC_SD0015_LOG as LogReport` (ve abstract entity action parametresi olarak otomatik expose edilir).

---

### 5.3 RAP Behavior & Behavior Pool — `zi_sd0015_log.bdef.asbdef` & `zbp_i_sd0015_log.clas.locals_imp.abap`

#### Behavior Definition (`zi_sd0015_log.bdef.asbdef`) Değişiklikleri
- `field ( numbering : managed, readonly ) LogUuid;`
- `field ( readonly : update ) UploadId, GrupId, KalemNo;` → **Grup ID ve Kalem No oluşturulduktan sonra kesinlikle değiştirilemez!**
- `field ( features : instance ) SatinalmaMasrafYeri, SatinalmaPyp, DefterikebirHesabi;` → `get_instance_features` içinde `SatinalmaFaturasi IS NOT INITIAL` ise bu alanlar **`readonly`** olarak işaretlenir!
- **Determinations:**
  - `determination enrichMasterData on modify { create; field KaynakSirket, HedefSirket, Malzeme; }`
    - `KaynakSirket` → `Tedarikci` (BP eşlemesi) ve `KaynakUy` (boşsa)
    - `HedefSirket` → `Musteri` (BP eşlemesi) ve `HedefUy` (boşsa)
    - `Malzeme` → `SatisKarMerkezi` boşsa malzeme ana verisinden (`I_ProductPlantBasic` / `ProfitCenter`) otomatik doldurma.
- **Yeni / Güncellenen Aksiyonlar:**
  1. `action ( features : instance ) processGroupFlow result [1] $self;` *(Ekran 1 `Kaydet` butonu)*
     - Seçilen kaydın `UploadId + GrupId` değerine sahip **tüm kalemlerini** DB'den okur (sıralı: `KalemNo ASC`).
     - **Idempotent Zincir (Kaldığı Yerden Devam Edebilir):**
       - Adım 1: `SatisBelgesi` boşsa → `lo_sd->create_sales_order_multi( lt_group_logs )`
       - Adım 2: `SatisFaturasi` boşsa → `lo_sd->create_billing_document( lv_so )`
       - Adım 3: `SatisMuhasebeBelgesi` boşsa → `lo_sd->get_accounting_document( lv_bill )`
       - Adım 4: `EfaturaNo` boşsa → `lo_sd->get_efatura_number( lv_bill )` *(RTC API — yoksa uyarı ile devam mı yoksa bekleme mi kuralına göre)*
       - Adım 5: `SatinalmaBelgesi` boşsa → `lo_mm->create_purchase_order_multi( it_logs = lt_group_logs iv_efatura_no = lv_efatura )`
     - Oluşan tüm belge numaralarını ve durumları **o `GrupId` altındaki tüm satırlara** `MODIFY ENTITIES ... UPDATE` ile yazar.
  2. `action ( features : instance ) createSupplierInvoice parameter ZA_SD0015_INV_PARAM result [1] $self;` *(Ekran 3 `Satınalma Faturası` pop-up)*
     - Parametre doğrulama: `vergi_gostergesi` ve `fatura_ref_id` boşsa hata döner.
     - İlgili `SatinalmaBelgesi` (SAS) altındaki **tüm kalemleri** okur.
     - Pop-up'ta `satinalma_masraf_yeri`, `satinalma_pyp`, `defterikebir_hesabi` dolu geldiyse override uygular (gerekirse önce SAS hesap tayini PATCH edilir, ardından MIRO Fatura kesilir).
     - `SatinalmaFaturasi`, `SatinalmaMuhBelgesi`, `VergiGostergesi`, `FaturaRefId`, `MmStatus = 'BAŞARILI'` alanlarını ilgili SAS'ın tüm kalemlerine yazar.
  3. *(Opsiyonel Yardımcı)* `createBillingDoc` / `createPurchaseOrder` kurtarma aksiyonları hata durumunda manuel yeniden deneme için korunabilir.

---

### 5.4 SD Processor — `zcl_sd0015_sd_processor.clas.abap`

#### Değişiklik 1: Çok Kalemli Satış Siparişi (`create_sales_order_multi`)
- Girdi: `it_logs TYPE STANDARD TABLE OF zsd0015_t_log` (aynı `GrupId` kalemleri).
- Header ilk satırdan alınır (`SalesOrderType`, `SalesOrganization`, `DistributionChannel`, `OrganizationDivision = '10'`, `SoldToParty = Musteri` *(veya eşleme kuralına göre)*, `SalesOrderDate`, `TransactionCurrency`, `PurchaseOrderByCustomer = |GRUPICI-{ upload_id }-{ grup_id }|`).
- `to_Item` dizisi `LOOP AT it_logs` ile doldurulur:
  - `SalesOrderItem`: `10`, `20`, `30`... (`sy-tabix * 10`, 6 karakter sıfır dolgulu veya `"10"`, `"20"`).
  - `Material`, `RequestedQuantity`, `RequestedQuantityUnit = "PC"`, `ProfitCenter`, `ProductionPlant`.
  - **`WBSElement`:** Sadece `pyp IS NOT INITIAL` ise JSON'a eklenir (**PYP zorunlu değil!**).
  - **`Satış Vergi Sınıfı`:** Belirlenen SD API alanına (`CustomerTaxClassification` / pricing veya item tax alanı) eklenir.
  - `to_PricingElement`: `ConditionType = "ZFYT"`, `ConditionRateValue = tutar`, `ConditionCurrency = para_birimi`.
- JSON oluşturma: Manuel string birleştirme yerine ABAP tipli yapı + `/ui2/cl_json=>serialize( compress = abap_true name_mappings = ... )` kullanılır.

#### Değişiklik 2: E-Fatura Numarası Çekme (`get_efatura_number`)
- Aynı paketteki `zcl_efatura_query_prv` sınıfındaki kanıtlanmış RTC entegrasyon desenini kullanır:
  - Communication Scenario: `YY1_RTC_EINV_OUTBOUND_CS`, Outbound Service: `YY1_RTC_EINV_REST`.
  - Request payload: `{"filter":{"sapDocumentReference":["<leading_zero_trimmed_billing_doc>"]}}`.
  - Response içinden `invoiceID` alanı okunup `EFATURA_NO` olarak döndürülür.
  - RTC tarafında fatura anında oluşmadıysa program çökmez; `EFATURA_NO` boş kalır ve log mesajına bilgi yazılır (veya kısa retry yapılır).

---

### 5.5 MM Processor — `zcl_sd0015_mm_processor.clas.abap`

#### Değişiklik 1: Çok Kalemli Satınalma Siparişi (`create_purchase_order_multi`)
- Girdi: `it_logs TYPE STANDARD TABLE OF zsd0015_t_log` + `iv_efatura_no TYPE string`.
- **Header (`PurchaseOrder` — OData V4 `api_purchaseorder_2`):**
  - `PurchaseOrderType = "Z001"`, `PurchasingOrganization = "1000"`, `CompanyCode = ls_head-hedef_sirket`, `Supplier = ls_head-tedarikci` *(Kaynak Şirket BP)*, `PurchasingGroup = ls_head-satinalma_grubu`, `DocumentCurrency = ls_head-para_birimi`.
  - **E-Fatura No yazımı:** `iv_efatura_no` doluysa SAS başlık referans alanına (`CorrespncExternalReference` / `SupplierRespSalesPersonName` — danışmanla kesinleştirilecek alan) yazılır.
- **Items (`_PurchaseOrderItem` — Çok Kalemli Döngü `10, 20, 30...`):**
  - **Dinamik Hesap Tayini (`AccountAssignmentCategory`):**
    - Eğer `satinalma_pyp IS NOT INITIAL` → `AccountAssignmentCategory = "P"`, `_PurOrdAccountAssignment` içinde `WBSElementExternalID = satinalma_pyp` + `GLAccount = defterikebir_hesabi`.
    - Değilse (`satinalma_masraf_yeri IS NOT INITIAL`) → `AccountAssignmentCategory = "K"`, `_PurOrdAccountAssignment` içinde `CostCenter = satinalma_masraf_yeri` + `GLAccount = defterikebir_hesabi`.
  - `GoodsReceiptIsNonValuated = true` (MG yapmadan fatura kesilebilmesi için).
  - `ScheduleLineDeliveryDate = kayit_tarihi`.

#### Değişiklik 2: Satınalma Faturası (`create_supplier_invoice_multi`) + Pop-Up Override + Dinamik KDV
- Girdi: `it_logs`, `iv_po_no`, `is_param TYPE za_sd0015_inv_param`.
- **Override Kontrolü:** Pop-up'ta `satinalma_masraf_yeri`, `satinalma_pyp` veya `defterikebir_hesabi` dolu geldiyse:
  - Tablodaki değerler override edilir; gerekiyorsa önce OData V4 `PATCH /PurchaseOrder(...)/_PurchaseOrderItem(...)/_PurOrdAccountAssignment(...)` ile SAS hesap tayini güncellenir (SAP MIRO API PO referanslı faturada hesap tayinini PO'dan aldığı için bu adım kritik!).
- **Dinamik KDV Hesabı:**
  - Sabit `* '1.20'` **KALDIRILIR**.
  - Pop-up'tan gelen `is_param-vergi_gostergesi` (`TaxCode`) değerine göre KDV oranı bulunur (ör. `%0`, `%10`, `%20` — CDS/konfigürasyon veya vergi kodu eşlemesiyle).
  - Toplam Net = `SUM(miktar * tutar)` (tüm kalemler).
  - `InvoiceGrossAmount` = `Toplam Net * (1 + KDV Oranı)`.
  - `SupplierInvoiceIDByInvcgParty` = `is_param-fatura_ref_id` (artık 16 karaktere kesilen `INV...` değil, pop-up'tan gelen zorunlu referans!).
  - `InvoicingParty` = `ls_head-tedarikci`.
  - `to_SuplrInvcItemPurOrdRef`: Tüm kalemler (`SupplierInvoiceItem = "1", "2"...`, `PurchaseOrderItem = "10", "20"...`, `TaxCode = is_param-vergi_gostergesi`) eklenir.
- **Satınalma Muhasebe Belgesi Okuma (`get_mm_accounting_document`):**
  - Fatura oluştuktan sonra `I_JournalEntry` üzerinden `ReferenceDocumentType = 'RMRP'` ve `OriginalReferenceDocument` (`SupplierInvoice + FiscalYear`) ile muhasebe belgesi okunur ve `SATINALMA_MUH_BELGESI` alanına yazılır.

---

## 6. Frontend Değişiklik Planı (Klasör & Dosya Bazlı)

Tüm frontend değişiklikleri `C:\Users\aytac.huzmeli\OneDrive - GoLive Yazılım Hizmetleri A.Ş\Masaüstü\Proje\demiroren\ZDemiroren_SD0015_Grupici_Faturalasma\webapp\` dizininde yapılacaktır.

### 6.1 Hedef Klasör Yapısı

```text
webapp/
├── manifest.json                                 # [GÜNCELLE] 3 route/target (Upload, Sales, Purchase)
├── css/
│   └── style.css                                 # [GÜNCELLE] Sticky kolon bug fix (.stickyLogTable), edit satır stilleri
├── i18n/
│   └── i18n.properties                           # [GÜNCELLE] 3 ekranın tüm etiket ve mesajları
├── localService/mainService/
│   └── metadata.xml                              # [GÜNCELLE] Yeni V3 OData V4 metadata
├── util/                                         # [YENİ KLASÖR] Ortak yardımcılar
│   ├── ExcelHelper.js                            # 18 kolonluk V3 şablon indir, Excel parse, Excel export
│   └── Formatters.js                             # Durum ikon/renk, mesaj görünürlüğü, tarih formatlama
├── view/
│   ├── App.view.xml                              # [GÜNCELLE] Üst Shell/IconTabHeader navigasyonu (3 sekme) + <App id="app"/>
│   ├── CockpitUpload.view.xml                    # [YENİ] Ekran 1: Şablon İndir + Excel Yükle + Yükleme Sonrası Veri Listesi
│   ├── SalesReport.view.xml                      # [YENİ] Ekran 2: Satış Raporu (3 filtre, 26 kolon, salt okunur)
│   ├── PurchaseScreen.view.xml                   # [YENİ] Ekran 3: Satınalma Ekranı (6 filtre, editable, Fatura kesme)
│   └── fragment/
│       ├── RowDetailDialog.fragment.xml          # [GÜNCELLE] Yeni V3 alanları (GrupId, Kalem, Tedarikçi, Müşteri, E-Fatura, MM Muh.)
│       └── SupplierInvoiceDialog.fragment.xml    # [YENİ] Satınalma Faturası Pop-Up (2 zorunlu + 3 opsiyonel alan)
└── controller/
    ├── App.controller.js                         # [GÜNCELLE] Sekme ↔ Router senkronizasyonu
    ├── CockpitUpload.controller.js               # [YENİ] Excel yükleme, GrupId/Kalem R/O, Düzenle modu, Kaydet zinciri
    ├── SalesReport.controller.js                 # [YENİ] 3 filtreli salt okunur rapor + Excel export + Detay popup
    └── PurchaseScreen.controller.js              # [YENİ] 6 filtre, fatura öncesi edit, Fatura pop-up + aksiyon çağrısı
```

*(Eski `zsd0015_grupici_fatura.view.xml`, `zsd0015_grupici_fatura.controller.js` ve `UploadDialog.fragment.xml` yeni modüler yapıya taşındıktan sonra kaldırılabilir.)*

### 6.2 Dosya Dosya Frontend Detayları

1. **`webapp/manifest.json`:**
   - 3 Route tanımlanır:
     - `RouteUpload` (pattern: `""` veya `"upload"`) → `TargetUpload` (`CockpitUpload`)
     - `RouteSales` (pattern: `"sales"`) → `TargetSales` (`SalesReport`)
     - `RoutePurchase` (pattern: `"purchase"`) → `TargetPurchase` (`PurchaseScreen`)
2. **`webapp/view/App.view.xml` & `webapp/controller/App.controller.js`:**
   - Üstte `sap.m.IconTabHeader` (3 sekme: **Excel Yükleme & İşlem**, **Satış Raporu**, **Satınalma Ekranı**). Sekme değiştiğinde `oRouter.navTo(...)` tetiklenir; URL değiştiğinde aktif sekme senkronize edilir.
3. **`webapp/util/ExcelHelper.js`:**
   - **`downloadV3Template()`:** 18 kolonluk V3 başlıklarıyla boş `.xlsx` şablonu indirir (`Grup Id`, `Kalem`, `Kaynak şirket`, `Satınalma grubu`, `Hedef Şirket`, `Satış Organizasyonu`, `Dağıtım kanalı`, `Satış belge türü`, `Kayıt Tarihi`, `Malzeme`, `Miktar`, `Satış Vergi sınıfı`, `satınalama Masraf yeri`, `Satış Kar merkezi`, `Defteri kebir hesabı`, `Tutar`, `Para birimi`, `PYP satış`).
   - **`parseV3Excel(arrayBuffer)`:** Türkçe karakter / büyük-küçük harf / boşluk-altçizgi toleranslı başlık eşleme (`TR locale` duyarlı normalizasyon!), Excel serial tarih (`46318`) ve `DD.MM.YYYY` dönüşümü, `Grup Id` ve `Kalem` zorunluluk kontrolü, aynı `Grup Id + Kalem` mükerrerlik kontrolü.
   - **`exportRowsToExcel(rows, fileName)`:** Hem Satış Raporu hem Satınalma Ekranı'ndan çoklu/filtrelenmiş dışa aktarım.
4. **`webapp/view/CockpitUpload.view.xml` & `CockpitUpload.controller.js`:**
   - Lokal JSONModel (`uploadRowsModel`): `{ editMode: false, uploadId: "", rows: [], hasSaved: false }`.
   - Tablo hücrelerinde `editMode` bağlaması:
     - `GrupId` ve `KalemNo`: her zaman `<Text>` (**asla editable olmaz!**).
     - Diğer Excel giriş kolonları: `editMode === true` iken `<Input>` / `<DatePicker>`, `false` iken `<Text>`.
     - Belge sonuç kolonları (`SatisBelgesi`, `SatisFaturasi`, `SatisMuhasebeBelgesi`, `EfaturaNo`, `SatinalmaBelgesi`): her zaman `<Text>`.
   - **`onToggleEdit()`:** `editMode` aç/kapa.
   - **`onSaveAndProcess()`:**
     1. Temel ön-doğrulama (boş `GrupId`/`KalemNo`, geçersiz tutar/tarih kontrolü).
     2. Her satır için benzersiz bir `UploadId` (ör. `UPL20261130145500`) üreterek `oModel.bindList("/LogReport").create(...)` ile DB'ye kaydeder (bu sırada backend `enrichMasterData` determination'ı `Tedarikci` ve `Musteri` alanlarını doldurur).
     3. Oluşan kayıtları benzersiz `GrupId` bazında gruplar; her grup için `processGroupFlow` bound action'ını çalıştırır (`BusyIndicator` / ilerleme mesajıyla).
     4. Sonuçları (belge numaraları, durumlar, varsa hatalar) doğrudan tabloya yansıtır ve özet `MessageBox` gösterir.
5. **`webapp/view/SalesReport.view.xml` & `SalesReport.controller.js`:**
   - OData V4 `/LogReport` binding (`LocalCreatedAt DESC`).
   - 3 filtre: `KaynakSirket`, `HedefSirket`, `KayitTarihi` (`BT`/`EQ`).
   - Salt okunur 26 kolonlu tablo, satır tıklayınca `RowDetailDialog`, `Dışa Aktar` ile tüm/seçili kayıtları Excel indirme.
6. **`webapp/view/PurchaseScreen.view.xml` & `PurchaseScreen.controller.js`:**
   - OData V4 `/LogReport` binding — varsayılan sabit filtre: `SatinalmaBelgesi ne ''` (sadece SAS'ı oluşmuş kayıtlar listelenir!).
   - 6 kullanıcı filtresi: `SatinalmaBelgesi`, `HasSupplierInvoice` (`Tümü` / `Var ('X')` / `Yok ('')`), `KaynakSirket`, `HedefSirket`, `Malzeme`, `KayitTarihi`.
   - `Düzenleme` modu:
     - Satır bazlı editable koşulu: `{= ${viewModel>/editMode} && !${SatinalmaFaturasi} }`.
     - Sadece `SatinalmaMasrafYeri`, `SatinalmaPyp`, `DefterikebirHesabi` düzenlenebilir olur; `SatinalmaFaturasi` dolu satırlarda kilitlidir.
     - `Değişiklikleri Kaydet` → `oModel.submitBatch(...)` ile OData V4 PATCH.
   - `Satınalma Faturası` butonu:
     - Seçili satırın `SatinalmaFaturasi` zaten doluysa uyarı verir ve pop-up'ı açmaz.
     - Boşsa **`SupplierInvoiceDialog.fragment.xml`** açılır (`invPopupModel` ile bağlı).
     - Pop-up'ta `Vergi Göstergesi` ve `Fatura Referans ID` için `required="true"` + `valueState="Error"` doğrulaması yapılır.
     - Onaylandığında `oModel.bindContext("com.sap.gateway.srvd.zui_sd0015_log_o4.v0001.createSupplierInvoice(...)", oContext)` çağrısına `setParameter(...)` ile 5 parametre geçilip `.execute()` edilir; tablo yenilenir.
7. **`webapp/css/style.css`:**
   - `#logTable` yerine `.stickyLogTable` class'ı kullanılır ve 3 ekranın tablolarına `class="stickyLogTable"` verilir.
   - Edit modunda düzenlenen hücreler için görsel vurgu stilleri eklenir.

---

## 7. Geliştirme Öncesi Netleştirilmesi Gereken Açık Noktalar

Kodlamaya başlarken danışmanlardan (Mete / Cem) yazılı teyit alınması gereken 6 net nokta (bunlar gelene kadar kod modüler ve konfigüre edilebilir şekilde yazılacaktır):

1. **Şirket → Tedarikçi / Müşteri BP Eşlemesi:** `Kaynak Şirket → Tedarikçi` ve `Hedef Şirket → Müşteri` eşlemesi SAP'de hangi standart CDS veya Z-tablodan okunacak? *(Örn. BP numarası doğrudan şirket koduyla aynı mı, yoksa `I_Customer` / `I_Supplier` `TradingPartner` (`VBUND`) alanından mı çekilecek?)*
2. **Üretim Yeri (`Kaynak ÜY` / `Hedef ÜY`):** V3 Excel şablonundan çıkarıldığı için `ProductionPlant` ve `Plant` alanları doğrudan `Kaynak Şirket` / `Hedef Şirket` ile aynı mı alınacak, yoksa şirket-ÜY tablosundan mı okunacak?
3. **E-Fatura No Zamanlaması ve SAS Hedef Alanı:** `Kaydet` anında Sales Billing oluştuğu saniyede RTC API (`YY1_RTC_EINV_OUTBOUND_CS`) hemen `invoiceID` dönebiliyor mu? Dönen E-Fatura No SAS'ta hangi standart/custom alana yazılacak (`CorrespncExternalReference` / Header Text / Custom Field)?
4. **Satış Vergi Sınıfı API Alanı:** Sabah netleştirilen `Satış Vergi sınıfı` değeri `API_SALES_ORDER_SRV` üzerinde hangi alana gönderilecek?
5. **KDV Oranı Belirleme (Satınalma Faturası):** Pop-up'tan girilen `Vergi Göstergesi` (`IC`, `I0`, `I2` vb.) için `InvoiceGrossAmount` hesabında vergi oranları hangi CDS/konfigürasyondan okunacak (veya `TaxIsCalculatedAutomatically` ile net tutar gönderimi test edilecek)?
6. **Tenant URL Farkı:** `ui5.yaml` (`my440393`) ve `ui5-deploy.yaml` (`my440403`) arasındaki tenant farkı kasıtlı mı (Dev vs QA), hangisine deploy yapılacak?

---

## 8. Fazlandırılmış Uygulama Yol Haritası (Adım Adım Plan)

### Faz 0 — Temizlik ve Ortam Hazırlığı
- [x] Frontend kök dizinindeki eski `zcl_sd0015_mm_processor.clas.abap` ve `zcl_sd0015_sd_processor.clas.abap` kopyaları ile kullanılmayan V1 UI5 dosyaları (`zsd0015_grupici_fatura.*`, `UploadDialog.fragment.xml`) kaldırıldı.
- [ ] `ui5.yaml` ve `ui5-deploy.yaml` hedef URL/client/transport bilgilerini doğrula.
- [ ] Bölüm 7'deki 6 açık noktayı danışmanlarla teyit et (gelene kadar parametrik placeholder + sabit fallback ile ilerle).

### Faz 1 — Backend Veri Modeli ve RAP İskeleti ✅ TAMAMLANDI
- [x] `ZSD0015_T_LOG`: Eski 24 test kaydı temizlenip `LOG_UUID` (`SYSUUID_X16`) key + 11 V3 alanı aktifleştirildi.
- [x] `ZI_SD0015_LOG` & `ZC_SD0015_LOG`: Yeni V3 alanları ve `HasSupplierInvoice` hesaplanmış bayrağı aktifleştirildi.
- [x] `ZI_SD0015_INV_PARAM`: Satınalma faturası pop-up abstract parameter entity'si (`ZSD` paket isim standardına uygun) oluşturuldu ve aktifleştirildi.
- [x] Tekil Dinamik Value Help Altyapısı (`ZC_SD0015_VH_CE` + `ZCL_SD0015_VH_PRV`) & `ZUI_SD0015_LOG_O4`: 13 canlı F4 tipi tek `/ValueHelp` Custom Entity üzerinden expose edilip aktifleştirildi.
- [x] `ZI_SD0015_LOG` & `ZC_SD0015_LOG` BDEF'leri: `numbering : managed`, `readonly : update`, `features : instance`, `determination enrichMasterData`, `action processGroupFlow` ve `action createSupplierInvoice parameter ZI_SD0015_INV_PARAM` aktifleştirildi.
- [x] `ZBP_I_SD0015_LOG`: `get_instance_authorizations`, `get_instance_features`, `enrichMasterData`, `processGroupFlow` ve parametreli `createSupplierInvoice` handler'ları aktifleştirildi.

### Faz 2 — Backend Çok Kalemli API Motoru (SD, E-Fatura, MM) ✅ TAMAMLANDI
- [x] `ZCL_SD0015_SD_PROCESSOR`: Çok kalemli `create_sales_order_multi` (`/ui2/cl_json`, opsiyonel `WBSElement`, dinamik `BaseUnit`), `get_efatura_number` (`YY1_RTC_EINV_OUTBOUND_CS` / `YY1_RTC_EINV_REST`), idempotent `process_group_sd_flow` aktifleştirildi.
- [x] `ZCL_SD0015_MM_PROCESSOR`: Çok kalemli `create_purchase_order_multi` (dinamik `P`/`K`, `Supplier = Tedarikci`, E-Fatura No `_PurchaseOrderNote` + `CorrespncExternalReference`), `update_po_account_assignment` (override PATCH), `create_supplier_invoice_multi` (dinamik KDV çarpanı, `TaxCode`, `InvoiceRefId`), `get_mm_accounting_document` (`I_JournalEntry` `RMRP`) aktifleştirildi.
- [x] Service Binding (`ZUI_SD0015_LOG_O4`) `LogReport` ve `ValueHelp` entity'leriyle aktif/published doğrulandı.
- [ ] Güncel `$metadata` dosyasını frontend `webapp/localService/mainService/metadata.xml` içine kaydet (Faz 5 öncesi).

### Faz 3 — Frontend İskelet + Ekran 1 (Excel Yükleme & Veri Listesi) ✅ TAMAMLANDI
- [x] `webapp/util/ExcelHelper.js` ve `webapp/util/Formatters.js` oluşturuldu (18 kolonluk V3 şablon indir + Türkçe karakter toleranslı parse + export; statik/dummy veri yok).
- [x] `manifest.json`, `App.view.xml`, `App.controller.js`, `i18n.properties`: 3 sekmeli / route bazlı (`RouteUpload`, `RouteSales`, `RoutePurchase`) navigasyon yapısı kuruldu; `sap.f`, `sap.ui.layout`, `sap.ui.unified` bağımlılıkları eklendi.
- [x] `CockpitUpload.view.xml` & `CockpitUpload.controller.js`:
  - Tek ekranda Şablon İndir + Excel Yükle + Yükleme Sonrası Veri Listesi.
  - `GrupId` & `KalemNo` daima read-only; `Düzenle` / `Düzenlemeyi Bitir` / `Vazgeç` ile diğer Excel alanları inline düzenlenebilir.
  - `Kaydet` butonuyla benzersiz `UploadId` ataması + `/LogReport` kayıt + her `GrupId` için `processGroupFlow` OData V4 bound action çağrısı ve sonuç yansıtma.
  - `SalesReport` ve `PurchaseScreen` için Faz 4'e hazır temel yönlendirme görünümleri eklendi.
- [x] `style.css`: `#logTable` ID bug'ı `.stickyLogTable` / `.stickyTwoColTable` / `.stickySelectableTwoColTable` class yapısıyla düzeltildi.

### Faz 4 — Frontend Ekran 2 (Satış Raporu) & Ekran 3 (Satınalma Ekranı) ✅ TAMAMLANDI
- [x] `SalesReport.view.xml` & `SalesReport.controller.js`: 3 filtre (`Kaynak Şirket`, `Hedef Şirket`, `Kayıt Tarihi`), 29 kolon salt-okunur tablo, Excel dışa aktarım ve detay pop-up bağlantısı tamamlandı.
- [x] `PurchaseScreen.view.xml`, `PurchaseScreen.controller.js` & `SupplierInvoiceDialog.fragment.xml`:
  - 6 filtre (`SAS No`, `Satınalma Faturası Bulunan/Bulunmayan`, `Kaynak Şirket`, `Hedef Şirket`, `Malzeme`, `Kayıt Tarihi`) + sabit `SatinalmaBelgesi ne ''` filtresi.
  - `Düzenleme` modu (`purchaseEditGroup` OData V4 batch ile `SatinalmaFaturasi` boş satırlarda `PYP / Masraf Yeri / DK Hesabı` editable; fatura kesilmiş satırlarda salt okunur).
  - `Satınalma Faturası` pop-up'ı (zorunlu `Vergi Göstergesi` + `Fatura Referans ID` doğrulaması, opsiyonel `Masraf Yeri / PYP / DK Hesabı` override) ve 5 parametreli `createSupplierInvoice` OData V4 bound action çağrısı.
- [x] `RowDetailDialog.fragment.xml`: Sabit `"PC"` kaldırıldı; tüm yeni V3 alanları (`UploadId`, `GrupId`, `KalemNo`, `Tedarikçi`, `Müşteri`, `Satış Vergi Sınıfı`, `Satınalma Masraf Yeri`, `E-Fatura No`, `Satınalma Muhasebe Belgesi`, `Vergi Göstergesi`, `Fatura Ref ID`) eklendi.

### Faz 5 — Test, Yetkilendirme ve Deploy
- [ ] Yetkilendirme kontrolü (gerekirse CDS DCL ve `get_instance_authorizations` içinde Satış vs Satınalma rol ayrımı).
- [ ] Bölüm 9'daki tüm test senaryolarının QA sisteminde çalıştırılması.
- [ ] `npm run lint` + `npm run build` + `npm run deploy` (`Z_SD0015_FATURA`).

---

## 9. Uçtan Uca Test Matrisi ve Kabul Kriterleri

| Test ID | Senaryo | Beklenen Sonuç |
|---|---|---|
| **T-01** | 18 kolonluk V3 şablon indir → doldur (`GrupId=1, Kalem=1` ve `GrupId=1, Kalem=2` farklı 2 malzemeyle) → yükle | Veri listesinde 2 satır görünür; `GrupId` ve `KalemNo` read-only'dir. |
| **T-02** | Yükleme Sonrası Veri Listesi'nde `Düzenle` butonuna bas → Malzeme ve Tutarı değiştir → `GrupId`/`KalemNo` değiştirmeyi dene | Malzeme/Tutar değişir; `GrupId` ve `KalemNo` değiştirilemez. |
| **T-03** | `Kaydet` butonuna bas | Tek 2 kalemli Satış Siparişi (`10, 20`) + 1 Satış Faturası + 1 Satış Muhasebe Belgesi + E-Fatura No + Tek 2 kalemli SAS (`10, 20`, E-Fatura No işlenmiş) oluşur; Satınalma Faturası **boş** kalır. |
| **T-04** | Aynı Excel'i (yine `GrupId=1, Kalem=1`) ikinci kez yükle | Farklı `UploadId` ve `LogUuid` sayesinde duplicate key hatası alınmadan yeni belgeler oluşur. |
| **T-05** | PYP boş + Masraf Yeri dolu kayıtla `Kaydet` | SD'de `WBSElement` gönderilmeden sipariş oluşur; MM SAS'ta `AccountAssignmentCategory = "K"` + `CostCenter` ile SAS oluşur. |
| **T-06** | PYP dolu kayıtla `Kaydet` | SD'de `WBSElement` ile, MM SAS'ta `AccountAssignmentCategory = "P"` + `WBSElementExternalID` ile belgeler oluşur. |
| **T-07** | KDV'siz Damga Vergisi (`700134`) + Satış Vergi Sınıfı ile `Kaydet` ve Satınalma Faturası | KDV'siz doğru tutarlarla hem SD hem MM faturası kesilir (`* 1.20` hatası oluşmaz). |
| **T-08** | Satış Raporu'nda 3 filtre ile arama yap | Yalnızca okuma yapılır; hiçbir düzenleme/işlem butonu yoktur; tüm SD + E-Fatura + MM belgeleri görünür. |
| **T-09** | Satınalma Ekranı'nda `Faturası Bulunmayan` filtresi + `Düzenleme` | Sadece faturasız SAS'lar gelir; `PYP / Masraf Yeri / DK Hesabı` değiştirilip kaydedilebilir. |
| **T-10** | Satınalma Faturası pop-up'ında `Vergi Göstergesi` veya `Fatura Referans ID` boş bırakılırsa | Validasyon hatası verir, API çağrısı yapılmaz. |
| **T-11** | Satınalma Faturası pop-up'ında zorunlu alanlar + opsiyonel `Masraf Yeri` override girilip onaylanırsa | Override edilen değerle Satınalma Faturası ve Satınalma Muhasebe Belgesi oluşur; işlem sonrası o satırda `PYP / Masraf Yeri / DK Hesabı` artık **kapalı (read-only)** olur. |
| **T-12** | Kısmi hata senaryosu (SD oluştu, MM SAS hata verdi) → hatayı düzeltip tekrar tetikle | Mevcut SD belgeleri tekrar yaratılmaz (mükerrerlik olmaz), sadece eksik olan MM SAS adımı tamamlanır. |


---

## 10. İlerleme ve Değişiklik Günlüğü

### 2026-11-30 — Faz 3 Tamamlandı (Frontend İskelet + Ekran 1: Excel Yükleme & Veri Listesi)
- **Statik Veri Politikası:** Uygulamada hiçbir statik/dummy veri kullanılmadı; tüm veriler gerçek `.xlsx` yüklemesi ve OData V4 (`/LogReport`) servisi üzerinden akacak şekilde kurgulandı.
- **Eklenen Dosyalar:**
  - `webapp/util/Formatters.js` — Tarih, durum ikon/renk, mesaj görünürlüğü ve benzersiz `UploadId` üretici.
  - `webapp/util/ExcelHelper.js` — 18 kolonluk V3 boş şablon üretici, Türkçe başlık normalizasyonlu parser, `(GrupId, KalemNo)` mükerrerlik doğrulayıcı, genel Excel dışa aktarıcı.
  - `webapp/view/CockpitUpload.view.xml` & `webapp/controller/CockpitUpload.controller.js` — Ekran 1 (Tek ekranda şablon indir + yükle + Yükleme Sonrası Veri Listesi, `GrupId/KalemNo` kilitli `Düzenle` modu, `Kaydet` ile `UploadId` + `processGroupFlow` zinciri).
  - `webapp/view/SalesReport.view.xml` & `webapp/controller/SalesReport.controller.js` — Faz 4 için temel görünüm (routing aktif).
  - `webapp/view/PurchaseScreen.view.xml` & `webapp/controller/PurchaseScreen.controller.js` — Faz 4 için temel görünüm (routing aktif).
- **Güncellenen Dosyalar:**
  - `webapp/manifest.json` — `sap.f`, `sap.ui.layout`, `sap.ui.unified` bağımlılıkları ve 3 ekranlı routing (`RouteUpload`, `RouteSales`, `RoutePurchase`).
  - `webapp/view/App.view.xml` & `webapp/controller/App.controller.js` — Üst 3 sekmeli `IconTabHeader` navigasyonu.
  - `webapp/i18n/i18n.properties` — V3 Türkçe metin anahtarları.
  - `webapp/css/style.css` — `#logTable` yerine class bazlı sticky kolon kuralı (`.stickyLogTable`) ve kokpit stilleri.
- **Sıradaki Önerilen Adım:** **Faz 4** (Ekran 2 `SalesReport` + Ekran 3 `PurchaseScreen` + `SupplierInvoiceDialog` + `RowDetailDialog` güncellemesi) veya **Faz 1–2** (Backend RAP & API motoru).

### 2026-11-30 — Faz 4 Tamamlandı (Ekran 2: Satış Raporu + Ekran 3: Satınalma Ekranı & Fatura Pop-Up)
- **Eklenen / Güncellenen Dosyalar:**
  - `webapp/view/SalesReport.view.xml` & `webapp/controller/SalesReport.controller.js` — Salt okunur Satış Raporu (3 filtre, 29 kolon, OData V4 `/LogReport`, Excel dışa aktarım, detay pop-up).
  - `webapp/view/PurchaseScreen.view.xml` & `webapp/controller/PurchaseScreen.controller.js` — Satınalma Ekranı (6 filtre + `SatinalmaBelgesi ne ''` temel filtresi, `purchaseEditGroup` OData V4 batch ile fatura kesilene kadar `PYP/Masraf Yeri/DK Hesabı` düzenleme, `createSupplierInvoice` 5 parametreli bound action).
  - `webapp/view/fragment/SupplierInvoiceDialog.fragment.xml` — Zorunlu `Vergi Göstergesi` + `Fatura Referans ID` ve opsiyonel `Masraf Yeri / PYP / DK Hesabı` override pop-up'ı.
  - `webapp/view/fragment/RowDetailDialog.fragment.xml` — V3 alanları ile yenilendi (sabit `"PC"` kaldırıldı).
  - `webapp/util/Formatters.js` — Fiori ESLint uyumlu pano kopyalama yardımcıları (`formatRowDetailsText`, `copyTextToClipboard`).
  - `webapp/i18n/i18n.properties` — Satınalma ekranı buton metinleri eklendi.
- **Kod Kalitesi:** Tüm V3 frontend JS dosyaları ESLint'ten **0 hata, 0 uyarı** ile geçti.
- **Sıradaki Önerilen Adım:** **Faz 0 + Faz 1 + Faz 2** (Backend `ZSD0015_T_LOG`, CDS, Abstract Parameter Entity, RAP Behavior & Çok Kalemli SD/E-Fatura/MM Processor sınıfları).

### 2026-11-30 — Frontend Modernizasyon, Tam i18n, Responsive & CSS İyileştirmeleri Tamamlandı
- **i18n Tam Kapsama (`webapp/i18n/i18n.properties`):** Tüm 3 ekran (`CockpitUpload`, `SalesReport`, `PurchaseScreen`), 2 dialog fragment (`SupplierInvoiceDialog`, `RowDetailDialog`) ve controller uyarı/onay/toast mesajlarının tamamı merkezi `i18n` anahtarlarına taşındı.
- **Modern Tasarım Sistemi & CSS (`webapp/css/style.css`):**
  - `DynamicPage` kaynaklı çift dikey scrollbar kaldırılarak esnek flex sayfa düzenine (`modernPageContainer` + `tableCard` + tek `tableScrollContainer`) geçildi.
  - Modern kart hiyerarşisi (`.modernCard`), ince özel scrollbar, zebra satır & yumuşak hover vurguları, üst navigasyonda `SD0015 Kokpit` rozeti ve tablet/mobil responsive medya kırılımları (`<=1024px`, `<=680px`) eklendi.
- **Ekran 1 (`CockpitUpload`):**
  - `FileUploader` görünür `"Dosya Seç (.xlsx)"` butonu (`iconOnly="false"`) ile düzenlendi.
  - Canlı 3 adımlı süreç göstergesi (`1. Şablon & Yükleme → 2. Kontrol & Düzenle → 3. Kaydet & Belgeleri Üret`) ve boş yükleme durumunda ortalanmış modern `IllustratedMessage` kartı eklendi.
- **Ekran 2 (`SalesReport`) & Ekran 3 (`PurchaseScreen`):**
  - Sıkışan yatay filtreler responsive CSS Grid'e (`.filterGrid`) taşındı.
  - Statik veri kullanılmadan doğrudan canlı OData satırlarından hesaplanan KPI özet kartları (Satış: `Listelenen / Satış Belgesi / Faturalanan / SAS`; Satınalma: `Listelenen SAS / Fatura Bekleyen / Faturalanan`) eklendi.
  - `Formatters.formatDisplayDate` ile `KayitTarihi` Türkçe `DD.MM.YYYY` formatına çekildi; mevcut V1 kayıtları için `GrupId || SiraNo` geçiş uyumluluğu eklendi.
- **Sıradaki Adım:** **Backend Faz 0 + Faz 1 + Faz 2** (ABAP Tablo, CDS, Abstract Entity, RAP BDEF/Behavior Pool ve Çok Kalemli SD/E-Fatura/MM Processor sınıfları).
- **Scroll & Geniş Tablo Düzeltmesi:** `cockpitAppContent` ve `tableCard` flex zincirinde `height: 100%` + `min-height: 0` düzeltilerek yatay/dikey scrollbar'ların her zaman görünür ve erişilebilir olması sağlandı; tüm alanlar ekstra görünüm butonu olmadan doğrudan tam tablo olarak listelenir.
- **Frontend Son Rötuşlar & V1 Temizliği:** `FileUploader` `.xlsx, .xls` destekli hale getirildi; `CockpitUpload` ekranına `Miktar > 0` / `Tutar >= 0` sayısal doğrulaması ve kısmi hata sonrası yalnızca başarısız grupları düzenleyip yeniden kaydetme (`_isCompleted` + `_syncEditedRowToContext`) eklendi; eski V1 dosyaları (`zcl_sd0015_*.clas.abap`, `zsd0015_grupici_fatura.*`, `UploadDialog.fragment.xml`) temizlendi.
- **Canlı OData V4 F4 Value Help Altyapısı (Frontend):**
  - `webapp/util/ValueHelpHelper.js` oluşturuldu ve `Component.js` (`openValueHelp`) üzerinden tüm ekranlara bağlandı (statik veri yok; 13 adet canlı OData V4 Value Help Entity Set'ine arama/filtrelemeli `SelectDialog` ile bağlanır).
  - F4 eklenen alanlar: **Ekran 1** (12 düzenlenebilir alan), **Ekran 2** (`Kaynak Şirket`, `Hedef Şirket` filtreleri), **Ekran 3** (`SAS No`, `Kaynak/Hedef Şirket`, `Malzeme` filtreleri + düzenlenebilir `Masraf Yeri / PYP / DK Hesabı`) ve **`SupplierInvoiceDialog`** (`Vergi Göstergesi`, `Masraf Yeri`, `PYP`, `DK Hesabı`).
  - Backend Faz 1 planına bu 13 Value Help Entity Set'inin `ZUI_SD0015_LOG_O4` servisinde expose edilmesi eklendi.
- **Console Hata & Uyarı Düzeltmeleri (OData V4 Binding + i18n Locale):**
  - `SalesReport.view.xml`, `PurchaseScreen.view.xml`, `CockpitUpload.view.xml` ve `Formatters.js`: OData V4 composite `visible` binding'lerindeki (`HATA / BAŞARILI is not a valid boolean value`) ve henüz V1 backend'de bulunmayan V3 alanlarındaki (`Type 'sap.ui.model.odata.type.Raw' does not support formatting`) tüm `FormatException` hataları `targetType: 'any'`, güvenli formatter'lar (`formatGroupKey`, `formatText`, `formatReadOnlyVisible`, `formatEditInputVisible`) ve two-way `Input` alanlarında `type: 'sap.ui.model.odata.type.String'` ile giderildi.
  - `manifest.json`: `sap.app.i18n` ve `sap.ui5.models.i18n.settings` içine `"supportedLocales": [""]` ve `"fallbackLocale": ""` eklenerek `fallback locale 'en'` uyarısı kapatıldı.
- **Tekil Dinamik F4 Value Help Mimarisi (`ZC_SD0015_VH_CE` + `ZCL_SD0015_VH_PRV`):**
  - 11 ayrı VH CDS yerine tek Custom Entity (`/ValueHelp`) + `VhType` & `SearchText` filtreli tek ABAP Query Provider (`ZCL_SD0015_VH_PRV`) mimarisine geçildi; `webapp/util/ValueHelpHelper.js` tek `/ValueHelp` endpoint'ine uyarlandı. Abstract Entity adı paket standardına uygun olarak `ZI_SD0015_INV_PARAM` belirlendi.

### 2026-11-30 — Faz 1 & Faz 2 Tamamlandı (Backend HMX 080 Aktivasyonu)
- **Aktifleştirilen Backend Nesneleri (`HMX 080` — `my440403-api.s4hana.cloud.sap`):**
  - `ZSD0015_T_LOG` (`LOG_UUID` key + 11 V3 kolonu; önceki 24 test kaydı temizlenerek key dönüşümü tamamlandı).
  - `ZI_SD0015_INV_PARAM`, `ZI_SD0015_LOG`, `ZC_SD0015_LOG`.
  - `ZC_SD0015_VH_CE` + `ZCL_SD0015_VH_PRV` (13 canlı F4 tipi tek `/ValueHelp` üzerinden) + `ZUI_SD0015_LOG_O4` (Service Definition & Service Binding Published: `LogReport` + `ValueHelp`).
  - `ZI_SD0015_LOG` & `ZC_SD0015_LOG` BDEF'leri.
  - `ZCL_SD0015_SD_PROCESSOR` (çok kalemli SD + RTC E-Fatura), `ZCL_SD0015_MM_PROCESSOR` (çok kalemli SAS + P/K + E-Fatura No + override PATCH + dinamik KDV + MM Muhasebe Belgesi), `ZBP_I_SD0015_LOG`.
- **Sıradaki Adım:** `ui5.yaml` hedef sistemini (`my440393` vs `my440403`) doğrulayıp uçtan uca **Faz 5** canlı testlerini (F4 Value Help'ler, Şablon İndir/Yükle/Düzenle/Kaydet, Satış Raporu, Satınalma Ekranı & Fatura Pop-up) çalıştırmak ve deploy etmek.
- **UI Sadeleştirme:** `SalesReport.view.xml`, `PurchaseScreen.view.xml` ve `SupplierInvoiceDialog.fragment.xml` içindeki gereksiz input/tarih placeholder'ları kaldırıldı.
- **Pop-Up Modernizasyonu & Tam Kayıt Detayı:** `RowDetailDialog.fragment.xml`, `SupplierInvoiceDialog.fragment.xml` ve `style.css` yeniden düzenlendi (`headerMode="Inline"` kesilmesiz sekmeler, ayırıcılı özet metrik blokları, tek satır `SimpleForm` etiketleri, dengeli pencere yüksekliği); `SalesReport` & `PurchaseScreen` detay açılışında tam OData kaydı (`$$ownRequest: true`) okunarak `UploadId`, `LogUuid`, `LocalCreatedBy/At` vb. alanların eksiksiz dolması sağlandı; çift tıklama/çift event kaynaklı `duplicate id 'detailTabBar'` hatası tekil fragment promise (`_pDetailDialog` / `_pInvoiceDialog`) ve tek `itemPress` bağlantısıyla giderildi.
- **Doğrudan OData V4 Çağrıları (`$direct`):** `manifest.json` varsayılan OData V4 modeline `"groupId": "$direct"` ve `"updateGroupId": "$direct"` eklenerek tüm isteklerin `$batch` yerine doğrudan ayrı HTTP çağrıları olarak izlenebilmesi sağlandı.

### 2026-12-02 — QA Uyumluluk, UI Cilalama ve %100 Spec Tamamlama
- **Frontend İyileştirmeleri:**
  - `ui5.yaml`: SAPUI5 CDN sürümü `version: "1.148.10"` olarak sabitlenerek `sap/ushell/utils/clone.js` 404 sürüm uyuşmazlığı giderildi.
  - `App.view.xml`: Sağ üstteki `SD0015 Kokpit` rozeti kaldırılarak navigasyon çubuğu sadeleştirildi.
  - `RowDetailDialog.fragment.xml` + `Formatters.js` (`formatTimestamp`): **Sistem Bilgileri** sekmesi kırılmasız monospace kart ızgarasına ve yerel `DD.MM.YYYY HH:mm:ss` tarih/saat formatına geçirildi; diğer sekmelerde `labelSpan="6"` ile etiket kesilmeleri kapatıldı.
  - `ConfirmProcessDialog.fragment.xml` & `ProcessResultDialog.fragment.xml` (`CockpitUpload.controller.js`): Standart İngilizce `MessageBox` (`Yes/No`, `Warning/OK`) yerine birbiriyle uyumlu modern Türkçe onay ve işlem sonucu dialogları eklendi.
- **Backend Güncellemeleri (Eclipse ADT'de Aktifleştirildi):**
  - `ZCL_SD0015_VH_PRV`: `MATERIAL`, `COST_CENTER`, `PROFIT_CENTER` için `ALPHA = OUT` ile baştaki sıfırlar temizlendi; malzeme F4'üne `ProductType` bilgisi eklendi.
  - `ZCL_SD0015_SD_PROCESSOR`: `to_Item -> ProductTaxClassification1` (`SatisVergiSinifi`), modül teyidiyle `ProductionPlant = HEDEF_UY`, dinamik `get_sales_division` (`I_CustomerSalesArea`), RTC E-Fatura `i_timeout = 5` ve `lv_mat_18` (`ALPHA = IN`) eklendi. QA (Client 100) üzerinde çok kalemli Satış Siparişi (`0000001033`) başarıyla oluşturuldu.
  - `ZCL_SD0015_MM_PROCESSOR`: `sync_po_account_for_invoice` (fatura öncesi pop-up override veya Ekran 3 tablo değişikliklerini SAS kalemlerine PATCH etme) ve `lv_mat_18` eklendi.
  - `ZBP_I_SD0015_LOG`: `enrichMasterData` içinde `lv_mat_18` ve `Hedef ÜY` öncelikli `ProfitCenter` okuma eklendi.
- **Kalan Son Adımlar (Faz 5):** QA'da `0000001033` pricing/vergi sınıfı kontrolü sonrası uçtan uca **SD → SAS → Ekran 3 Düzenleme → Satınalma Faturası (MIRO)** testi → `ZCL_SD0015_TMP_CLEAN` temizliği → `ui5-deploy.yaml` & `metadata.xml` kontrolü → `npm run build` / `npm run deploy`.

### 2026-12-03 — QA Revizyonları (Sabit ZGRP, Filtreli Satış Raporu, Mükerrer Excel Engeli & EN API Dili)
- **QA SD/MM Modül Doğrulamaları (Aktif — `HPH/100`):**
  - `ZCL_SD0015_SD_PROCESSOR` & `ZCL_SD0015_MM_PROCESSOR`: Tüm HTTP CSRF + `POST`/`PATCH` çağrılarına `sap-language=EN` + `Accept-Language: en` eklenerek TR oturumunda yaşanan `"TR dilinde birim PC yaratılmadı."` hatası kalıcı olarak çözüldü.
  - `ZCL_SD0015_SD_PROCESSOR`: Modül teyidi doğrultusunda `SoldToParty = KAYNAK_SIRKET` ve `ProductionPlant = HEDEF_UY` ile QA (`HPH/100`) üzerinde Satış Siparişi ve Satış Faturası başarıyla oluşturuldu.
- **Madde 1 — Belge Türü Excel'den Kaldırıldı, Sabit `"ZGRP"`:**
  - **Frontend:** `ExcelHelper.js` (şablon 17 kolona indirildi; `mapExcelRow` sabit `SatisBelgeTuru: "ZGRP"`), `CockpitUpload.controller.js` (`_buildRowPayload` sabit `"ZGRP"`, edit listesinden çıkarıldı), `CockpitUpload.view.xml` (salt okunur `<Text>`), `i18n.properties` (`17 kolonluk`).
  - **Backend:** `ZBP_I_SD0015_LOG` (`enrichmasterdata` sabit `'ZGRP'`) ve `ZCL_SD0015_SD_PROCESSOR` (`ls_so_req-salesordertype = 'ZGRP'`).
- **Madde 3 — Satış Raporu Açılışta Boş, Filtreyle Yüklenir:**
  - `SalesReport.view.xml` & `SalesReport.controller.js`: `/LogReport` binding `suspended: true` yapıldı; açılışta `IllustratedMessage` (`sapIllus-BeforeSearch`) gösterilir; `Kaynak Şirket`, `Hedef Şirket` veya `Kayıt Tarihi` filtrelerinden en az biri girilip `Filtrele`ye basıldığında veri çekilir; `Temizle` ekranı tekrar başlangıç durumuna döndürür.
- **Madde 4 — Aynı Excel Tekrar Yüklenemesin (SHA-256 `FileHash` Koruması):**
  - **Frontend:** `ExcelHelper.js` (`computeRowsFingerprint` ile satır verilerinden 64 karakter SHA-256 özet) + `CockpitUpload.controller.js` (`_findProcessedDuplicateUpload` ile dosya seçiminde ve kaydetmeden önce `/LogReport` sorgusu; daha önce belge üretmiş aynı Excel'i engeller, sıfır belgeyle başarısız olanları tekrar denemeye izin verir).
  - **Backend (6 Adımlı ADT Güncellemesi):** `ZSD0015_T_LOG` (`file_hash : abap.char(64)`), `ZI_SD0015_LOG` DDLS & BDEF (`FileHash`), `ZC_SD0015_LOG` DDLS (`@UI.hidden: true FileHash`), `ZBP_I_SD0015_LOG` (`map_row_to_log` + `processgroupflow` içi çift katmanlı mükerrer Excel engeli).
- **Madde 5 — Excel Zorunlu Alan Doğrulaması (15 Zorunlu / 2 Opsiyonel):**
  - `ExcelHelper.js`, `CockpitUpload.controller.js`, `CockpitUpload.view.xml`: `Satış Kâr Merkezi` ve `PYP Satış` opsiyonel bırakıldı (`Satış Belge Türü` Excel'den kaldırılıp sabit `"ZGRP"`). Kalan 15 Excel kolonu (`Grup Id`, `Kalem`, `Kaynak Şirket`, `Satınalma Grubu`, `Hedef Şirket`, `Satış Org`, `Dağıtım Kanalı`, `Kayıt Tarihi`, `Malzeme`, `Miktar > 0`, `Satış Vergi Sınıfı`, `Satınalma Masraf Yeri`, `Defterikebir Hesabı`, `Tutar > 0`, `Para Birimi`) hem yükleme anında hem düzenleme/kaydetme anında zorunlu doğrulanır; boş `Kayıt Tarihi`/`Miktar`/`Tutar`/`Para Birimi` için sessiz varsayılan atama kaldırıldı; eksik satırlar ve düzenleme modundaki boş zorunlu hücreler kırmızı vurgulanır.
- **Madde 6 — Satış Raporu, Ekran 1 & Detay Pop-Up Tanım Alanları (7 Salt-Okunur Tanım Kolonu):**
  - **Backend (2 ADT Nesnesi — Aktif):** Yeni SADL Virtual Element hesaplayıcı sınıfı `ZCL_SD0015_LOG_CALC` (`if_sadl_exit_calc_element_read`) + `ZC_SD0015_LOG` üzerine 7 sanal alan (`KaynakSirketTanim`, `HedefSirketTanim`, `MusteriTanim`, `SatisOrgTanim`, `DagitimKanaliTanim`, `SatisBelgeTuruTanim = 'Grupiçi Faturalaşma'`, `MalzemeTanim`). Toplu `FOR ALL ENTRIES` sorguları, `ALPHA = IN` (10/18 karakter) dönüşümü ve TR → EN dil önceliği ile çalışır.
  - **Frontend:** `SalesReport.view.xml` & `SalesReport.controller.js`, `CockpitUpload.view.xml` & `CockpitUpload.controller.js` (`/ValueHelp` üzerinden yükleme anında canlı ön-doldurma + kayıt sonrası backend eşitleme, salt okunur), `RowDetailDialog.fragment.xml` & `Formatters.js`, `i18n.properties`.
- **Madde 7 — Satış Vergi Sınıfı (`TTX1`) F4 Search Help:**
  - `ValueHelpHelper.js`, `CockpitUpload.view.xml`, `i18n.properties`: `Satış Vergi Sınıfı` alanına `TTX1` aktif kodlarını (`0..8`: `Vergisiz`, `%1`, `%10`, `%20`, `%20KDV 2/10..9/10 Tevkifat`) listeleyen anlık aramalı F4 Search Help eklendi (`Kullanılmayacak` kodları hariç tutuldu; ek backend değişikliği gerekmez).
- **Madde 8 — Otomatik Artan Tekil Grup Id (Seçenek 1):**
  - `CockpitUpload.controller.js`: Kullanıcı Excel'de çok kalemli gruplama için yine `1, 1, 2` yazabilir; ilk kaydetme anında `/LogReport` üzerinden mevcut en büyük sayısal `GrupId` okunur ve her benzersiz gruba kaldığı yerden tekil artan `GrupId` atanır (`FileHash` yeniden numaralanmadan önce hesaplandığı için mükerrer Excel engeli korunur, kısmi hata sonrası yeniden denemede mevcut `GrupId` sabit kalır).
- **TR/EN Ölçü Birimi 3 Katmanlı Koruması (`ZCL_SD0015_SD_PROCESSOR` & `ZCL_SD0015_MM_PROCESSOR`):**
  - Tüm CSRF ve POST/PATCH çağrılarına `sap-language` HTTP header'ı, `content-language` yanıt dili algılaması ve birim-dil hatasında (`ADT` ↔ `PC`) otomatik 1 kez yeniden deneme mekanizması eklendi.
- **Madde 9 — Grup İçi Şirket Tutarlılığı, PYP-Masraf Yeri Kuralı & SAS Hesap Tayini Koruması:**
  - `ExcelHelper.js` & `CockpitUpload.view.xml`: Aynı `Grup Id` içindeki satırlarda farklı `Kaynak Şirket` veya farklı `Hedef Şirket` olması engellendi; `Satınalma Masraf Yeri` (K) veya `PYP` (P) alanlarından en az birinin dolu olması zorunlu tutuldu (`Defterikebir Hesabı` ve `Satış Kâr Merkezi` opsiyonel); PYP dolu gelen satırlarda düzenleme modunda `Satınalma Masraf Yeri` alanı edite kapatıldı (`enabled="false"`).
  - `ZCL_SD0015_MM_PROCESSOR`: `extract_error_message` 10 alt mesaja kadar tarayıp genel özet/tarih uyarılarını sona bırakacak şekilde geliştirildi.
- **Madde 10 — `Satınalma PYP` Kolonunun Excel Şablonu, Ekran 1 & Satış Raporuna Eklenmesi:**
  - `ExcelHelper.js`, `CockpitUpload.view.xml`, `CockpitUpload.controller.js`, `SalesReport.view.xml`, `SalesReport.controller.js`, `i18n.properties`: `Satınalma PYP` (`SatinalmaPyp`) kolonu V3 Excel şablonuna (18 kolon), Ekran 1'e (F4 WBS destekli + doluysa Masraf Yeri kilitli), Satış Raporu'na ve tüm Excel dışa aktarımlarına eklendi. Backend `ZSD0015_T_LOG`, CDS, BDEF, `ZBP_I_SD0015_LOG` ve `ZCL_SD0015_MM_PROCESSOR` zaten `satinalma_pyp` alanını destekleyip MM SAS API'sine `WBSElementExternalID` (`AccountAssignmentCategory = 'P'`) olarak gönderdiği için ek backend değişikliği gerekmedi.
