CLASS zcl_sd0015_mm_processor DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC .

  PUBLIC SECTION.

    TYPES:
      BEGIN OF ty_mm_result,
        purchase_order   TYPE c LENGTH 10,
        supplier_invoice TYPE c LENGTH 10,
        success          TYPE abap_boolean,
        message          TYPE string,
      END OF ty_mm_result.

    CONSTANTS:
      c_scenario TYPE if_com_management=>ty_cscn_id         VALUE 'ZSD0015_SELF_CSCN',
      c_service  TYPE if_com_management=>ty_cscn_outb_srv_id VALUE 'ZSD0015_SELF_API_REST'.

    "! Satınalma Siparişi (SAS) oluşturur (OData V4)
    METHODS create_purchase_order
      IMPORTING
        is_log          TYPE zsd0015_t_log
      EXPORTING
        ev_message      TYPE string
      RETURNING
        VALUE(rv_po_no) TYPE zsd0015_t_log-satinalma_belgesi.

    "! Satınalma Faturası oluşturur (OData V2)
    METHODS create_supplier_invoice
      IMPORTING
        is_log           TYPE zsd0015_t_log
        iv_po_no         TYPE zsd0015_t_log-satinalma_belgesi
      EXPORTING
        ev_message       TYPE string
      RETURNING
        VALUE(rv_inv_no) TYPE zsd0015_t_log-satinalma_faturasi.

    "! SAS + Fatura adımlarını ardışık çalıştırır
    METHODS process_full_mm_flow
      IMPORTING
        is_log           TYPE zsd0015_t_log
      RETURNING
        VALUE(rs_result) TYPE ty_mm_result.

  PROTECTED SECTION.
  PRIVATE SECTION.

    TYPES:
      " OData V4 Yanıtı (d yapısı olmadan doğrudan döner)
      BEGIN OF ty_po_resp,
        purchaseorder TYPE string,
      END OF ty_po_resp,

      " OData V2 Fatura Yanıtı
      BEGIN OF ty_inv_resp_d,
        supplierinvoice TYPE string,
      END OF ty_inv_resp_d,
      BEGIN OF ty_inv_resp,
        d TYPE ty_inv_resp_d,
      END OF ty_inv_resp.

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



