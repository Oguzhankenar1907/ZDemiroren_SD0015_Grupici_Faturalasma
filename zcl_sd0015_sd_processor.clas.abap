CLASS zcl_sd0015_sd_processor DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC .

  PUBLIC SECTION.

    TYPES:
      BEGIN OF ty_sd_result,
        sales_order TYPE c LENGTH 10,
        billing_doc TYPE c LENGTH 10,
        acc_doc     TYPE c LENGTH 10,
        success     TYPE abap_boolean,
        message     TYPE string,
      END OF ty_sd_result.

    CONSTANTS:
      c_scenario TYPE if_com_management=>ty_cscn_id         VALUE 'ZSD0015_SELF_CSCN',
      c_service  TYPE if_com_management=>ty_cscn_outb_srv_id VALUE 'ZSD0015_SELF_API_REST'.

    "! Satış Siparişi oluşturur
    METHODS create_sales_order
      IMPORTING
        is_log          TYPE zsd0015_t_log
      EXPORTING
        ev_message      TYPE string
      RETURNING
        VALUE(rv_so_no) TYPE zsd0015_t_log-satis_belgesi.

    "! Satış Faturası oluşturur
    METHODS create_billing_document
      IMPORTING
        iv_sales_order     TYPE zsd0015_t_log-satis_belgesi
      EXPORTING
        ev_message         TYPE string
      RETURNING
        VALUE(rv_bill_doc) TYPE zsd0015_t_log-satis_faturasi.

    "! CDS I_BillingDocument üzerinden Muhasebe Belgesini okur
    METHODS get_accounting_document
      IMPORTING
        iv_billing_doc    TYPE zsd0015_t_log-satis_faturasi
      RETURNING
        VALUE(rv_acc_doc) TYPE zsd0015_t_log-satis_muhasebe_belgesi.

    "! Sipariş + Fatura + Muhasebe belgesi adımlarını ardışık çalıştırır
    METHODS process_full_sd_flow
      IMPORTING
        is_log           TYPE zsd0015_t_log
      RETURNING
        VALUE(rs_result) TYPE ty_sd_result.

  PROTECTED SECTION.
  PRIVATE SECTION.

    TYPES:
      BEGIN OF ty_so_resp_d,
        salesorder TYPE string,
      END OF ty_so_resp_d,
      BEGIN OF ty_so_resp,
        d TYPE ty_so_resp_d,
      END OF ty_so_resp,

      BEGIN OF ty_bill_resp_d,
        billingdocument TYPE string,
      END OF ty_bill_resp_d,
      BEGIN OF ty_bill_resp,
        d TYPE ty_bill_resp_d,
      END OF ty_bill_resp.

    METHODS get_http_client
      RETURNING
        VALUE(ro_client) TYPE REF TO if_web_http_client
      RAISING
        cx_static_check.

    METHODS extract_error_message
      IMPORTING
        iv_body       TYPE string
      RETURNING
        VALUE(rv_msg) TYPE string.

ENDCLASS.