CLASS zcl_sd0015_mm_processor IMPLEMENTATION.

  METHOD process_full_mm_flow.
    rs_result-success = abap_false.

    " 1. Adım: Satınalma Siparişi (SAS) Yarat
    rs_result-purchase_order = create_purchase_order(
      EXPORTING
        is_log     = is_log
      IMPORTING
        ev_message = rs_result-message
    ).

    IF rs_result-purchase_order IS INITIAL.
      IF rs_result-message IS INITIAL.
        rs_result-message = 'Satınalma siparişi (SAS) oluşturulamadı.'.
      ENDIF.
      RETURN.
    ENDIF.

    " 2. Adım: Satınalma Faturası Yarat
    rs_result-supplier_invoice = create_supplier_invoice(
      EXPORTING
        is_log     = is_log
        iv_po_no   = rs_result-purchase_order
      IMPORTING
        ev_message = rs_result-message
    ).

    IF rs_result-supplier_invoice IS INITIAL.
      IF rs_result-message IS INITIAL.
        rs_result-message = |SAS ({ rs_result-purchase_order }) oluştu fakat fatura yaratılamadı.|.
      ELSE.
        rs_result-message = |SAS ({ rs_result-purchase_order }) oluştu. Fatura: { rs_result-message }|.
      ENDIF.
      IF strlen( rs_result-message ) > 250.
        rs_result-message = rs_result-message(250).
      ENDIF.
      RETURN.
    ENDIF.

    rs_result-success = abap_true.
    rs_result-message = 'BAŞARILI'.
  ENDMETHOD.


  METHOD create_purchase_order.
    CLEAR: rv_po_no, ev_message.

    TRY.
        DATA(lo_client) = get_http_client( ).

        " 1. CSRF Token Al (OData V4)
        DATA(lo_csrf_req) = lo_client->get_http_request( ).
        lo_csrf_req->set_uri_path( '/sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001/$metadata' ).
        lo_csrf_req->set_header_field( i_name = 'x-csrf-token' i_value = 'fetch' ).
        DATA(lo_csrf_resp) = lo_client->execute( if_web_http_client=>get ).
        DATA(lv_csrf_token) = lo_csrf_resp->get_header_field( 'x-csrf-token' ).

        " 2. SAS POST İsteği
        DATA(lo_request) = lo_client->get_http_request( ).
        lo_request->set_uri_path( '/sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001/PurchaseOrder' ).
        lo_request->set_header_field( i_name = 'x-csrf-token' i_value = lv_csrf_token ).
        lo_request->set_header_field( i_name = 'Content-Type' i_value = 'application/json' ).
        lo_request->set_header_field( i_name = 'Accept'       i_value = 'application/json' ).

        DATA(lv_qty)   = |{ is_log-miktar NUMBER = RAW }|. CONDENSE lv_qty.
        REPLACE ALL OCCURRENCES OF ',' IN lv_qty WITH '.'.

        DATA(lv_price) = |{ is_log-tutar NUMBER = RAW }|.  CONDENSE lv_price.
        REPLACE ALL OCCURRENCES OF ',' IN lv_price WITH '.'.

        DATA(lv_date)  = |{ is_log-kayit_tarihi(4) }-{ is_log-kayit_tarihi+4(2) }-{ is_log-kayit_tarihi+6(2) }|.

        DATA(lv_gl_acc) = |{ is_log-defterikebir_hesabi ALPHA = IN }|.
        CONDENSE lv_gl_acc.

        DATA(lv_satinalma_pyp) = |{ is_log-satinalma_pyp }|.
        CONDENSE lv_satinalma_pyp.

        " Spektteki SAS JSON Payload'ı
        DATA(lv_body) =
          |\{| &&
          |  "PurchaseOrderType": "Z001",| &&
          |  "PurchasingOrganization": "1000",| &&
          |  "CompanyCode": "{ is_log-hedef_sirket }",| &&
          |  "Supplier": "{ is_log-hedef_sirket }",| &&
          |  "PurchasingGroup": "{ is_log-satinalma_grubu }",| &&
          |  "DocumentCurrency": "{ is_log-para_birimi }",| &&
          |  "_PurchaseOrderItem": [| &&
          |    \{| &&
          |      "PurchaseOrderItem": "10",| &&
          |      "Material": "{ is_log-malzeme }",| &&
          |      "AccountAssignmentCategory": "P",| &&
          |      "OrderQuantity": { lv_qty },| &&
          |      "Plant": "{ is_log-hedef_uy }",| &&
          |      "OrderPriceUnit": "PC",| &&
          |      "PurchaseOrderQuantityUnit": "PC",| &&
          |      "DocumentCurrency": "{ is_log-para_birimi }",| &&
          |      "NetPriceAmount": { lv_price },| &&
          |      "GoodsReceiptIsNonValuated": true,| &&
          |      "TaxCode": "IC",| &&
          |      "_PurchaseOrderScheduleLineTP": [| &&
          |        \{| &&
          |          "ScheduleLine": "1",| &&
          |          "ScheduleLineDeliveryDate": "{ lv_date }"| &&
          |        \}| &&
          |      ],| &&
          |      "_PurOrdAccountAssignment": [| &&
          |        \{| &&
          |          "AccountAssignmentNumber": "1",| &&
          |          "WBSElementExternalID": "{ lv_satinalma_pyp }",| &&
          |          "GLAccount": "{ lv_gl_acc }"| &&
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
          DATA ls_po_resp TYPE ty_po_resp.
          xco_cp_json=>data->from_string( lv_resp_body )->write_to( REF #( ls_po_resp ) ).
          rv_po_no = |{ ls_po_resp-purchaseorder ALPHA = IN }|.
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


  METHOD create_supplier_invoice.
    CLEAR: rv_inv_no, ev_message.

    TRY.
        DATA(lo_client) = get_http_client( ).

        " 1. CSRF Token Al (OData V2)
        DATA(lo_csrf_req) = lo_client->get_http_request( ).
        lo_csrf_req->set_uri_path( '/sap/opu/odata/sap/API_SUPPLIERINVOICE_PROCESS_SRV/$metadata' ).
        lo_csrf_req->set_header_field( i_name = 'x-csrf-token' i_value = 'fetch' ).
        DATA(lo_csrf_resp) = lo_client->execute( if_web_http_client=>get ).
        DATA(lv_csrf_token) = lo_csrf_resp->get_header_field( 'x-csrf-token' ).

        " 2. Tedarikçi Faturası POST İsteği
        DATA(lo_request) = lo_client->get_http_request( ).
        lo_request->set_uri_path( '/sap/opu/odata/sap/API_SUPPLIERINVOICE_PROCESS_SRV/A_SupplierInvoice' ).
        lo_request->set_header_field( i_name = 'x-csrf-token' i_value = lv_csrf_token ).
        lo_request->set_header_field( i_name = 'Content-Type' i_value = 'application/json' ).
        lo_request->set_header_field( i_name = 'Accept'       i_value = 'application/json' ).

        DATA(lv_po_padded) = |{ iv_po_no ALPHA = IN }|.
        DATA(lv_qty)   = |{ is_log-miktar NUMBER = RAW }|. CONDENSE lv_qty.
        REPLACE ALL OCCURRENCES OF ',' IN lv_qty WITH '.'.

        " Kalem tutarı = Miktar * Tutar
        DATA(lv_item_amount_val) = is_log-miktar * is_log-tutar.
        DATA(lv_item_amount) = |{ lv_item_amount_val NUMBER = RAW }|. CONDENSE lv_item_amount.
        REPLACE ALL OCCURRENCES OF ',' IN lv_item_amount WITH '.'.

        DATA(lv_date) = |{ is_log-kayit_tarihi(4) }-{ is_log-kayit_tarihi+4(2) }-{ is_log-kayit_tarihi+6(2) }T00:00:00|.

        DATA(lv_ref_inv) = |INV{ is_log-hedef_sirket }{ is_log-kayit_tarihi }{ is_log-sira_no }|.
        IF strlen( lv_ref_inv ) > 16.
          lv_ref_inv = lv_ref_inv(16).
        ENDIF.

        " Spektteki Fatura JSON Payload'ı
        DATA(lv_body) =
          |\{| &&
          |  "CompanyCode": "{ is_log-hedef_sirket }",| &&
          |  "DocumentDate": "{ lv_date }",| &&
          |  "PostingDate": "{ lv_date }",| &&
          |  "SupplierInvoiceIDByInvcgParty": "{ lv_ref_inv }",| &&
          |  "InvoicingParty": "{ is_log-hedef_sirket }",| &&
          |  "DocumentCurrency": "{ is_log-para_birimi }",| &&
          |  "InvoiceGrossAmount": "{ lv_item_amount }",| &&
          |  "TaxIsCalculatedAutomatically": true,| &&
          |  "TaxDeterminationDate": "{ lv_date }",| &&
          |  "to_SuplrInvcItemPurOrdRef": [| &&
          |    \{| &&
          |      "SupplierInvoiceItem": "1",| &&
          |      "PurchaseOrder": "{ lv_po_padded }",| &&
          |      "PurchaseOrderItem": "10",| &&
          |      "TaxCode": "IC",| &&
          |      "DocumentCurrency": "{ is_log-para_birimi }",| &&
          |      "SupplierInvoiceItemAmount": "{ lv_item_amount }",| &&
          |      "QuantityInPurchaseOrderUnit": "{ lv_qty }"| &&
          |    \}| &&
          |  ]| &&
          |\}|.

        lo_request->set_text( lv_body ).

        DATA(lo_response) = lo_client->execute( if_web_http_client=>post ).
        DATA(lv_status) = lo_response->get_status( )-code.
        DATA(lv_resp_body) = lo_response->get_text( ).

        IF lv_status = 201 OR lv_status = 200.
          DATA ls_inv_resp TYPE ty_inv_resp.
          xco_cp_json=>data->from_string( lv_resp_body )->write_to( REF #( ls_inv_resp ) ).
          rv_inv_no = |{ ls_inv_resp-d-supplierinvoice ALPHA = IN }|.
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

    " 4. Fallback: Body'nin ilk kısmı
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