CLASS zcl_sd0015_sd_processor IMPLEMENTATION.

  METHOD process_full_sd_flow.
    rs_result-success = abap_false.

    " 1. Adım: Satış Siparişi Yarat
    rs_result-sales_order = create_sales_order(
      EXPORTING
        is_log     = is_log
      IMPORTING
        ev_message = rs_result-message
    ).

    IF rs_result-sales_order IS INITIAL.
      IF rs_result-message IS INITIAL.
        rs_result-message = 'Satış siparişi numarası alınamadı.'.
      ENDIF.
      RETURN.
    ENDIF.

    " 2. Adım: Satış Faturası Yarat
    rs_result-billing_doc = create_billing_document(
      EXPORTING
        iv_sales_order = rs_result-sales_order
      IMPORTING
        ev_message     = rs_result-message
    ).

    IF rs_result-billing_doc IS INITIAL.
      IF rs_result-message IS INITIAL.
        rs_result-message = |Sipariş ({ rs_result-sales_order }) oluştu fakat fatura yaratılamadı.|.
      ELSE.
        rs_result-message = |Sipariş ({ rs_result-sales_order }) oluştu. Fatura: { rs_result-message }|.
      ENDIF.
      IF strlen( rs_result-message ) > 250.
        rs_result-message = rs_result-message(250).
      ENDIF.
      RETURN.
    ENDIF.

    " 3. Adım: Muhasebe Belgesini CDS'ten oku
    rs_result-acc_doc = get_accounting_document( rs_result-billing_doc ).

    rs_result-success = abap_true.
    rs_result-message = 'BAŞARILI'.
  ENDMETHOD.


  METHOD create_sales_order.
    CLEAR: rv_so_no, ev_message.

    TRY.
        DATA(lo_client) = get_http_client( ).

        " 1. CSRF Token Al
        DATA(lo_csrf_req) = lo_client->get_http_request( ).
        lo_csrf_req->set_uri_path( '/sap/opu/odata/sap/API_SALES_ORDER_SRV/$metadata' ).
        lo_csrf_req->set_header_field( i_name = 'x-csrf-token' i_value = 'fetch' ).
        DATA(lo_csrf_resp) = lo_client->execute( if_web_http_client=>get ).
        DATA(lv_csrf_token) = lo_csrf_resp->get_header_field( 'x-csrf-token' ).

        " 2. Satış Siparişi POST İsteği
        DATA(lo_request) = lo_client->get_http_request( ).
        lo_request->set_uri_path( '/sap/opu/odata/sap/API_SALES_ORDER_SRV/A_SalesOrder' ).
        lo_request->set_header_field( i_name = 'x-csrf-token' i_value = lv_csrf_token ).
        lo_request->set_header_field( i_name = 'Content-Type' i_value = 'application/json' ).
        lo_request->set_header_field( i_name = 'Accept'       i_value = 'application/json' ).

        " Formatlamalar (JSON standart dot formatı)
        DATA(lv_qty)   = |{ is_log-miktar NUMBER = RAW }|. CONDENSE lv_qty.
        REPLACE ALL OCCURRENCES OF ',' IN lv_qty WITH '.'.

        DATA(lv_price) = |{ is_log-tutar NUMBER = RAW }|.  CONDENSE lv_price.
        REPLACE ALL OCCURRENCES OF ',' IN lv_price WITH '.'.

        DATA(lv_date)  = |{ is_log-kayit_tarihi(4) }-{ is_log-kayit_tarihi+4(2) }-{ is_log-kayit_tarihi+6(2) }T00:00:00|.

        " Sipariş JSON Payload'ı (Spektteki SIPARIS_API tablosuna birebir uygun)
        DATA(lv_body) =
          |\{| &&
          |  "SalesOrderType": "{ is_log-satis_belge_turu }",| &&
          |  "SalesOrganization": "{ is_log-satis_org }",| &&
          |  "DistributionChannel": "{ is_log-dagitim_kanali }",| &&
          |  "OrganizationDivision": "10",| &&
          |  "SoldToParty": "{ is_log-kaynak_sirket }",| &&
          |  "PurchaseOrderByCustomer": "GRUPICI-{ is_log-sira_no }",| &&
          |  "SalesOrderDate": "{ lv_date }",| &&
          |  "TransactionCurrency": "{ is_log-para_birimi }",| &&
          |  "to_Item": [| &&
          |    \{| &&
          |      "SalesOrderItem": "10",| &&
          |      "Material": "{ is_log-malzeme }",| &&
          |      "RequestedQuantity": "{ lv_qty }",| &&
          |      "RequestedQuantityUnit": "PC",| &&
          |      "WBSElement": "{ is_log-pyp }",| &&
          |      "ProfitCenter": "{ is_log-satis_kar_merkezi }",| &&
          |      "ProductionPlant": "{ is_log-kaynak_uy }",| &&
          |      "to_PricingElement": [| &&
          |        \{| &&
          |          "ConditionType": "ZFYT",| &&
          |          "ConditionRateValue": "{ lv_price }",| &&
          |          "ConditionCurrency": "{ is_log-para_birimi }"| &&
          |        \}| &&
          |      ]| &&
          |    \}| &&
          |  ]| &&
          |\}|.

        lo_request->set_text( lv_body ).

        DATA(lo_response) = lo_client->execute( if_web_http_client=>post ).
        DATA(lv_status) = lo_response->get_status( )-code.
        DATA(lv_resp_body) = lo_response->get_text( ).

        IF lv_status = 201 OR lv_status = 200.
          DATA ls_so_resp TYPE ty_so_resp.
          xco_cp_json=>data->from_string( lv_resp_body )->write_to( REF #( ls_so_resp ) ).
          rv_so_no = |{ ls_so_resp-d-salesorder ALPHA = IN }|.
        ELSE.
          ev_message = extract_error_message( lv_resp_body ).
          IF ev_message IS INITIAL.
            ev_message = |HTTP { lv_status }: { lv_resp_body }|.
          ENDIF.
          IF strlen( ev_message ) > 250.
            ev_message = ev_message(250).
          ENDIF.
        ENDIF.

      CATCH cx_root INTO DATA(lx_err).
        ev_message = lx_err->get_text( ).
    ENDTRY.
  ENDMETHOD.


  METHOD create_billing_document.
    CLEAR: rv_bill_doc, ev_message.

    TRY.
        DATA(lo_client) = get_http_client( ).

        " 1. CSRF Token Al (OData V4 Billing Document)
        DATA(lo_csrf_req) = lo_client->get_http_request( ).
        lo_csrf_req->set_uri_path( '/sap/opu/odata4/sap/api_billingdocument/srvd_a2x/sap/billingdocument/0001/$metadata' ).
        lo_csrf_req->set_header_field( i_name = 'x-csrf-token' i_value = 'fetch' ).
        DATA(lo_csrf_resp) = lo_client->execute( if_web_http_client=>get ).
        DATA(lv_csrf_token) = lo_csrf_resp->get_header_field( 'x-csrf-token' ).

        " 2. Fatura POST İsteği (CreateFromSDDocument Action)
        DATA(lo_request) = lo_client->get_http_request( ).
        lo_request->set_uri_path( '/sap/opu/odata4/sap/api_billingdocument/srvd_a2x/sap/billingdocument/0001/BillingDocument/SAP__self.CreateFromSDDocument' ).
        lo_request->set_header_field( i_name = 'x-csrf-token' i_value = lv_csrf_token ).
        lo_request->set_header_field( i_name = 'Content-Type' i_value = 'application/json' ).
        lo_request->set_header_field( i_name = 'Accept'       i_value = 'application/json' ).

        DATA(lv_so_padded) = |{ iv_sales_order ALPHA = IN }|.

        DATA(lv_body) =
          |\{| &&
          |  "_Reference": [| &&
          |    \{| &&
          |      "SDDocument": "{ lv_so_padded }"| &&
          |    \}| &&
          |  ]| &&
          |\}|.

        lo_request->set_text( lv_body ).

        DATA(lo_response) = lo_client->execute( if_web_http_client=>post ).
        DATA(lv_status) = lo_response->get_status( )-code.
        DATA(lv_resp_body) = lo_response->get_text( ).

        IF lv_status = 201 OR lv_status = 200.
          " BillingDocument değerini yanıttan çek
          IF lv_resp_body CS '"BillingDocument"'.
            DATA(lv_after_bd) = substring_after( val = lv_resp_body sub = '"BillingDocument"' ).
            SPLIT lv_after_bd AT '"' INTO DATA(lv_b1) DATA(lv_b2) DATA(lv_b3).
            IF lv_b2 IS NOT INITIAL.
              rv_bill_doc = |{ lv_b2 ALPHA = IN }|.
            ENDIF.
          ENDIF.

          IF rv_bill_doc IS INITIAL.
            ev_message = 'Fatura oluşturuldu fakat belge numarası okunamadı.'.
          ENDIF.
        ELSE.
          ev_message = extract_error_message( lv_resp_body ).
          IF ev_message IS INITIAL.
            ev_message = |HTTP { lv_status }: { lv_resp_body }|.
          ENDIF.
          IF strlen( ev_message ) > 250.
            ev_message = ev_message(250).
          ENDIF.
        ENDIF.

      CATCH cx_root INTO DATA(lx_err).
        ev_message = lx_err->get_text( ).
    ENDTRY.
  ENDMETHOD.


  METHOD get_accounting_document.
    DATA(lv_bill_doc_padded) = |{ iv_billing_doc ALPHA = IN }|.
    DATA(lv_bill_doc_raw)    = |{ iv_billing_doc ALPHA = OUT }|.
    DATA(lv_like)            = |%{ lv_bill_doc_raw }%|.

    " 1. Öncelik: I_BillingDocument üzerinden oku
    SELECT SINGLE AccountingDocument
      FROM I_BillingDocument
      WHERE BillingDocument = @lv_bill_doc_padded
      INTO @rv_acc_doc.

    " 2. Öncelik: I_JournalEntry (BKPF) referans VBRK üzerinden oku
    IF rv_acc_doc IS INITIAL.
      SELECT SINGLE AccountingDocument
        FROM I_JournalEntry
        WHERE ReferenceDocumentType     = 'VBRK'
          AND ( OriginalReferenceDocument = @lv_bill_doc_padded
             OR OriginalReferenceDocument = @lv_bill_doc_raw
             OR OriginalReferenceDocument LIKE @lv_like )
        INTO @rv_acc_doc.
    ENDIF.
  ENDMETHOD.


  METHOD extract_error_message.
    CLEAR rv_msg.

    " 1. XML kontrolü: <message...>HATA METNİ</message>
    IF iv_body CS '<message' AND iv_body CS '</message>'.
      DATA(lv_after_tag) = substring_after( val = iv_body sub = '<message' ).
      IF lv_after_tag CS '>'.
        DATA(lv_content) = substring_after( val = lv_after_tag sub = '>' ).
        rv_msg = substring_before( val = lv_content sub = '</message>' ).
        IF rv_msg IS NOT INITIAL.
          RETURN.
        ENDIF.
      ENDIF.
    ENDIF.

    " 2. JSON kontrolü: "value" : "HATA METNİ"
    IF iv_body CS '"value"'.
      DATA(lv_after_val) = substring_after( val = iv_body sub = '"value"' ).
      SPLIT lv_after_val AT '"' INTO DATA(lv_d1) DATA(lv_d2) DATA(lv_d3).
      IF lv_d2 IS NOT INITIAL.
        rv_msg = lv_d2.
        RETURN.
      ENDIF.
    ENDIF.

    " 3. JSON kontrolü: "message" : "HATA METNİ"
    IF iv_body CS '"message"'.
      DATA(lv_after_msg) = substring_after( val = iv_body sub = '"message"' ).
      SPLIT lv_after_msg AT '"' INTO DATA(lv_m1) DATA(lv_m2) DATA(lv_m3).
      IF lv_m2 IS NOT INITIAL.
        rv_msg = lv_m2.
        RETURN.
      ENDIF.
    ENDIF.

    " 4. Fallback: Body'nin kendisi (eğer 200 karakterden kısaysa veya ilk kısmı)
    IF iv_body IS NOT INITIAL.
      rv_msg = iv_body.
      IF strlen( rv_msg ) > 200.
        rv_msg = rv_msg(200).
      ENDIF.
    ENDIF.
  ENDMETHOD.


  METHOD get_http_client.
    DATA(lo_dest) = cl_http_destination_provider=>create_by_comm_arrangement(
      comm_scenario  = c_scenario
      service_id     = c_service
      comm_system_id = 'ZCS_INTEGRATION_SYSTEM_OUT'
    ).

    ro_client = cl_web_http_client_manager=>create_by_http_destination( lo_dest ).
  ENDMETHOD.

ENDCLASS.
